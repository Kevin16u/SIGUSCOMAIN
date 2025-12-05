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
  const handleSelectPOI = useCallback((poi: POI) => {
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

    // Highlight - Buscar el feature real en el mapa por ID, nombre y coordenadas
    let finalCoordinates: [number, number] = poi.coordinates as [number, number];
    
    try {
      const targetLevel = level ?? currentFloor;
      
      // Obtener features del piso objetivo (validación estricta)
      const indoorFeatures = building.indoor_map.features.filter(
        (feat: any) => {
          const featLevel = Number(feat.properties?.level_id);
          const isValid = !isNaN(featLevel) && featLevel === targetLevel;
          if (!isValid && process.env.NODE_ENV === "development") {
            console.debug(`[DEBUG POI Match] Feature excluido (piso diferente):`, {
              name: feat.properties?.name,
              featLevel,
              targetLevel
            });
          }
          return isValid;
        }
      );
      
      console.log(`[DEBUG POI Match Piso${targetLevel}] Buscando feature para POI:`, {
        poiName: poi.name,
        poiId: poi.id,
        poiLevel: poi.level_id,
        targetLevel,
        indoorFeaturesCount: indoorFeatures.length
      });
      
      // Función mejorada para normalizar nombres
      const normalizeName = (name: string): string => {
        if (!name) return "";
        return name
          .toLowerCase()
          .trim()
          .replace(/^piso\s*#?\d+\s*-\s*piso\s*#?\d+\s*-\s*/i, '') // Remover "PISO #X - PISO #X -"
          .replace(/^piso\s*#?\d+\s*-\s*/i, '') // Remover "PISO #X -"
          .replace(/\s+/g, ' ') // Normalizar espacios múltiples
          .replace(/[^\w\s]/g, '') // Remover caracteres especiales para comparación
          .trim();
      };
      
      // Función para extraer palabras clave de un nombre (para matching flexible)
      const extractKeywords = (name: string): string[] => {
        const normalized = normalizeName(name);
        // Remover palabras comunes que no ayudan al matching
        const stopWords = ['de', 'la', 'el', 'y', 'o', 'a', 'en', 'un', 'una', 'los', 'las', 'del', 'fac', 'facultad'];
        return normalized
          .split(/\s+/)
          .filter(word => word.length > 2 && !stopWords.includes(word))
          .filter((word, index, arr) => arr.indexOf(word) === index); // Remover duplicados
      };
      
      // Si ya encontramos el targetFeature (para facultades), usarlo directamente
      // Si no, buscar normalmente
      if (!targetFeature) {
        // 1. PRIMERO: Buscar por ID (más confiable) - validación estricta
        if (poi.id != null) {
          const poiIdNum = typeof poi.id === "number" 
            ? poi.id 
            : (typeof poi.id === "string" && /^\d+$/.test(poi.id) 
              ? Number(poi.id) 
              : null);
          
          if (poiIdNum != null) {
            targetFeature = indoorFeatures.find((feat: any) => {
              const featId = feat.id ?? feat.properties?.id;
              const featIdNum = typeof featId === "number" 
                ? featId 
                : (typeof featId === "string" && /^\d+$/.test(featId) 
                  ? Number(featId) 
                  : null);
              return featIdNum !== null && featIdNum === poiIdNum;
            });
            
            if (targetFeature) {
              console.log(`[DEBUG POI Match Piso${targetLevel}] ✓ Encontrado por ID: ${poiIdNum}`);
            } else {
              console.warn(`[DEBUG POI Match Piso${targetLevel}] ⚠ ID ${poiIdNum} no encontrado en piso ${targetLevel}. Buscando por nombre...`);
            }
          }
        }
        
        // 2. SEGUNDO: Buscar por nombre (normalizado) - mejorado con matching flexible
        if (!targetFeature) {
          const poiNameNormalized = normalizeName(poi.name);
          const poiKeywords = extractKeywords(poi.name);
          
          // 2a. Buscar coincidencia exacta (después de normalizar)
          targetFeature = indoorFeatures.find((feat: any) => {
            const featName = (feat.name || feat.properties?.name || "").toLowerCase().trim();
            const normalizedFeatName = normalizeName(featName);
            const normalizedPoiName = normalizeName(poiNameNormalized);
            
            // Coincidencia exacta normalizada
            if (normalizedFeatName === normalizedPoiName) return true;
            // Coincidencia exacta sin normalizar (por si acaso)
            if (featName === poiNameNormalized) return true;
            
            return false;
          });
          
          if (targetFeature) {
            console.log(`[DEBUG POI Match Piso${targetLevel}] ✓ Encontrado por nombre normalizado (exacto)`);
          } else {
            // 2b. Buscar coincidencia parcial (el nombre del POI está contenido en el feature o viceversa)
            const partialMatches = indoorFeatures.filter((feat: any) => {
              const featName = (feat.name || feat.properties?.name || "").toLowerCase().trim();
              const normalizedFeatName = normalizeName(featName);
              const normalizedPoiName = normalizeName(poiNameNormalized);
              
              // Coincidencia parcial
              return normalizedFeatName.includes(normalizedPoiName) || normalizedPoiName.includes(normalizedFeatName);
            });
            
            if (partialMatches.length > 0) {
              // Preferir la más corta (más específica)
              partialMatches.sort((a, b) => {
                const aName = normalizeName(a.properties?.name || a.name || "");
                const bName = normalizeName(b.properties?.name || b.name || "");
                return aName.length - bName.length;
              });
              targetFeature = partialMatches[0];
              console.log(`[DEBUG POI Match Piso${targetLevel}] ✓ Encontrado por nombre parcial (${partialMatches.length} coincidencias, usando la más específica)`);
            } else {
              // 2c. Buscar por palabras clave (matching flexible)
              const keywordMatches = indoorFeatures.filter((feat: any) => {
                const featName = (feat.name || feat.properties?.name || "").toLowerCase().trim();
                const featKeywords = extractKeywords(featName);
                
                // Si al menos 2 palabras clave coinciden, es un match
                const matchingKeywords = poiKeywords.filter(kw => featKeywords.includes(kw));
                return matchingKeywords.length >= Math.min(2, poiKeywords.length);
              });
              
              if (keywordMatches.length > 0) {
                // Preferir la que tiene más palabras clave coincidentes
                keywordMatches.sort((a, b) => {
                  const aName = (a.properties?.name || a.name || "").toLowerCase().trim();
                  const bName = (b.properties?.name || b.name || "").toLowerCase().trim();
                  const aKeywords = extractKeywords(aName);
                  const bKeywords = extractKeywords(bName);
                  const aMatches = poiKeywords.filter(kw => aKeywords.includes(kw)).length;
                  const bMatches = poiKeywords.filter(kw => bKeywords.includes(kw)).length;
                  return bMatches - aMatches; // Más matches primero
                });
                targetFeature = keywordMatches[0];
                console.log(`[DEBUG POI Match Piso${targetLevel}] ✓ Encontrado por palabras clave (${keywordMatches.length} coincidencias, usando la mejor)`);
              }
            }
          }
        }
        
        // 3. TERCERO: Buscar por punto-en-polígono (solo si no se encontró por ID o nombre)
        if (!targetFeature && poi.coordinates) {
          const matches = indoorFeatures.filter((feat: any) => {
            if (feat.geometry?.type === "Polygon") {
              return booleanPointInPolygon(
                poi.coordinates as [number, number],
                feat as GeoJSON.Feature<GeoJSON.Polygon>
              );
            }
            return false;
          });
          
          if (matches.length > 0) {
            // Si hay múltiples polígonos que contienen el punto, usar el más cercano al centro del POI
            targetFeature = matches[0];
            console.log(`[DEBUG POI Match Piso${targetLevel}] ✓ Encontrado por punto-en-polígono (${matches.length} polígonos contienen el punto)`);
          }
        }
      }
      
      let featureId: number | null = null;
      
      // 4. Extraer ID del feature encontrado
      if (targetFeature) {
        const id = targetFeature.id ?? targetFeature.properties?.id;
        if (id != null) {
          featureId = typeof id === "number" 
            ? id 
            : (typeof id === "string" && /^\d+$/.test(id) 
              ? Number(id) 
              : null);
        }
      }
      
      // 5. Si no se encontró feature pero tenemos ID del POI, intentar usarlo directamente
      // Esto es importante porque algunos POIs pueden tener IDs que no se encontraron en el paso 1
      if (featureId == null && poi.id != null) {
        const poiIdNum = typeof poi.id === "number" 
          ? poi.id 
          : (typeof poi.id === "string" && /^\d+$/.test(poi.id) 
            ? Number(poi.id) 
            : null);
        
        if (poiIdNum != null) {
          // Buscar el feature con este ID en el piso actual
          const featureById = indoorFeatures.find((feat: any) => {
            const featId = feat.id ?? feat.properties?.id;
            const featIdNum = typeof featId === "number" 
              ? featId 
              : (typeof featId === "string" && /^\d+$/.test(featId) 
                ? Number(featId) 
                : null);
            return featIdNum !== null && featIdNum === poiIdNum;
          });
          
          if (featureById) {
            featureId = poiIdNum;
            targetFeature = featureById; // También actualizar targetFeature para usar sus coordenadas
            console.log(`[DEBUG POI Match Piso${targetLevel}] ✓ Usando ID del POI directamente: ${featureId}`);
          } else {
            // Verificar si el ID existe en otros pisos (para debugging)
            const allFeaturesWithId = building.indoor_map.features.filter((feat: any) => {
              const featId = feat.id ?? feat.properties?.id;
              const featIdNum = typeof featId === "number" 
                ? featId 
                : (typeof featId === "string" && /^\d+$/.test(featId) 
                  ? Number(featId) 
                  : null);
              return featIdNum !== null && featIdNum === poiIdNum;
            });
            
            if (allFeaturesWithId.length > 0) {
              const otherFloors = allFeaturesWithId.map((f: any) => ({
                id: f.id ?? f.properties?.id,
                name: f.properties?.name || f.name,
                level_id: f.properties?.level_id
              }));
              console.error(`[DEBUG POI Match Piso${targetLevel}] ⚠ ID del POI (${poiIdNum}) existe pero NO en piso ${targetLevel}:`, otherFloors);
            } else {
              console.error(`[DEBUG POI Match Piso${targetLevel}] ⚠ ID del POI (${poiIdNum}) NO EXISTE en ningún piso del indoor_map`);
            }
          }
        }
      }
      
      // Resaltar si se encontró un ID válido
      if (featureId != null) {
        console.log(`[DEBUG POI Match Piso${targetLevel}] ✓ Resaltando feature ID: ${featureId}`);
        // Esperar un poco para que el cambio de piso se complete
        setTimeout(() => {
          indoorLayer?.highlightFeature(featureId!);
        }, 200);
      } else {
        console.error(`[DEBUG POI Match Piso${targetLevel}] ✗✗✗ NO SE PUDO ENCONTRAR FEATURE PARA POI ✗✗✗`);
        console.error(`[DEBUG POI Match Piso${targetLevel}] POI buscado:`, {
          name: poi.name,
          id: poi.id,
          level: poi.level_id,
          targetLevel,
          coordinates: poi.coordinates
        });
        console.error(`[DEBUG POI Match Piso${targetLevel}] Total features en piso ${targetLevel}: ${indoorFeatures.length}`);
        console.error(`[DEBUG POI Match Piso${targetLevel}] Primeros 10 features disponibles:`, 
          indoorFeatures.slice(0, 10).map(f => ({
            id: f.id ?? f.properties?.id,
            name: f.properties?.name || f.name,
            level_id: f.properties?.level_id
          }))
        );
        
        // Intentar encontrar por nombre sin normalizar (último intento)
        if (poi.name) {
          const directNameMatch = indoorFeatures.find((feat: any) => {
            const featName = (feat.name || feat.properties?.name || "").toLowerCase();
            return featName.includes(poi.name.toLowerCase()) || poi.name.toLowerCase().includes(featName);
          });
          
          if (directNameMatch) {
            const directId = directNameMatch.id ?? directNameMatch.properties?.id;
            if (directId != null) {
              const directIdNum = typeof directId === "number" 
                ? directId 
                : (typeof directId === "string" && /^\d+$/.test(directId) 
                  ? Number(directId) 
                  : null);
              if (directIdNum != null) {
                featureId = directIdNum;
                console.warn(`[DEBUG POI Match Piso${targetLevel}] ⚠ Usando match directo por nombre como último recurso: ID ${featureId}`);
                setTimeout(() => {
                  indoorLayer?.highlightFeature(featureId!);
                }, 200);
              }
            }
          }
        }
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
          console.log(`[DEBUG POI Match Piso${targetLevel}] Usando coordenadas del feature (centroide)`);
        }
      }
    } catch (error) {
      console.error(`[DEBUG POI Match Piso${level ?? currentFloor}] Error highlighting feature:`, error);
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
        <div style="font-size:14px; font-weight:600">
          ${poi.name} – Piso ${level ?? "?"}
        </div>
      `)
      .addTo(mapInstance);

    setSelectedPOI(poi);
    setMode("detail");
  }, [map, currentFloor, getMapState, setCurrentFloor]);


  // =====================================================================
  // 🔥 CLICK EN PUNTOS AZULES (POIs) — todos los pisos (GENERALIZADO)
  // =====================================================================
  useEffect(() => {
    if (!map) return;

    const handlePOIClick = (event: MapMouseEvent) => {
      console.log(`[DEBUG POI Click Piso${currentFloor}] Evento recibido`, { 
        lngLat: event.lngLat,
        currentFloor,
        point: event.point
      });

      // Usar queryRenderedFeatures para obtener features en el punto clickeado
      const features = map.queryRenderedFeatures(event.point, {
        layers: ["poi-dot", "poi-icon"],
      });

      console.log(`[DEBUG POI Click Piso${currentFloor}] Features encontradas:`, {
        count: features.length,
        layers: features.map(f => f.layer?.id),
        features: features.map(f => ({
          id: f.properties?.id,
          name: f.properties?.name,
          floor: f.properties?.floor,
          level_id: f.properties?.level_id,
          piso: f.properties?.piso,
          layer: f.layer?.id
        }))
      });

      if (features.length === 0) {
        console.warn(`[DEBUG POI Click Piso${currentFloor}] ✗ No se encontraron features en el punto clickeado`, {
          point: event.point,
          lngLat: event.lngLat,
          currentFloor
        });
        return;
      }

      // 🔥 FILTRAR ESTRICTAMENTE POR PISO ACTUAL
      const validFeatures = features.filter((f) => {
        const props = f.properties || {};
        
        // Extraer piso de múltiples campos posibles (prioridad: level_id > floor > piso)
        let featureFloor = props.level_id ?? props.floor ?? props.piso ?? props.Floor ?? props.Level;
        
        // Normalizar a número
        if (featureFloor !== undefined && featureFloor !== null) {
          const numFloor = Number(featureFloor);
          if (!isNaN(numFloor) && numFloor === currentFloor) {
            console.log(`[DEBUG POI Piso${currentFloor}] ✓ Feature válido:`, {
              name: props.name || 'sin nombre',
              id: props.id,
              originalFloor: featureFloor,
              parsedFloor: numFloor,
              currentFloor,
              matches: true
            });
            return true;
          } else {
            console.log(`[DEBUG POI Piso${currentFloor}] ✗ Feature rechazado (piso diferente):`, {
              name: props.name || 'sin nombre',
              id: props.id,
              originalFloor: featureFloor,
              parsedFloor: numFloor,
              currentFloor,
              matches: false
            });
            return false;
          }
        }
        
        // Si no tiene piso válido, loguear y excluir
        console.warn(`[DEBUG POI Piso${currentFloor}] ✗ Feature sin floor válido:`, {
          name: props.name,
          id: props.id,
          originalFloor: featureFloor,
          currentFloor,
          allProps: Object.keys(props)
        });
        return false;
      });

      if (validFeatures.length === 0) {
        console.warn(`[DEBUG POI Piso${currentFloor}] ✗ No hay features válidas para el piso actual`, {
          totalFeatures: features.length,
          currentFloor,
          allFloors: features.map(f => ({
            name: f.properties?.name,
            floor: f.properties?.floor,
            level_id: f.properties?.level_id,
            piso: f.properties?.piso
          }))
        });
        return;
      }

      // Tomar la primera feature válida del piso actual
      const clicked = validFeatures[0];
      const props = clicked.properties;

      if (!props) {
        console.error(`[DEBUG POI Click Piso${currentFloor}] ✗ Feature sin properties`, clicked);
        return;
      }

      console.log(`[DEBUG POI Click Piso${currentFloor}] ✓ Properties encontradas:`, props);
      
      // Extraer nombre
      const name = props.name || props.nombre || props.Name;
      if (!name || name.trim() === "") {
        console.error(`[DEBUG POI Click Piso${currentFloor}] ✗ POI sin nombre válido:`, { props });
        return;
      }
      
      // 🔥 NORMALIZAR PISO - debe ser exactamente currentFloor
      let floor = props.level_id ?? props.floor ?? props.piso ?? props.Floor ?? props.Level;
      let normalizedFloor: number;
      
      if (floor !== undefined && floor !== null) {
        const numFloor = Number(floor);
        if (!isNaN(numFloor) && numFloor === currentFloor) {
          normalizedFloor = numFloor;
        } else {
          console.warn(`[DEBUG POI Fix Piso${currentFloor}] Floor mismatch detectado:`, {
            originalFloor: floor,
            parsedFloor: numFloor,
            currentFloor,
            action: "forzando a currentFloor"
          });
          normalizedFloor = currentFloor;
        }
      } else {
        console.warn(`[DEBUG POI Fix Piso${currentFloor}] Floor undefined/null, usando currentFloor:`, {
          currentFloor
        });
        normalizedFloor = currentFloor;
      }
      
      // Extraer ID (normalizar a número si es posible)
      let poiId: number | string | null = props.id || props.ID || null;
      if (poiId !== null && typeof poiId === "string" && /^\d+$/.test(poiId)) {
        poiId = Number(poiId);
      }
      
      // Obtener coordenadas del punto
      let coords: [number, number];
      if (clicked.geometry.type === "Point") {
        coords = clicked.geometry.coordinates as [number, number];
      } else {
        coords = event.lngLat.toArray() as [number, number];
      }

      const poi: POI = {
        id: poiId,
        name: name.trim(),
        coordinates: coords,
        level_id: normalizedFloor,
      };

      console.log(`[DEBUG POI Piso${currentFloor}] ✓ POI seleccionado correctamente:`, { 
        name: poi.name, 
        floor: poi.level_id, 
        id: poi.id,
        coords: poi.coordinates,
        validated: poi.level_id === currentFloor
      });

      // Selección completa
      handleSelectPOI(poi);
    };

    // Función para verificar que las capas estén listas
    const checkLayersReady = (): boolean => {
      const poiDotLayer = map.getLayer("poi-dot");
      const poiIconLayer = map.getLayer("poi-icon");
      const hasLayers = !!(poiDotLayer || poiIconLayer);
      
      // Verificar también que el source tenga datos
      const source = map.getSource("pois") as maplibregl.GeoJSONSource | null;
      const sourceData = source?._data as GeoJSON.FeatureCollection | null;
      const hasData = sourceData && sourceData.features && sourceData.features.length > 0;
      
      console.log("[POI Click Setup] Verificando capas:", {
        "poi-dot": !!poiDotLayer,
        "poi-icon": !!poiIconLayer,
        mapLoaded: map.loaded(),
        currentFloor,
        hasSource: !!source,
        hasData,
        featuresCount: sourceData?.features?.length || 0
      });
      
      return hasLayers && hasData;
    };

    // Función para configurar los handlers cuando las capas estén listas
    const setupHandlers = () => {
      if (!checkLayersReady()) {
        console.log("[POI Click Setup] Capas o datos no listos, reintentando...");
        setTimeout(setupHandlers, 200);
        return;
      }

      console.log("[POI Click Setup] Registrando eventos de click para POIs (piso:", currentFloor, ")");

      // Limpiar eventos anteriores si existen
      try {
        // Registrar eventos en ambas capas usando el método estándar
        // Esto funciona para todos los pisos (1, 2, 3, etc.)
        if (map.getLayer("poi-dot")) {
          map.off("click", "poi-dot", handlePOIClick);
          map.on("click", "poi-dot", handlePOIClick);
          console.log("[POI Click Setup] ✓ Evento registrado para poi-dot (piso", currentFloor, ")");
        } else {
          console.warn("[POI Click Setup] Capa poi-dot no encontrada");
        }
        
        if (map.getLayer("poi-icon")) {
          map.off("click", "poi-icon", handlePOIClick);
          map.on("click", "poi-icon", handlePOIClick);
          console.log("[POI Click Setup] ✓ Evento registrado para poi-icon (piso", currentFloor, ")");
        } else {
          console.warn("[POI Click Setup] Capa poi-icon no encontrada");
        }

        // Verificar que los eventos se registraron correctamente
        const source = map.getSource("pois") as maplibregl.GeoJSONSource | null;
        if (source) {
          const sourceData = source._data as GeoJSON.FeatureCollection | null;
          console.log("[POI Click Setup] Source 'pois' tiene", sourceData?.features?.length || 0, "features para piso", currentFloor);
        }
      } catch (error) {
        console.error("[POI Click Setup] Error registrando eventos:", error);
      }
    };

    // Configurar handlers cuando el mapa esté listo
    if (map.loaded()) {
      // Esperar un poco más para asegurar que las capas estén completamente inicializadas
      setTimeout(setupHandlers, 500);
    } else {
      // Si no está cargado, esperar al evento 'load'
      map.once("load", () => {
        console.log("[POI Click Setup] Mapa cargado, configurando handlers");
        setTimeout(setupHandlers, 500);
      });
    }

    // Escuchar cambios en el source de POIs (cuando se actualiza el piso)
    const source = map.getSource("pois") as maplibregl.GeoJSONSource | null;
    const handleDataUpdate = () => {
      console.log("[POI Click Setup] Datos de POIs actualizados (piso:", currentFloor, ")");
      // Re-registrar eventos después de actualizar datos
      setTimeout(setupHandlers, 200);
    };

    if (source) {
      source.on("data", handleDataUpdate);
    }

    // Función de limpieza
    return () => {
      console.log("[POI Click Setup] Limpiando eventos");
      try {
        if (map.getLayer("poi-dot")) {
          map.off("click", "poi-dot", handlePOIClick);
        }
        if (map.getLayer("poi-icon")) {
          map.off("click", "poi-icon", handlePOIClick);
        }
        if (source) {
          source.off("data", handleDataUpdate);
        }
      } catch (error) {
        console.error("[POI Click Setup] Error limpiando eventos:", error);
      }
    };
  }, [map, currentFloor, handleSelectPOI]);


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

