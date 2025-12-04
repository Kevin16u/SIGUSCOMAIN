import maplibregl, { CustomLayerInterface, Map } from "maplibre-gl";
import { IndoorFeature, IndoorMapGeoJSON } from "~/types/geojson";

type IndoorRouteFeature = GeoJSON.Feature<
  GeoJSON.Geometry,
  { floor?: number; [key: string]: unknown }
>;

type IndoorRoutesData = GeoJSON.FeatureCollection<
  GeoJSON.Geometry,
  { floor?: number; [key: string]: unknown }
>;

export default class IndoorMapLayer implements CustomLayerInterface {
  id: string = "indoor-map";
  type = "custom" as const;

  private map: Map | null = null;
  private indoorMapData: IndoorMapGeoJSON;
  private indoorRoutesData: IndoorRoutesData | null = null;
  private theme;
  private hoveredRoomId: number | null = null;
  private selectedRoomId: number | null = null;
  private currentFloor: number = 1;

  constructor(indoorMapData: IndoorMapGeoJSON, theme: string = "light") {
    this.indoorMapData = indoorMapData;
    this.theme = theme;
  }

  setFloorLevel(level: number) {
    if (!this.map) return;

    this.currentFloor = level;
    this.clearHighlight();

    const source = this.map.getSource("indoor-map") as maplibregl.GeoJSONSource;

    // DEBUG: Verificar que el source existe
    if (!source) {
      console.error(`[ERROR] Source "indoor-map" no existe en el mapa`);
      return;
    }

    const filteredFeatures = this.indoorMapData.features.filter(
      (feature: IndoorFeature) => {
        const props = feature.properties || {};
        let lvl = props.level_id;
        const ftype = props.feature_type;

        // GARANTIZAR que feature_type existe (fallback a "unit" si no existe)
        const featureType = ftype || "unit";

        // DEBUG para piso 1
        if (level === 1 && process.env.NODE_ENV === "development") {
          const debugIndex = this.indoorMapData.features.indexOf(feature);
          if (debugIndex < 3) {
            console.log(`[DEBUG] Filtering feature ${debugIndex}: level_id=${lvl} (type: ${typeof lvl}), feature_type=${ftype}, target_level=${level}`);
          }
        }

        // Si no tiene level_id, solo mostrar en piso 1 si tiene feature_type válido
        if (lvl == null || lvl === undefined) {
          if (level === 1) {
            // Validar que feature_type existe y es válido
            return featureType === "unit" || featureType === "corridor";
          }
          return false;
        }

        // Normalizar level_id a número y comparar
        // Manejar tanto string como number
        let normalizedLevel: number;
        if (typeof lvl === "string") {
          const trimmed = String(lvl).trim();
          normalizedLevel = Number(trimmed);
        } else if (typeof lvl === "number") {
          normalizedLevel = lvl;
        } else {
          normalizedLevel = Number(lvl);
        }
        
        // Verificar que la normalización fue exitosa
        if (isNaN(normalizedLevel) || !Number.isFinite(normalizedLevel)) {
          // Si no se puede normalizar, solo mostrar en piso 1 si tiene feature_type válido
          if (level === 1) {
            return featureType === "unit" || featureType === "corridor";
          }
          return false;
        }

        // Comparación estricta
        const matches = normalizedLevel === level;
        
        // DEBUG para piso 1
        if (level === 1 && process.env.NODE_ENV === "development") {
          const debugIndex = this.indoorMapData.features.indexOf(feature);
          if (debugIndex < 3) {
            console.log(`[DEBUG] Feature ${debugIndex} match result: normalizedLevel=${normalizedLevel}, level=${level}, matches=${matches}`);
          }
        }
        
        return matches;
      }
    );

    // Asegurar que todos los features filtrados tengan feature_type y level_id correctos
    const featuresWithType = filteredFeatures.map((feature, index) => {
      const props = feature.properties || {};
      const updatedProps: Record<string, unknown> = { ...props };
      
      // GARANTIZAR feature_type - SIEMPRE debe ser "unit" o "corridor"
      const currentFeatureType = updatedProps.feature_type;
      if (!currentFeatureType || 
          (currentFeatureType !== "unit" && currentFeatureType !== "corridor")) {
        // Si no es unit ni corridor, forzar a unit
        updatedProps.feature_type = "unit";
      } else {
        // Asegurar que sea string (no null/undefined)
        updatedProps.feature_type = String(currentFeatureType);
      }
      
      // GARANTIZAR level_id está normalizado a número
      if (updatedProps.level_id != null) {
        const lvl = updatedProps.level_id;
        if (typeof lvl === "string") {
          updatedProps.level_id = Number(lvl.trim());
        } else if (typeof lvl !== "number") {
          updatedProps.level_id = Number(lvl);
        }
      }
      
      // GARANTIZAR que el feature tenga un ID (necesario para feature-state y renderizado)
      const featureWithId = {
        ...feature,
        properties: updatedProps,
      };
      
      // Si no tiene ID, generar uno basado en el índice y level_id
      // IMPORTANTE: Los IDs deben ser únicos y consistentes, preferiblemente numéricos para MapLibre
      if (featureWithId.id === undefined || featureWithId.id === null) {
        // Usar el índice del feature original si está disponible
        const originalIndex = this.indoorMapData.features.indexOf(feature);
        // Crear un ID numérico único basado en el level y el índice
        // Usar un offset grande para evitar conflictos con IDs existentes
        featureWithId.id = originalIndex >= 0 
          ? level * 1000000 + originalIndex
          : level * 1000000 + index;
      }
      
      // Asegurar que el ID sea un número si es posible (mejor para MapLibre)
      if (typeof featureWithId.id === "string") {
        // Intentar convertir string numérico a número
        if (/^\d+$/.test(featureWithId.id)) {
          featureWithId.id = Number(featureWithId.id);
        } else {
          // Si es string no numérico, crear un ID numérico único
          const originalIndex = this.indoorMapData.features.indexOf(feature);
          featureWithId.id = level * 1000000 + (originalIndex >= 0 ? originalIndex : index);
        }
      }
      
      // Garantizar que el ID final sea un número válido
      if (typeof featureWithId.id !== "number" || !isFinite(featureWithId.id)) {
        const originalIndex = this.indoorMapData.features.indexOf(feature);
        featureWithId.id = level * 1000000 + (originalIndex >= 0 ? originalIndex : index);
      }
      
      // DEBUG: Verificar que feature_type está correcto
      if (level === 1 && process.env.NODE_ENV === "development" && index < 3) {
        console.log(`[DEBUG] Feature ${index} after processing: id=${featureWithId.id}, feature_type=${updatedProps.feature_type}, level_id=${updatedProps.level_id}`);
      }
      
      return featureWithId;
    });

    // DEBUG: Log para piso 1
    if (level === 1 && process.env.NODE_ENV === "development") {
      console.log(`[DEBUG] Floor 1 - Total features in data: ${this.indoorMapData.features.length}`);
      console.log(`[DEBUG] Floor 1 - Filtered features: ${filteredFeatures.length}`);
      const floor1Features = this.indoorMapData.features.filter(f => {
        const lvl = f.properties?.level_id;
        const normalized = typeof lvl === "string" ? Number(String(lvl).trim()) : Number(lvl);
        return !isNaN(normalized) && normalized === 1;
      });
      console.log(`[DEBUG] Floor 1 - Features with level_id=1 in source: ${floor1Features.length}`);
      console.log(`[DEBUG] Floor 1 - Features after processing: ${featuresWithType.length}`);
      featuresWithType.forEach((f, i) => {
        if (i < 5) {
          console.log(`[DEBUG] Processed Feature ${i}: level_id=${f.properties?.level_id}, feature_type=${f.properties?.feature_type}, id=${f.id}, geometry.type=${f.geometry?.type}`);
        }
      });
      console.log(`[DEBUG] Floor 1 - Setting source data with ${featuresWithType.length} features`);
    }

    // Actualizar el source con los features procesados
    // IMPORTANTE: Crear un nuevo objeto para forzar actualización completa
    // Asegurar que TODOS los features tengan las propiedades correctas
    const featureCollection: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: featuresWithType.map(f => {
        const props = f.properties || {};
        // GARANTIZAR que feature_type siempre existe y es string
        const featureType = props.feature_type || "unit";
        const levelId = props.level_id != null ? props.level_id : level;
        
        // Preservar el ID del feature procesado (ya debería ser numérico)
        const featureId = f.id;
        
        return {
          ...f,
          id: featureId, // Preservar el ID que ya fue procesado
          properties: {
            ...props,
            feature_type: String(featureType), // Asegurar que sea string
            level_id: typeof levelId === "number" ? levelId : Number(levelId),
          },
        };
      }),
    };

    // DEBUG: Verificar datos antes de setData para piso 1
    if (level === 1 && process.env.NODE_ENV === "development") {
      console.log(`[DEBUG] Floor 1 - About to setData with ${featureCollection.features.length} features`);
      if (featureCollection.features.length > 0) {
        console.log(`[DEBUG] Floor 1 - First feature:`, {
          id: featureCollection.features[0].id,
          feature_type: featureCollection.features[0].properties?.feature_type,
          level_id: featureCollection.features[0].properties?.level_id,
          geometry_type: featureCollection.features[0].geometry?.type,
        });
        // Verificar TODOS los features para ver si hay alguna diferencia
        console.log(`[DEBUG] Floor 1 - All features IDs:`, featureCollection.features.map((f: any) => f.id));
        console.log(`[DEBUG] Floor 1 - All features feature_type:`, featureCollection.features.map((f: any) => f.properties?.feature_type));
        console.log(`[DEBUG] Floor 1 - Features with Biblioteca/Liquidacion:`, 
          featureCollection.features.filter((f: any) => 
            f.properties?.name?.includes("Biblioteca") || 
            f.properties?.name?.includes("Liquidacion")
          ).map((f: any) => ({ id: f.id, name: f.properties?.name }))
        );
      }
    }

    // Forzar actualización completa del source
    // IMPORTANTE: Usar setData con un nuevo objeto para forzar re-render
    const dataToSet = JSON.parse(JSON.stringify(featureCollection)); // Crear copia profunda
    
    // Asegurar que TODOS los features tengan IDs numéricos únicos (para TODOS los pisos)
    // IMPORTANTE: MapLibre requiere IDs numéricos para el renderizado 3D correcto
    dataToSet.features = dataToSet.features.map((f: any, idx: number) => {
      let featureId = f.id;
      
      // Si no tiene ID, crear uno numérico único basado en el nivel y el índice
      if (featureId === undefined || featureId === null) {
        // Usar un número grande basado en el nivel para evitar conflictos con IDs existentes
        featureId = level * 1000000 + idx;
      }
      
      // Asegurar que el ID sea numérico (no string)
      // Si es string numérico, convertirlo a número
      if (typeof featureId === "string") {
        const numericId = Number(featureId);
        featureId = !isNaN(numericId) && isFinite(numericId) ? numericId : level * 1000000 + idx;
      }
      
      // Garantizar que sea un número válido
      if (typeof featureId !== "number" || !isFinite(featureId)) {
        featureId = level * 1000000 + idx;
      }
      
      return {
        ...f,
        id: featureId,
      };
    });
    
    source.setData(dataToSet);

    // Forzar re-render del mapa para asegurar que las extrusiones se muestren
    if (this.map) {
      // Forzar actualización de todas las capas relacionadas
      this.map.triggerRepaint();
    }

    // DEBUG: Verificar que el source se actualizó correctamente
    if (level === 1 && process.env.NODE_ENV === "development") {
      setTimeout(() => {
        const sourceData = source._data as GeoJSON.FeatureCollection;
        console.log(`[DEBUG] Floor 1 - Source data after setData: ${sourceData?.features?.length || 0} features`);
        if (sourceData?.features) {
          sourceData.features.slice(0, 3).forEach((f, i) => {
            console.log(`[DEBUG] Source Feature ${i}: level_id=${(f.properties as any)?.level_id}, feature_type=${(f.properties as any)?.feature_type}`);
          });
        }
        // Verificar que la capa de extrusión existe y está visible
        const extrusionLayer = this.map?.getLayer("indoor-map-extrusion");
        console.log(`[DEBUG] Floor 1 - Extrusion layer exists: ${!!extrusionLayer}`);
        if (extrusionLayer) {
          const layerVisibility = this.map?.getLayoutProperty("indoor-map-extrusion", "visibility");
          console.log(`[DEBUG] Floor 1 - Extrusion layer visibility: ${layerVisibility || "default"}`);
          
          // Verificar el filtro de la capa
          const layerFilter = this.map?.getFilter("indoor-map-extrusion");
          console.log(`[DEBUG] Floor 1 - Extrusion layer filter:`, layerFilter);
          
          // Verificar las propiedades de pintura
          const paintProps = this.map?.getPaintProperty("indoor-map-extrusion", "fill-extrusion-height");
          console.log(`[DEBUG] Floor 1 - Extrusion height:`, paintProps);
          
          // Intentar forzar actualización de la capa
          this.map?.setPaintProperty("indoor-map-extrusion", "fill-extrusion-height", 2.5);
          this.map?.triggerRepaint();
        }
      }, 100);
    }

    this.updateRoutesVisibility();
  }

  highlightFeature(featureId: number) {
    if (!this.map) return;

    // Limpiar el bloque anterior si existe
    if (this.selectedRoomId !== null) {
      try {
        this.map.setFeatureState(
          { source: "indoor-map", id: this.selectedRoomId },
          { selected: false }
        );
      } catch (error) {
        // Si el feature anterior no existe (por ejemplo, cambió de piso), ignorar el error
        console.debug(`[IndoorMapLayer] Could not clear highlight for feature ${this.selectedRoomId}:`, error);
      }
    }

    // Verificar que el feature existe en el source antes de resaltarlo
    const source = this.map.getSource("indoor-map") as maplibregl.GeoJSONSource;
    if (!source) {
      console.debug(`[IndoorMapLayer] Source "indoor-map" not found`);
      this.selectedRoomId = null;
      return;
    }

    // Obtener los datos del source para verificar si el feature existe
    const sourceData = source._data as GeoJSON.FeatureCollection;
    if (!sourceData || !sourceData.features) {
      console.debug(`[IndoorMapLayer] Source data not available`);
      this.selectedRoomId = null;
      return;
    }

    // Buscar el feature por ID
    const feature = sourceData.features.find((f) => {
      const id = f.id;
      if (typeof id === "number") return id === featureId;
      if (typeof id === "string") return Number(id) === featureId;
      return false;
    });

    if (!feature) {
      console.debug(`[IndoorMapLayer] Feature with ID ${featureId} not found in current floor. Available IDs:`, 
        sourceData.features.slice(0, 10).map(f => f.id));
      this.selectedRoomId = null;
      return;
    }

    // Resaltar el nuevo bloque
    try {
      this.map.setFeatureState(
        { source: "indoor-map", id: featureId },
        { selected: true }
      );
      this.selectedRoomId = featureId;
    } catch (error) {
      // Si el feature no existe, limpiar el resaltado anterior
      console.debug(`[IndoorMapLayer] Could not highlight feature ${featureId}:`, error);
      this.selectedRoomId = null;
    }
  }

  clearHighlight() {
    if (!this.map) return;

    if (this.selectedRoomId !== null) {
      try {
        this.map.setFeatureState(
          { source: "indoor-map", id: this.selectedRoomId },
          { selected: false }
        );
      } catch (error) {
        // Si el feature no existe (por ejemplo, cambió de piso), ignorar el error
        console.debug(`[IndoorMapLayer] Could not clear highlight for feature ${this.selectedRoomId}:`, error);
      }
    }

    this.selectedRoomId = null;
  }

  setIndoorRoutes(routesData: IndoorRoutesData) {
    this.indoorRoutesData = routesData;
    this.updateRoutesVisibility();
  }

  private updateRoutesVisibility() {
    if (!this.map || !this.indoorRoutesData) return;

    const filteredRoutes = this.indoorRoutesData.features.filter(
      (route: IndoorRouteFeature) =>
        (route.properties.floor ?? 1) === this.currentFloor
    );

    const routesSource = this.map.getSource(
      "indoor-routes"
    ) as maplibregl.GeoJSONSource;

    routesSource.setData({
      type: "FeatureCollection",
      features: filteredRoutes,
    });
  }

  render = () => {};

  async getAvailableFloors(): Promise<number[]> {
    const floors = new Set<number>();

    this.indoorMapData.features.forEach((feature) => {
      const lvl = feature.properties.level_id;
      if (lvl != null) floors.add(Number(lvl));
    });

    return [...floors];
  }

  async onAdd(map: Map): Promise<void> {
    this.map = map;

    const BASE = "#e6e6e6";
    const HOVER = "#d0d0d0";
    const SELECTED = "#fce94a";
    const OUTLINE = "#7a7a7a";

    map.addSource("indoor-map", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });

    // NO crear capa fill - solo usar extrusión para todas las unidades
    // Esto evita cualquier conflicto entre fill y extrusión

    // Outline solo para features que NO tienen extrusión (para evitar líneas en bloques 3D)
    map.addLayer({
      id: "indoor-map-outline",
      type: "line",
      source: "indoor-map",
      paint: {
        "line-color": OUTLINE,
        "line-width": 1,
      },
      filter: [
        "all",
        ["==", ["geometry-type"], "Polygon"],
        // Solo mostrar outline para features que NO son units ni corridors (sin extrusión)
        [
          "!",
          [
            "any",
            ["==", ["get", "feature_type"], "unit"],
            ["==", ["get", "feature_type"], "corridor"],
          ],
        ],
      ],
    });

    // Capa de extrusión para TODAS las unidades (excluyendo corredores que tienen su propia capa)
    // IMPORTANTE: Excluir corredores explícitamente para evitar conflictos de renderizado
    // IMPORTANTE: Colocar DESPUÉS de fill y outline para que se renderice encima
    map.addLayer({
      id: "indoor-map-extrusion",
      type: "fill-extrusion",
      source: "indoor-map",
      minzoom: 0,
      maxzoom: 24,
      filter: [
        "all",
        ["==", ["geometry-type"], "Polygon"],
        // Incluir solo features que NO son corredores
        // Si feature_type es null/undefined o no es "corridor", incluirlo (tratarlo como unit)
        [
          "!=",
          ["get", "feature_type"],
          "corridor",
        ],
      ],
      paint: {
        "fill-extrusion-color": [
          "case",
          ["boolean", ["feature-state", "selected"], false], SELECTED,
          ["boolean", ["feature-state", "hover"], false], [
            "case",
            ["has", "fill"],
            ["get", "fill"],
            BASE,
          ],
          [
            "case",
            ["has", "fill"],
            ["get", "fill"],
            BASE,
          ],
        ],
        "fill-extrusion-height": 2.5,
        "fill-extrusion-base": 0,
        "fill-extrusion-opacity": 1,
      },
      layout: {
        visibility: "visible",
      },
    }, "indoor-map-outline"); // Colocar después de outline para estar encima de todo

    map.addLayer(
      {
        id: "indoor-map-corridor-extrusion",
        type: "fill-extrusion",
        source: "indoor-map",
        filter: [
          "all",
          ["==", ["geometry-type"], "Polygon"],
          ["==", ["get", "feature_type"], "corridor"],
        ],
        paint: {
          "fill-extrusion-color": BASE,
          "fill-extrusion-height": 0,
          "fill-extrusion-opacity": 0,
        },
      },
      "indoor-map-extrusion"
    );

    map.on("mousemove", "indoor-map-extrusion", (e) => {
      if (!e.features?.length) return;

      const id = e.features[0].id as number;

      if (this.hoveredRoomId !== null) {
        map.setFeatureState(
          { source: "indoor-map", id: this.hoveredRoomId },
          { hover: false }
        );
      }

      this.hoveredRoomId = id;

      map.setFeatureState(
        { source: "indoor-map", id },
        { hover: true }
      );
    });

    map.on("mouseleave", "indoor-map-extrusion", () => {
      if (this.hoveredRoomId !== null) {
        map.setFeatureState(
          { source: "indoor-map", id: this.hoveredRoomId },
          { hover: false }
        );
      }
      this.hoveredRoomId = null;
    });

    map.addSource("indoor-routes", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });

    map.addLayer(
      {
        id: "indoor-routes-fill",
        type: "fill",
        source: "indoor-routes",
        paint: {
          "fill-color": "#b0c4de",
          "fill-opacity": 0.5,
        },
        filter: ["==", ["geometry-type"], "Polygon"],
      },
      "indoor-map-extrusion"
    );
  }
}
