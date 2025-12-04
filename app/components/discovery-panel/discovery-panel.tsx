import "@maplibre/maplibre-gl-geocoder/dist/maplibre-gl-geocoder.css";
import { useCallback, useEffect, useState } from "react";
import building from "~/mock/building-final-fixed";
import useMapStore from "~/stores/use-map-store";
import useFloorStore from "~/stores/floor-store";
import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";

import useDirections from "~/hooks/use-directions";
import { useIndoorGeocoder } from "~/hooks/use-indoor-geocder";
import { POI } from "~/types/poi";
import { Card, CardContent } from "../ui/card";
import DiscoveryView from "./discovery-view";
import LocationDetail from "./location-detail";
import NavigationView from "./navigation-view";
import { MapGeoJSONFeature, MapMouseEvent } from "maplibre-gl";
import maplibregl from "maplibre-gl";


// =====================================================================
// 🔥 Centroid sin dependencias (para fallback de selección)
// =====================================================================
function getCentroid(feature: any): [number, number] {
  try {
    const coords = feature.geometry.coordinates[0];
    let x = 0, y = 0;
    for (const c of coords) {
      x += c[0];
      y += c[1];
    }
    const n = coords.length;
    return [x / n, y / n];
  } catch {
    return [0, 0];
  }
}


// =====================================================================
// 🔥 UI MODES
// =====================================================================
type UIMode = "discovery" | "detail" | "navigation";


export default function DiscoveryPanel() {
  const map = useMapStore((state) => state.mapInstance);
  const getMapState = useMapStore.getState;

  const { currentFloor } = useFloorStore();
  const { setCurrentFloor } = useFloorStore.getState();

  const [mode, setMode] = useState<UIMode>("discovery");
  const [selectedPOI, setSelectedPOI] = useState<POI | null>(null);

  const { indoorDirections } = useDirections(map);
  const indoorGeocoder = useIndoorGeocoder();

  


  // =====================================================================
  // 🔥 Navegar al salón
  // =====================================================================
  const navigateToPOI = useCallback(
    (coordinates: GeoJSON.Position) => {
      map?.flyTo({
        center: coordinates as [number, number],
        zoom: 20,
        duration: 1200,
      });
    },
    [map]
  );


  // =====================================================================
  // 🔥 Selección general de POI (buscador + clic)
  // =====================================================================
  function handleSelectPOI(poi: POI) {
    if (!poi || !poi.coordinates) return;

    const indoorLayer = getMapState().indoorMapLayer;
    const poisLayer = getMapState().poisLayer;
    const mapInstance = getMapState().mapInstance;

    // Mapeo de facultades a patrones de búsqueda de bloques PISO
    const facultyToPisoPattern: Record<string, string[]> = {
      "facultad de economía": ["economia", "piso.*economia"],
      "facultad de ingenieria": ["ingenieria", "piso.*ingenieria"],
      "facultad de ingeniería": ["ingenieria", "piso.*ingenieria"],
      "facultad de educación": ["educacion", "piso.*educacion", "bloque.*educacion"],
      "facultad de edu. ileusco": ["ileusco", "piso.*ileusco", "piso.*34"],
      "facultad de artes": ["artes", "piso.*artes"],
    };
    
    const poiNameLower = poi.name.toLowerCase().trim();
    const isFaculty = facultyToPisoPattern[poiNameLower];
    
    // Detectar piso real - buscar primero el bloque en todos los pisos si es una facultad
    let level: number | null = null;
    let targetFeature: any = null;
    
    // Si es una facultad, buscar el bloque PISO en todos los pisos primero
    if (isFaculty) {
      // Primero buscar bloques PISO en todos los pisos (1, 2, 3)
      for (const searchLevel of [1, 2, 3]) {
        const indoorFeatures = building.indoor_map.features.filter(
          (feat: any) => Number(feat.properties?.level_id) === searchLevel
        );
        
        // Buscar bloques PISO
        const pisoBlock = indoorFeatures.find((feat: any) => {
          const featName = (feat.name || feat.properties?.name || "").toLowerCase().trim();
          const featType = (feat.properties?.feature_type || "").toLowerCase();
          
          if (featType === "unit" && featName.includes("piso")) {
            return isFaculty.some(pattern => {
              const regex = new RegExp(pattern, "i");
              return regex.test(featName);
            });
          }
          return false;
        });
        
        if (pisoBlock) {
          targetFeature = pisoBlock;
          level = searchLevel;
          break;
        }
      }
      
      // Si no se encontró un bloque PISO, buscar la primera estructura de la facultad en todos los pisos
      if (!targetFeature) {
        for (const searchLevel of [1, 2, 3]) {
          const indoorFeatures = building.indoor_map.features.filter(
            (feat: any) => Number(feat.properties?.level_id) === searchLevel
          );
          
          const structure = indoorFeatures.find((feat: any) => {
            const featName = (feat.name || feat.properties?.name || "").toLowerCase().trim();
            const featType = (feat.properties?.feature_type || "").toLowerCase();
            
            if (featType === "unit") {
              return isFaculty.some(pattern => {
                const regex = new RegExp(pattern, "i");
                return regex.test(featName);
              });
            }
            return false;
          });
          
          if (structure) {
            targetFeature = structure;
            level = searchLevel;
            break;
          }
        }
      }
    }
    
    // Si no se encontró un bloque/estructura, usar la lógica normal de detección de piso
    if (level == null || isNaN(level)) {
      // 1. Intentar level_id primero
      if (poi.level_id != null) {
        level = typeof poi.level_id === "number" ? poi.level_id : Number(poi.level_id);
      }
      
      // 2. Si no hay level_id, buscar en properties
      if (level == null || isNaN(level)) {
        const propsLevel = (poi as any).properties?.level_id ?? (poi as any).properties?.floor;
        
        if (propsLevel != null) {
          // Si es un array, usar el piso actual si está en el array, o el primero
          if (Array.isArray(propsLevel)) {
            const numArray = propsLevel.map((f: any) => Number(f)).filter((n: number) => !isNaN(n));
            if (numArray.length > 0) {
              // Si el piso actual está en el array, usarlo
              if (numArray.includes(currentFloor)) {
                level = currentFloor;
              } else {
                // Si no, usar el primero
                level = numArray[0];
              }
            }
          } else {
            // Si es un número o string, convertirlo
            level = typeof propsLevel === "number" ? propsLevel : Number(propsLevel);
          }
        }
      }
      
      // Validar que level sea un número válido
      if (level == null || isNaN(level)) {
        level = currentFloor; // Fallback al piso actual
      }
    }

    // Detectar si necesitamos cambiar de piso
    const needsFloorChange = typeof level === "number" && !isNaN(level) && level !== currentFloor;
    
    // Cambiar piso automáticamente
    if (typeof level === "number" && !isNaN(level)) {
      setCurrentFloor(level);

      try {
        indoorLayer?.setFloorLevel(level);
        poisLayer?.setFloorLevel(level);
      } catch (_) {}
    }

    // Highlight - Buscar el feature real en el mapa por nombre y coordenadas
    let finalCoordinates: [number, number] = poi.coordinates as [number, number];
    
    try {
      const targetLevel = level ?? currentFloor;
      
      // Si ya encontramos el targetFeature (para facultades), usarlo directamente
      // Si no, buscar normalmente
      if (!targetFeature) {
        // Siempre buscar el feature por nombre y coordenadas (más confiable que usar ID del POI)
        const indoorFeatures = building.indoor_map.features.filter(
          (feat: any) => Number(feat.properties?.level_id) === targetLevel
        );
        
        // 1. Buscar por nombre (coincidencia exacta primero, luego parcial)
        targetFeature = indoorFeatures.find((feat: any) => {
          const featName = (feat.name || feat.properties?.name || "").toLowerCase().trim();
          const poiName = poi.name.toLowerCase().trim();
          return featName === poiName;
        });
        
        // 2. Si no hay coincidencia exacta, buscar parcial
        if (!targetFeature) {
          targetFeature = indoorFeatures.find((feat: any) => {
            const featName = (feat.name || feat.properties?.name || "").toLowerCase().trim();
            const poiName = poi.name.toLowerCase().trim();
            return featName.includes(poiName) || poiName.includes(featName);
          });
        }
      }
      
      let featureId: number | null = null;
      
      // 3. Si no se encuentra por nombre, buscar por punto-en-polígono
      if (!targetFeature && poi.coordinates) {
        const indoorFeatures = building.indoor_map.features.filter(
          (feat: any) => Number(feat.properties?.level_id) === targetLevel
        );
        targetFeature = indoorFeatures.find((feat: any) =>
          booleanPointInPolygon(
            poi.coordinates as [number, number],
            feat as GeoJSON.Feature<GeoJSON.Polygon>
          )
        );
      }
      
      // 4. Si se encontró el feature, usar su ID real
      if (targetFeature && targetFeature.id != null) {
        const id = targetFeature.id;
        featureId = typeof id === "number" ? id : (typeof id === "string" && /^\d+$/.test(id) ? Number(id) : null);
      } else {
        // 5. Fallback: intentar usar el ID del POI directamente (puede funcionar si coincide)
        const poiId = (poi as any).id ?? (poi as any).properties?.id;
        if (poiId != null && typeof poiId === "number") {
          featureId = poiId;
        } else if (poiId != null && typeof poiId === "string" && /^\d+$/.test(poiId)) {
          featureId = Number(poiId);
        }
      }
      
      // Resaltar si se encontró un ID válido
      if (featureId != null) {
        // Esperar un poco para que el cambio de piso se complete
        setTimeout(() => {
          indoorLayer?.highlightFeature(featureId!);
        }, 200); // Aumentar el delay para asegurar que el piso se cambió
      } else {
        console.debug(`[DiscoveryPanel] Could not find feature for POI: ${poi.name} (level: ${targetLevel})`);
      }
      
      // Usar coordenadas del feature si está disponible (más preciso que el POI)
      if (targetFeature && targetFeature.geometry && targetFeature.geometry.type === "Polygon") {
        const coords = targetFeature.geometry.coordinates[0];
        if (coords && coords.length > 0) {
          // Calcular el centroide del polígono para centrarse mejor
          let sumLng = 0, sumLat = 0;
          for (const coord of coords) {
            sumLng += coord[0];
            sumLat += coord[1];
          }
          const centerLng = sumLng / coords.length;
          const centerLat = sumLat / coords.length;
          finalCoordinates = [centerLng, centerLat];
        }
      }
    } catch (error) {
      console.debug("[DiscoveryPanel] Error highlighting feature:", error);
    }

    // FlyTo con coordenadas del feature (más preciso) o del POI (fallback)
    // Si cambiamos de piso, esperar más tiempo para que el cambio se complete
    // Si ya estamos en el piso correcto, usar un delay más corto
    const flyToDelay = needsFloorChange ? 400 : 100;
    
    setTimeout(() => {
      mapInstance?.flyTo({
        center: finalCoordinates,
        zoom: 20,
        duration: 1200,
      });
    }, flyToDelay);

    // Popup
    new maplibregl.Popup({ offset: 10 })
      .setLngLat(finalCoordinates)
      .setHTML(`
        <div style="font-size:14px; font-weight:600; margin-bottom:4px">
          ${poi.name}
        </div>
        <div style="font-size:12px; color:#555">
          Piso ${level ?? "?"}
        </div>
      `)
      .addTo(mapInstance);

    setSelectedPOI(poi);
    setMode("detail");
  }


  // =====================================================================
  // 🔥 CLICK EN SALONES — detección avanzada
  // =====================================================================
  useEffect(() => {
    if (!map) return;

    const handleMapClick = (
      event: MapMouseEvent & { features?: MapGeoJSONFeature[] }
    ) => {
      const clicked = event.features?.[0];
      if (!clicked) return;

      const indoorLayer = getMapState().indoorMapLayer;

      // 1. Obtener features del piso actual
      const indoorFeatures = building.indoor_map.features.filter(
        (feat: any) => Number(feat.properties?.level_id) === currentFloor
      );

      // 2. Intentar identificar el salón mediante punto-en-polígono
      let targetFeature = indoorFeatures.find((feat: any) =>
        booleanPointInPolygon(
          event.lngLat.toArray(),
          feat as GeoJSON.Feature<GeoJSON.Polygon>
        )
      );

      // 3. Fallback: usar centroid para ubicar el aula más cercana
      if (!targetFeature) {
        let bestMatch = null;
        let bestDist = Infinity;

        indoorFeatures.forEach((feat: any) => {
          const c = getCentroid(feat);
          const dx = c[0] - event.lngLat.lng;
          const dy = c[1] - event.lngLat.lat;
          const dist = Math.hypot(dx, dy);

          if (dist < bestDist) {
            bestDist = dist;
            bestMatch = feat;
          }
        });

        targetFeature = bestMatch;
      }

      if (!targetFeature) return;

      const props = targetFeature.properties;
      // Buscar nombre en properties primero, luego en el nivel superior del feature
      const featureName = props?.name ?? (targetFeature as any).name ?? "Sin nombre";

      const coords = getCentroid(targetFeature);

      const poi: POI = {
        id: props?.id ?? targetFeature.id ?? null,
        name: featureName,
        coordinates: coords,
        level_id: props?.level_id,
      };

      // Highlight
      if (poi.id != null) {
        indoorLayer?.highlightFeature(poi.id);
      }

      // Selección completa
      handleSelectPOI(poi);
    };

    map.on("click", "indoor-map-extrusion", handleMapClick);

    return () => {
      map.off("click", "indoor-map-extrusion", handleMapClick);
    };
  }, [map, currentFloor]);


  // =====================================================================
  // 🔥 Botón volver
  // =====================================================================
  function handleBackClick() {
    const indoorLayer = getMapState().indoorMapLayer;
    // Limpiar el resaltado del bloque amarillo
    indoorLayer?.clearHighlight();
    setMode("discovery");
    setSelectedPOI(null);
    indoorDirections?.clear();
  }


  // =====================================================================
  // 🔥 RENDER UI
  // =====================================================================
  return (
    <Card className="absolute z-10 w-full rounded-xl shadow-lg md:left-4 md:top-4 md:max-w-[23.5rem]">
      <CardContent className="p-4">
        {mode === "discovery" && (
          <DiscoveryView
            indoorGeocoder={indoorGeocoder}
            onSelectPOI={handleSelectPOI}
          />
        )}

        {mode === "detail" && selectedPOI && (
          <LocationDetail
            selectedPOI={selectedPOI}
            handleBackClick={handleBackClick}
          />
        )}

        {mode === "navigation" && (
          <NavigationView
            handleBackClick={handleBackClick}
            selectedPOI={selectedPOI}
            indoorGeocoder={indoorGeocoder}
            indoorDirections={indoorDirections}
          />
        )}
      </CardContent>
    </Card>
  );
}

