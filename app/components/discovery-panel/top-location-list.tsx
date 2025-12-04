import { LucideProps } from "lucide-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef } from "react";

import { Button } from "../ui/button";

interface Location {
  name: string;
  icon: React.ForwardRefExoticComponent<
    Omit<LucideProps, "ref"> & React.RefAttributes<SVGSVGElement>
  >;
  colors: string;
}

interface TopLocationsListProps {
  locations: Location[];
  onLocationClick: (name: string) => void;
}

export function TopLocationsList({
  locations,
  onLocationClick,
}: TopLocationsListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth } = scrollRef.current;
      const amount = clientWidth * 0.7; // scroll aproximadamente una tarjeta y media
      scrollRef.current.scrollTo({
        left: direction === "left" ? scrollLeft - amount : scrollLeft + amount,
        behavior: "smooth",
      });
    }
  };

  return (
    <>
      {/* Móviles: scroll horizontal con flechas */}
      <div className="relative w-full md:hidden">
        {/* Botón izquierda */}
        <button
          onClick={() => scroll("left")}
          className="absolute left-0 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white p-1 shadow-md dark:bg-gray-800"
        >
          <ChevronLeft className="h-5 w-5 text-gray-800 dark:text-white" />
        </button>

        {/* Contenedor de tarjetas con scroll */}
        <div
          ref={scrollRef}
          className="scrollbar-hide flex w-full gap-2 overflow-x-auto px-8 py-4"
        >
          {locations.map((location) => (
            <button
              key={location.name}
              onClick={() => onLocationClick(location.name)}
              className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 shadow-md ${location.colors} flex-shrink-0 transition-shadow duration-200 hover:shadow-lg`}
            >
              <location.icon
                size={16}
                className="text-gray-700 dark:text-gray-200"
              />
              <span className="text-sm text-gray-800 dark:text-gray-100">
                {location.name}
              </span>
            </button>
          ))}
        </div>

        {/* Botón derecha */}
        <button
          onClick={() => scroll("right")}
          className="absolute right-0 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white p-1 shadow-md dark:bg-gray-800"
        >
          <ChevronRight className="h-5 w-5 text-gray-800 dark:text-white" />
        </button>
      </div>

      {/* Escritorio: grid */}
      <div className="hidden md:grid md:grid-cols-4 md:justify-items-center md:gap-1">
        {locations.map((location) => (
          <div className="flex flex-col items-center" key={location.name}>
            <Button
              className={`rounded-full shadow-sm ${location.colors} transition-shadow duration-200 hover:shadow-md`}
              variant="ghost"
              size="icon"
              title={location.name}
              onClick={() => onLocationClick(location.name)}
            >
              <location.icon size={16} />
            </Button>
            <span className="mt-1 max-w-[80px] hyphens-auto break-words text-center text-xs text-gray-600 dark:text-gray-300">
              {location.name}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
