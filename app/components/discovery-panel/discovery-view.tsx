import { useEffect, useState } from "react";
import topLocations from "~/mock/top-locations";
import { POI } from "~/types/poi";
import { IndoorGeocoder } from "~/utils/indoor-geocoder";
import SearchBar from "./search-bar";
import SuggestionsList from "./suggestions-list";
import { TopLocationsList } from "./top-location-list";

interface DiscoveryViewProps {
  indoorGeocoder: IndoorGeocoder;
  onSelectPOI: (poi: POI) => void;
}

export default function DiscoveryView({
  indoorGeocoder,
  onSelectPOI,
}: DiscoveryViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<Array<POI>>([]);

  const handleBackClick = () => {
    setIsSearching(false);
    setSearchQuery("");
  };

  // ============================================================
  // 🔥 Actualizamos sugerencias con level_id, geometry, etc.
  // ============================================================
  useEffect(() => {
    if (!searchQuery) {
      setSuggestions([]);
      return;
    }

    const results = indoorGeocoder.getAutocompleteResults(searchQuery);

    // 🔥 Muy importante: completar POI con level_id para cambio de piso
    const enhanced = results.map((r) => ({
      id: r.id,
      name: r.name,
      coordinates: r.coordinates,
      // En IndoorGeocoder ya guardamos level_id en storeFields
      level_id: (r as any).level_id ?? (r as any).properties?.level_id ?? null,
    }));

    setSuggestions(enhanced);
  }, [searchQuery, indoorGeocoder]);

  // ============================================================
  // 🔥 Selección de sugerencia (va al DiscoveryPanel)
  // ============================================================
  function handleSuggestionClick(suggestion: POI) {
    setSearchQuery(suggestion.name);
    setIsSearching(false);

    // 🔥 Enviar POI COMPLETO con piso
    onSelectPOI({
      ...suggestion,
      level_id:
        suggestion.level_id ??
        (suggestion as any).properties?.level_id ??
        null,
    });
  }

  // ===========================================================
  // 🔥 Selección desde TopLocations (favoritos)
  // ===========================================================
  function handleTopLocationsClick(topLocationName: string) {
    setSearchQuery(topLocationName);

    try {
      const poi = indoorGeocoder.indoorGeocodeInput(topLocationName);
      if (!poi) {
        console.error(`Location "${topLocationName}" not found`);
        return;
      }

      // 🔥 completar piso (si viene del indoor)
      const level =
        (poi as any).level_id ??
        (poi as any).properties?.level_id ??
        null;

      onSelectPOI({
        ...poi,
        level_id: level,
      });
    } catch (error) {
      console.error("Failed to geocode location:", error);
    }
  }

  return (
    <>
      <div className="relative flex items-center md:mb-6">
        <div className="relative grow">
          <SearchBar
            isSearching={isSearching}
            searchQuery={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setIsSearching(true)}
            onBack={handleBackClick}
          />
        </div>
      </div>

      {isSearching ? (
        <SuggestionsList
          suggestions={suggestions}
          searchQuery={searchQuery}
          onSuggestionClick={handleSuggestionClick}
        />
      ) : (
        <TopLocationsList
          locations={topLocations}
          onLocationClick={handleTopLocationsClick}
        />
      )}
    </>
  );
}
