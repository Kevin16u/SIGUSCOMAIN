import { NavigationControl } from "maplibre-gl";
import { useEffect } from "react";
import IndoorMapLayer from "~/layers/indoor-map-layer";
import POIsLayer from "~/layers/pois-layer";
import useFloorStore from "~/stores/floor-store";
import useMapStore from "~/stores/use-map-store";

interface FloorUpDownControlProps {
  indoorMapLayer: IndoorMapLayer;
  poisLayer?: POIsLayer;
}

export function FloorUpDownControl({
  indoorMapLayer,
  poisLayer,
}: FloorUpDownControlProps) {
  const map = useMapStore((state) => state.mapInstance);
  const { currentFloor, setCurrentFloor } = useFloorStore();

  useEffect(() => {
    let floorControl: NavigationControl | null = null;
    let mounted = true;

    const init = async () => {
      const floors = await indoorMapLayer.getAvailableFloors();
      if (!mounted) return;

      const maxFloor = floors.length ? Math.max(...floors) : 1;
      const minFloor = floors.length ? Math.min(...floors) : 1;

      floorControl = new NavigationControl({
        showCompass: false,
        showZoom: false,
        visualizePitch: false,
      });

      map?.addControl(floorControl, "bottom-right");

      // Crear contenedor para centrar los controles
      const floorContainer = document.createElement("div");
      floorContainer.style.cssText = `
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
      `;

      // Botón de subir
      const upButton = document.createElement("button");
      upButton.className =
        "maplibregl-ctrl-icon maplibregl-ctrl-floor-up dark:text-black";
      upButton.innerHTML = "&#8593;"; // Up arrow
      upButton.addEventListener("click", () => {
        const nextFloor = currentFloor + 1;
        if (nextFloor <= maxFloor) {
          setCurrentFloor(nextFloor);
          indoorMapLayer.setFloorLevel(nextFloor);
          if (poisLayer) {
            poisLayer.setFloorLevel(nextFloor);
          }
          // Actualizar el indicador
          floorIndicator.textContent = `P${nextFloor}`;
          // Habilitar el botón de bajar
          downButton.style.opacity = "1";
          downButton.style.cursor = "pointer";
        }
        // grey out up button if reached max
        if (nextFloor >= maxFloor) {
          upButton.style.opacity = "0.5";
          upButton.style.cursor = "not-allowed";
        } else {
          upButton.style.opacity = "1";
          upButton.style.cursor = "pointer";
        }
      });

      // Indicador de piso actual
      const floorIndicator = document.createElement("div");
      floorIndicator.className = "maplibregl-ctrl-floor-indicator";
      floorIndicator.style.cssText = `
        background: white;
        border: 1px solid #ccc;
        border-radius: 4px;
        padding: 4px 8px;
        font-size: 12px;
        font-weight: bold;
        color: #333;
        min-width: 20px;
        text-align: center;
        box-shadow: 0 1px 2px rgba(0,0,0,0.1);
        margin: 2px 0;
      `;
      floorIndicator.textContent = `P${currentFloor}`;

      // Botón de bajar
      const downButton = document.createElement("button");
      downButton.className =
        "maplibregl-ctrl-icon maplibregl-ctrl-floor-down dark:text-black";
      downButton.innerHTML = "&#8595;"; // Down arrow

      // Aplicar grey out si estamos en el primer/minimo piso
      if (currentFloor <= minFloor) {
        downButton.style.opacity = "0.5";
        downButton.style.cursor = "not-allowed";
      }

      if (currentFloor >= maxFloor) {
        upButton.style.opacity = "0.5";
        upButton.style.cursor = "not-allowed";
      }

      downButton.addEventListener("click", () => {
        const nextFloor = currentFloor - 1;
        if (nextFloor >= minFloor) {
          setCurrentFloor(nextFloor);
          indoorMapLayer.setFloorLevel(nextFloor);
          if (poisLayer) {
            poisLayer.setFloorLevel(nextFloor);
          }
          // Actualizar el indicador
          floorIndicator.textContent = `P${nextFloor}`;
          // Aplicar grey out si llegamos al primer piso
          if (nextFloor <= minFloor) {
            downButton.style.opacity = "0.5";
            downButton.style.cursor = "not-allowed";
          } else {
            downButton.style.opacity = "1";
            downButton.style.cursor = "pointer";
          }
          // enable up button
          upButton.style.opacity = "1";
          upButton.style.cursor = "pointer";
        }
      });

      // Agregar elementos al contenedor centrado
      floorContainer.append(upButton);
      floorContainer.append(floorIndicator);
      floorContainer.append(downButton);

      // Agregar el contenedor centrado al control existente
      floorControl._container.append(floorContainer);
    };

    init();

    return () => {
      mounted = false;
      if (floorControl) map?.removeControl(floorControl);
    };
  }, [map, currentFloor, setCurrentFloor, indoorMapLayer]);

  return null;
}
