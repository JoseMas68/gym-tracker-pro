// Forma del estado completo de un usuario tal y como viaja entre servidor y cliente.
import type { Registro } from "./core";
import type { Rutina, Sesion } from "./rutinas";

export type Ajustes = {
  rutinaActiva: string;
  descanso: number;
  tema: "oscuro" | "claro" | "auto";
  videosPropios: Record<string, string>;
  videosOcultos: Record<string, boolean>;
  fusionIgnoradas: string[];
  aiLevel: "basico" | "avanzado" | "experto";
  trainingIntensity: "hiit" | "moderada" | "baja";
};
export type EstadoApp = { datos: Registro[]; rutinas: Rutina[]; sesion: Sesion | null; ajustes: Ajustes };

export const AJUSTES_DEFECTO: Ajustes = {
  rutinaActiva: "",
  descanso: 90,
  tema: "oscuro",
  videosPropios: {},
  videosOcultos: {},
  fusionIgnoradas: [],
  aiLevel: "avanzado",
  trainingIntensity: "moderada",
};
