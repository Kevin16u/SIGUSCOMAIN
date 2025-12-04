// use-indoor-geocoder.ts
import { useEffect, useRef } from "react";
import { IndoorGeocoder, POIFeature } from "~/utils/indoor-geocoder";
import building from "~/mock/building-final-fixed";
import type { Feature, Geometry } from "geojson";

type IndoorProps = {
  name?: string;
  level_id?: number;
  feature_type?: string;
  [key: string]: unknown;
};

export function useIndoorGeocoder() {
  const geocoderRef = useRef<IndoorGeocoder | null>(null);

  if (!geocoderRef.current) {
    const poiFeatures = (building.pois.features ?? []) as POIFeature[];

    // Convertimos aulas, labs, oficinas, etc. en POIFeature
    const roomFeatures: POIFeature[] = (
      building.indoor_map.features as Feature<Geometry, IndoorProps>[]
    )
      .filter((f) => {
        const props = f.properties ?? {};
        const name = props.name;
        const type = props.feature_type;
        const level = props.level_id;

        if (!name || typeof name !== "string") return false;
        if (typeof level !== "number") return false;

        // Filtrar por tipos útiles
        const t = (type ?? "").toString().toLowerCase();
        return (
          t.includes("room") ||
          t.includes("lab") ||
          t.includes("laboratorio") ||
          t.includes("aula") ||
          t.includes("oficina") ||
          t.includes("biblioteca") ||
          t.includes("baño")
        );
      })
      .map((f, index) => {
        const props = f.properties ?? {};
        const level = props.level_id;

        // Preservar el ID original del feature si existe, sino generar uno
        const originalId = f.id ?? props.id;
        const featureId = originalId != null 
          ? (typeof originalId === "number" ? originalId : (typeof originalId === "string" && /^\d+$/.test(originalId) ? Number(originalId) : `indoor-${level}-${index}`))
          : `indoor-${level}-${index}`;

        return {
          // MiniSearch exige id, name y fields obligatorios
          id: featureId,   // 👈 Usar ID original si existe
          name: props.name ?? `Feature ${index}`,
          level_id: level,
          geometry: f.geometry,
          properties: {
            ...props,
            id: featureId, // Preservar el ID en properties también
            level_id: level,
          },
        } as unknown as POIFeature;
      });

    const allFeatures: POIFeature[] = [...poiFeatures, ...roomFeatures];

    geocoderRef.current = new IndoorGeocoder(allFeatures);
  }

  useEffect(() => {}, []);

  return geocoderRef.current;
}
