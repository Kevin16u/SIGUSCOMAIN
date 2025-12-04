import MiniSearch, { SearchResult } from "minisearch";
import { POI } from "~/types/poi";

interface POIProperties {
  id: string | number;         // 🔥 Aceptamos ambos
  name: string;
  type?: string;
  level_id?: number;
  floor?: number;               // legacy
  metadata?: Record<string, any>;
  building_id?: string;
}

export interface POIFeature extends GeoJSON.Feature<GeoJSON.Point> {
  properties: POIProperties;
}

/**
 * IndoorGeocoder - fixed version
 * Funciona para POIs y para features indoor sin ID original.
 */
export class IndoorGeocoder {
  private miniSearch: MiniSearch;
  private cutoffThreshold: number;

  constructor(pois: POIFeature[], cutoffThreshold: number = 0.3) {
    this.cutoffThreshold = cutoffThreshold;

    this.miniSearch = new MiniSearch({
      fields: ["name"],                        // Se busca por nombre
      storeFields: ["id", "name", "geometry", "level_id"], // 🔥 guardamos id, geometry y level_id
      idField: "id",                           // 🔥 MiniSearch usará este campo
    });

    // 🔥 Aquí corregimos el problema:
    // Creamos un documento SIEMPRE con ".id"
    const flattenPOIs = pois.map((feature, index) => {
      const props = feature.properties ?? {};

      // Asignamos ID si no tiene
      const id =
        props.id !== undefined && props.id !== null
          ? props.id
          : `auto-${index}`; // 🔥 ID generado

      return {
        id,                        // ← obligatorio
        name: props.name ?? "N/A",
        geometry: feature.geometry,
        type: props.type ?? "room",
        level_id: props.level_id ?? props.floor ?? (feature as any).level_id ?? null,
      };
    });

    this.miniSearch.addAll(flattenPOIs);
  }

  public indoorGeocodeInput(input: string): POI {
    const results = this.miniSearch.search(input);
    if (results.length === 0) throw new Error("No results found.");

    const r = results[0];
    return {
      id: r.id,
      name: r.name,
      coordinates: r.geometry.coordinates,
      level_id: (r as any).level_id ?? null, // Incluir level_id en el resultado
    };
  }

  public getAutocompleteResults(
    query: string,
    maxResults: number = 5,
  ): Array<POI> {
    if (!query) return [];

    const results = this.miniSearch.search(query, { prefix: true });
    if (results.length === 0) return [];

    const topScore = results[0].score;
    const cutoffIndex = this.getCutoffIndex(results, topScore);

    const relevant =
      cutoffIndex > 0 ? results.slice(0, cutoffIndex) : results.slice(0, 5);

    return relevant.slice(0, maxResults).map((r) => ({
      id: r.id,
      name: r.name,
      coordinates: r.geometry.coordinates,
      level_id: (r as any).level_id ?? null, // Incluir level_id en los resultados
    }));
  }

  private getCutoffIndex(results: SearchResult[], topScore: number): number {
    return results.findIndex((result, index) => {
      if (index === 0) return false;
      const scoreDiff = topScore - result.score;
      return scoreDiff > topScore * this.cutoffThreshold;
    });
  }
}
