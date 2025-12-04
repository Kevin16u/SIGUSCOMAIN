// indoor-map.ts
import type { Feature, FeatureCollection, Geometry } from "geojson";

import floor1 from "./indoor-map/floor-1.json";
import floor2 from "./indoor-map/floor-2.json";
import floor3 from "./indoor-map/floor-3.json";

type IndoorProps = {
  name?: string;
  level_id?: number | string;
  level?: number | string;
  floor?: number | string;
  feature_type?: string;
  show?: boolean | string;
  [key: string]: unknown;
};

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number(value.trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

// ------------------------------------------------------------
// 🔥 SANITIZADOR PROFESIONAL (GARANTIZA 3D y datos limpios)
// ------------------------------------------------------------
function sanitizeFeature(
  feature: Feature<Geometry, IndoorProps>
): Feature<Geometry, IndoorProps> | null {
  const props = feature.properties ?? {};

  // --- Nivel ---
  let level = toNumber(props.level_id ?? props.level ?? props.floor);
  if (level == null) level = 1; // fallback por defecto

  if (![1, 2, 3].includes(level)) return null;

  // --- Geometría válida ---
  if (!feature.geometry || !feature.geometry.type || !feature.geometry.coordinates)
    return null;

  // --- Normalizar feature_type (GARANTIZA que SIEMPRE existe) ---
  let ft = (props.feature_type ?? "").toString().trim().toLowerCase();
  const name = (props.name ?? "").toString().trim().toLowerCase();

  // Detectar corredores por nombre (debe ir ANTES de otras normalizaciones)
  const isCorridorByName = 
    name.includes("paso") ||
    name.includes("entrada") ||
    name.includes("hall") ||
    name.includes("corredor") ||
    name.includes("pasillo");

  // Si el nombre indica corredor, forzar tipo corridor
  if (isCorridorByName) {
    ft = "corridor";
  } else {
    // Normalizar variaciones de feature_type a "unit"
    if (
      ft === "" ||
      ft === "salon" ||
      ft === "room" ||
      ft === "unidad" ||
      ft === "building" ||
      ft === "area" ||
      ft === "office" ||
      ft === "null" ||
      ft === "undefined"
    ) {
      ft = "unit";
    }

    // Pasillos / corredores normalizados por feature_type
    if (
      ft === "pasillo" ||
      ft === "corredor" ||
      ft === "hall" ||
      ft === "entrada"
    ) {
      ft = "corridor";
    }

    // GARANTÍA FINAL: Si quedó algo raro o vacío → unit (valor por defecto)
    // Esto asegura que TODOS los features tengan feature_type válido
    if (ft !== "unit" && ft !== "corridor") {
      ft = "unit";
    }
  }

  // GARANTÍA ABSOLUTA: feature_type DEBE ser "unit" o "corridor"
  if (ft !== "unit" && ft !== "corridor") {
    ft = "unit";
  }

  // --- Final (GARANTIZA que feature_type SIEMPRE existe) ---
  // Preservar el ID del feature si existe
  const sanitizedFeature: Feature<Geometry, IndoorProps> = {
    ...feature,
    properties: {
      ...props,
      feature_type: ft, // SIEMPRE será "unit" o "corridor"
      level_id: level,  // SIEMPRE será 1, 2, o 3
      show: true,
    },
  };

  // Asegurar que el ID se preserve si existe en el feature original
  if (feature.id !== undefined && feature.id !== null) {
    sanitizedFeature.id = feature.id;
  }

  return sanitizedFeature;
}

// ------------------------------------------------------------
// 🔥 Cargar y limpiar todos los pisos
// ------------------------------------------------------------
const rawFeatures: Feature<Geometry, IndoorProps>[] = [
  ...(floor1.features as any),
  ...(floor2.features as any),
  ...(floor3.features as any),
];

const seen = new Set<string>();
const cleaned: Feature<Geometry, IndoorProps>[] = [];

for (const f of rawFeatures) {
  const ok = sanitizeFeature(f);
  if (!ok) continue;

  const key =
    (ok.properties?.name ?? "NO_NAME") +
    "|" +
    ok.properties?.level_id +
    "|" +
    JSON.stringify(ok.geometry);

  if (seen.has(key)) continue;
  seen.add(key);

  cleaned.push(ok);
}

// ------------------------------------------------------------
// 🔥 Export final listo para 3D
// ------------------------------------------------------------
const indoorMap: FeatureCollection<Geometry, IndoorProps> = {
  type: "FeatureCollection",
  features: cleaned,
};

export default indoorMap;
