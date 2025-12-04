import {
  Landmark, // Facultad de Economía
  Settings, // Facultad de Ingeniería
  GraduationCap, // Facultad de Educación
  Languages, // Facultad de Lenguas
  Palette,
} from "lucide-react";

const topLocations = [
  {
    name: "Facultad de Economía",
    icon: Landmark,
    colors:
      "bg-yellow-100 text-yellow-700 dark:bg-yellow-700 dark:text-yellow-100",
  },
  {
    name: "Facultad de Ingenieria",
    icon: Settings,
    colors: "bg-blue-100 text-blue-700 dark:bg-blue-700 dark:text-blue-100",
  },
  {
    name: "Facultad de Educación",
    icon: GraduationCap,
    colors: "bg-green-100 text-green-700 dark:bg-green-700 dark:text-green-100",
  },
  {
    name: "Facultad de Edu. Ileusco",
    icon: Languages,
    colors:
      "bg-purple-100 text-purple-700 dark:bg-purple-700 dark:text-purple-100",
  },
  {
    name: "Facultad de Artes",
    icon: Palette,
    colors: "bg-pink-100 text-pink-700 dark:bg-pink-700 dark:text-pink-100",
  },
];

export default topLocations;
