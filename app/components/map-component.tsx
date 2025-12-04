// map-component.tsx
import MaplibreInspect from "@maplibre/maplibre-gl-inspect";
import "@maplibre/maplibre-gl-inspect/dist/maplibre-gl-inspect.css";
import maplibregl, { FullscreenControl, NavigationControl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef } from "react";
import config from "~/config";
import IndoorMapLayer from "~/layers/indoor-map-layer";
import POIsLayer from "~/layers/pois-layer";
import building from "~/mock/building-final-fixed";
import useMapStore from "~/stores/use-map-store";
import useFloorStore from "~/stores/floor-store";
import DiscoveryPanel from "./discovery-panel/discovery-panel";
import { FloorUpDownControl } from "./floor-up-down-control";
import { IndoorMapGeoJSON } from "~/types/geojson";
import OIMLogo from "../controls/oim-logo";
import { Theme, useTheme } from "remix-themes";
import "~/maplibre.css";

export default function MapComponent() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const [theme] = useTheme();

  const setMapInstance = useMapStore((state) => state.setMapInstance);
  const { setCurrentFloor } = useFloorStore();

  const indoorMapLayer = useMemo(
    () =>
      new IndoorMapLayer(
        building.indoor_map as IndoorMapGeoJSON,
        theme as string,
      ),
    [theme],
  );

  const poisLayer = useMemo(
    () => new POIsLayer(building.pois as GeoJSON.GeoJSON, theme as string),
    [theme],
  );

  useEffect(() => {
    if (!mapContainer.current) return;

    const map = new maplibregl.Map({
      ...config.mapConfig,
      style: config.mapStyles[theme as Theme],
      container: mapContainer.current,
    });

    setMapInstance(map);

    map.on("load", () => {
      try {
        map.addLayer(indoorMapLayer);
        map.addLayer(poisLayer);

        // Piso inicial - usar setTimeout para asegurar que las capas estén completamente inicializadas
        setCurrentFloor(1);
        // Esperar más tiempo para asegurar que todas las capas estén listas
        setTimeout(() => {
          indoorMapLayer.setFloorLevel(1);
          poisLayer.setFloorLevel(1);
        }, 300);

        indoorMapLayer.setIndoorRoutes(
          building.indoor_routes as unknown as GeoJSON.FeatureCollection<
            GeoJSON.Geometry,
            { floor?: number; [key: string]: unknown }
          >,
        );
      } catch (error) {
        console.error("Failed to initialize map layers:", error);
      }
    });

    map.addControl(new NavigationControl(), "bottom-right");
    map.addControl(new FullscreenControl(), "bottom-right");

    if (process.env.NODE_ENV === "development") {
      map.addControl(
        new MaplibreInspect({
          popup: new maplibregl.Popup({
            closeOnClick: false,
          }),
          blockHoverPopupOnClick: true,
        }),
        "bottom-right",
      );
    }

    map.addControl(new OIMLogo());

    return () => {
      map.remove();
    };
  }, [indoorMapLayer, poisLayer, setMapInstance, setCurrentFloor, theme]);

  return (
    <div className="flex size-full flex-col">
      {/* DiscoveryPanel es quien debería, al seleccionar un resultado:
          - usar useMapStore() para obtener `map`
          - usar useFloorStore() para cambiar piso
          - llamar indoorMapLayer.highlightFeature(...) o similar
      */}
      <DiscoveryPanel />
      {process.env.NODE_ENV === "development" && (
        <FloorUpDownControl
          indoorMapLayer={indoorMapLayer}
          poisLayer={poisLayer}
        />
      )}

      <div ref={mapContainer} className="size-full" />
    </div>
  );
}
