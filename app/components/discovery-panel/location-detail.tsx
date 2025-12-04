import { X } from "lucide-react";
import { POI } from "~/types/poi";
import { Button } from "../ui/button";
import { DropdownMenu, DropdownMenuTrigger } from "../ui/dropdown-menu";
import building from "~/mock/building";

interface LocationDetailProps {
  selectedPOI: POI;
  handleBackClick: () => void;
}
export default function LocationDetail({
  selectedPOI,
  handleBackClick,
}: LocationDetailProps) {
  // Buscar el POI en building.pois para obtener la información del piso
  const poiData = building.pois.features.find(
    (poi) => poi.properties?.id === selectedPOI.id,
  );
  const floor = poiData?.properties?.floor || 1;

  return (
    <div className="space-y-4">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">{selectedPOI.name}</h2>
          <p className="text-xs text-gray-600 dark:text-gray-400">
            {floor}º Piso
          </p>
        </div>
        <div className="flex space-x-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild></DropdownMenuTrigger>
          </DropdownMenu>
          <Button
            variant="ghost"
            onClick={handleBackClick}
            size="icon"
            className="rounded-full p-2 hover:bg-gray-200 dark:hover:bg-gray-700"
          >
            <X size={16} />
          </Button>
        </div>
      </div>
      {/*Boton de indicaciones 
      <Button
        className="w-full rounded-full"
        onClick={handleDirectionsClick}
        variant="primary"
      >
        <Navigation2 className="mr-2" size={18} />
        Indicaciones
      </Button>
      */}
    </div>
  );
}
