import { CustomLayerInterface, Map } from "maplibre-gl";
import maplibregl from "maplibre-gl";

export default class POIsLayer implements CustomLayerInterface {
  id: string = "pois";
  type = "custom" as const;
  private POIs: GeoJSON.GeoJSON;
  private theme: string;
  private map: Map | null = null;

  constructor(POIs: GeoJSON.GeoJSON, theme: string = "light") {
    this.POIs = POIs;
    this.theme = theme;
  }

  render = () => {
    // El render no se usa en capas personalizadas sin canvas 3D
  };

  onAdd(map: Map): void {
    this.map = map;
    const lightColor = {
      text: "#404040",
      halo: "#ffffff",
    };

    const darkColor = {
      text: "#ffffff",
      halo: "#404040",
    };

    const color = this.theme === "light" ? lightColor : darkColor;

    // 1. Agrega la fuente GeoJSON
    map.addSource("pois", {
      type: "geojson",
      data: this.POIs,
    });

    // Cargar todos los iconos
    Promise.all([
      map.loadImage("/icons/marker-icon.png"),
      map.loadImage("/icons/restaurant.png"),
      map.loadImage("/icons/library.png"),
      map.loadImage("/icons/bathroom.png"),
      map.loadImage("/icons/entrance.png"),
      map.loadImage("/icons/gym.png"),
      map.loadImage("/icons/coffee.png"), // Nuevo
      map.loadImage("/icons/college.png"), // Nuevo
      map.loadImage("/icons/stairs.png"), // Nuevo
      map.loadImage("/icons/accessible.png"), // Nuevo
    ])
      .then(
        ([
          defaultIconResponse,
          restaurantIconResponse,
          libraryIconResponse,
          bathroomIconResponse,
          entranceIconResponse,
          gymIconResponse,
          coffeeIconResponse, // Nuevo
          collegeIconResponse, // Nuevo
          stairsIconResponse, // Nuevo
          accessibleIconResponse, // Nuevo
        ]) => {
          const defaultIcon = defaultIconResponse.data;
          const restaurantIcon = restaurantIconResponse.data;
          const libraryIcon = libraryIconResponse.data;
          const bathroomIcon = bathroomIconResponse.data;
          const entranceIcon = entranceIconResponse.data;
          const gymIcon = gymIconResponse.data;
          const coffeeIcon = coffeeIconResponse.data; // Nuevo
          const collegeIcon = collegeIconResponse.data; // Nuevo
          const stairsIcon = stairsIconResponse.data; // Nuevo
          const accessibleIcon = accessibleIconResponse.data; // Nuevo

          if (!map.hasImage("custom-marker")) {
            map.addImage("custom-marker", defaultIcon);
          }
          if (!map.hasImage("restaurant-marker")) {
            map.addImage("restaurant-marker", restaurantIcon);
          }
          if (!map.hasImage("library-marker")) {
            map.addImage("library-marker", libraryIcon);
          }
          if (!map.hasImage("bathroom-marker")) {
            map.addImage("bathroom-marker", bathroomIcon);
          }
          if (!map.hasImage("entrance-marker")) {
            map.addImage("entrance-marker", entranceIcon);
          }
          if (!map.hasImage("gym-marker")) {
            map.addImage("gym-marker", gymIcon);
          }
          if (!map.hasImage("coffee-marker")) {
            // Nuevo
            map.addImage("coffee-marker", coffeeIcon);
          }
          if (!map.hasImage("college-marker")) {
            // Nuevo
            map.addImage("college-marker", collegeIcon);
          }
          if (!map.hasImage("stairs-marker")) {
            // Nuevo
            map.addImage("stairs-marker", stairsIcon);
          }
          if (!map.hasImage("accessible-marker")) {
            // Nuevo
            map.addImage("accessible-marker", accessibleIcon);
          }

          // 1) Minimal dot ONLY for features that would otherwise use the attached default marker icons
          //    i.e., POIs whose `type` is NOT one of the custom icon types below
          map.addLayer({
            id: "poi-dot",
            type: "circle",
            source: "pois",
            minzoom: 16,
            filter: [
              "all",
              [
                "!in",
                "type",
                "restaurant",
                "library",
                "bathroom",
                "entrance",
                "escalera",
                "rampa",
                "gym",
                "coffee",
                "college",
                "stairs",
                "accessible",
              ],
            ],
            paint: {
              "circle-radius": [
                "interpolate",
                ["linear"],
                ["zoom"],
                16,
                2.4,
                18,
                3.2,
                20,
                3.8,
              ],
              "circle-color": "#4897ff",
              "circle-stroke-color":
                this.theme === "light" ? "#ffffff" : "#111827",
              "circle-stroke-width": 1,
              "circle-opacity": 0.9,
            },
          });

          // 2) Keep icon symbols for known types (unchanged icons)
          map.addLayer({
            id: "poi-icon",
            type: "symbol",
            source: "pois",
            minzoom: 16,
            filter: [
              "in",
              "type",
              "restaurant",
              "library",
              "bathroom",
              "entrance",
              "escalera",
              "rampa",
              "gym",
              "coffee",
              "college",
              "stairs",
              "accessible",
            ],
            layout: {
              "icon-image": [
                "match",
                ["get", "type"],
                "restaurant",
                "restaurant-marker",
                "library",
                "library-marker",
                "bathroom",
                "bathroom-marker",
                "entrance",
                "entrance-marker",
                "escalera",
                "stairs-marker",
                "rampa",
                "accessible-marker",
                "gym",
                "gym-marker",
                "coffee",
                "coffee-marker", // Nuevo
                "college",
                "college-marker", // Nuevo
                "custom-marker",
              ],
              "icon-size": [
                "interpolate",
                ["linear"],
                ["zoom"],
                16,
                [
                  "match",
                  ["get", "type"],
                  "restaurant",
                  0.6,
                  "library",
                  0.6,
                  "bathroom",
                  0.5,
                  "entrance",
                  0.5,
                  "escalera",
                  0.5,
                  "rampa",
                  0.5,
                  "gym",
                  0.6,
                  "coffee",
                  0.5, // Nuevo
                  "college",
                  0.6, // Nuevo
                  0.5,
                ],
                18,
                [
                  "match",
                  ["get", "type"],
                  "restaurant",
                  0.7,
                  "library",
                  0.7,
                  "bathroom",
                  0.6,
                  "entrance",
                  0.6,
                  "escalera",
                  0.6,
                  "rampa",
                  0.6,
                  "gym",
                  0.7,
                  "coffee",
                  0.6, // Nuevo
                  "college",
                  0.7, // Nuevo
                  0.5,
                ],
                20,
                [
                  "match",
                  ["get", "type"],
                  "restaurant",
                  0.8,
                  "library",
                  0.8,
                  "bathroom",
                  0.7,
                  "entrance",
                  0.7,
                  "escalera",
                  0.7,
                  "rampa",
                  0.7,
                  "gym",
                  0.8,
                  "coffee",
                  0.7, // Nuevo
                  "college",
                  0.8, // Nuevo
                  0.6,
                ],
              ],
              "icon-anchor": "bottom",
              "icon-allow-overlap": true,
            },
          });

          map.addLayer({
            id: "poi-label",
            type: "symbol",
            source: "pois",
            minzoom: 16,
            layout: {
              "text-field": ["get", "name"],
              "text-font": ["Noto Sans Regular"],
              "text-size": [
                "match",
                ["get", "type"],
                "restaurant",
                14,
                "library",
                14,
                "bathroom",
                12,
                "entrance",
                12,
                "escalera",
                12,
                "rampa",
                12,
                "gym",
                14,
                "coffee",
                12, // Nuevo
                "college",
                14, // Nuevo
                12,
              ],
              "text-offset": [0, 1.2],
              "text-anchor": "top",
            },
            paint: {
              "text-color": color.text,
              "text-halo-color": color.halo,
              "text-halo-width": 1.5,
            },
          });
        },
      )
      .catch((error) => {
        console.error("Error al cargar los iconos:", error);
      });
  }

  setFloorLevel(level: number) {
    if (!this.map || !this.POIs) {
      console.warn(`[DEBUG POIsLayer] setFloorLevel(${level}): map o POIs no disponibles`);
      return;
    }

    const source = this.map.getSource("pois") as maplibregl.GeoJSONSource;
    if (!source) {
      console.warn(`[DEBUG POIsLayer] setFloorLevel(${level}): source 'pois' no encontrado`);
      return;
    }

    const allFeatures = (this.POIs as GeoJSON.FeatureCollection).features;
    
    // Normalizar y filtrar features, asegurando que todos tengan level_id
    const filteredFeatures = allFeatures
      .map((feature: GeoJSON.Feature) => {
        const props = feature.properties || {};
        
        // Intentar múltiples campos para obtener el piso
        let raw = props.floor ?? props.piso ?? props.Floor ?? props.level_id ?? props.Level;
        
        if (raw === undefined || raw === null) {
          console.warn(`[DEBUG POIsLayer Piso${level}] Feature sin floor:`, {
            name: props.name,
            id: props.id,
            allProps: Object.keys(props)
          });
          return null;
        }
        
        // Normalizar a número
        let normalizedLevel: number | null = null;
        
        if (Array.isArray(raw)) {
          const numArray = raw.map((r) => Number(r)).filter((n) => !Number.isNaN(n));
          if (numArray.length > 0) {
            // Si el nivel actual está en el array, usarlo; si no, usar el primero
            normalizedLevel = numArray.includes(level) ? level : numArray[0];
          }
        } else {
          const n = Number(raw);
          if (!Number.isNaN(n)) {
            normalizedLevel = n;
          }
        }
        
        if (normalizedLevel === null) {
          console.warn(`[DEBUG POIsLayer Piso${level}] Feature con floor inválido:`, {
            name: props.name,
            id: props.id,
            rawFloor: raw,
            type: typeof raw
          });
          return null;
        }
        
        // Filtrar solo los que coinciden con el nivel actual
        if (normalizedLevel !== level) {
          return null;
        }
        
        // Crear feature normalizado con level_id garantizado
        return {
          ...feature,
          properties: {
            ...props,
            floor: normalizedLevel,
            level_id: normalizedLevel, // 🔥 Garantizar level_id
            piso: normalizedLevel, // 🔥 También agregar piso normalizado
          }
        };
      })
      .filter((f): f is GeoJSON.Feature => f !== null);

    console.log(`[DEBUG POIsLayer Piso${level}] Filtrado: ${filteredFeatures.length}/${allFeatures.length} features`);
    
    if (filteredFeatures.length === 0 && allFeatures.length > 0) {
      console.warn(`[DEBUG POIsLayer Piso${level}] ⚠️ No se encontraron POIs para el piso ${level}. Verificar que los POIs tengan floor=${level}`);
    }

    source.setData({
      type: "FeatureCollection",
      features: filteredFeatures,
    });
  }

  onRemove(map: Map): void {
    // Limpieza al remover la capa
    if (map.getLayer("poi-icon")) map.removeLayer("poi-icon");
    if (map.getLayer("poi-label")) map.removeLayer("poi-label");
    if (map.getSource("pois")) map.removeSource("pois");
    if (map.hasImage("custom-marker")) map.removeImage("custom-marker");
    if (map.hasImage("restaurant-marker")) map.removeImage("restaurant-marker");
    if (map.hasImage("library-marker")) map.removeImage("library-marker");
    if (map.hasImage("bathroom-marker")) map.removeImage("bathroom-marker");
    if (map.hasImage("entrance-marker")) map.removeImage("entrance-marker");
    if (map.hasImage("gym-marker")) map.removeImage("gym-marker");
    if (map.hasImage("coffee-marker")) map.removeImage("coffee-marker"); // Nuevo
    if (map.hasImage("college-marker")) map.removeImage("college-marker"); // Nuevo
    if (map.hasImage("stairs-marker")) map.removeImage("stairs-marker"); // Nuevo
    if (map.hasImage("accessible-marker")) map.removeImage("accessible-marker"); // Nuevo
  }
}
