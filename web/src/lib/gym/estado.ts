// Forma del estado completo de un usuario tal y como viaja entre servidor y cliente.
import type { Ejercicio } from "./catalogo";
import type { Registro } from "./core";
import type { Medida } from "./medidas";
import type { Plan } from "./plan";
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
  /** Ciclos de 3 semanas de carga y 1 de descarga */
  periodizar: boolean;
};
export type EstadoApp = { datos: Registro[]; rutinas: Rutina[]; sesion: Sesion | null; ajustes: Ajustes; medidas: Medida[]; propios: Ejercicio[]; planes: Plan[] };

export const AJUSTES_DEFECTO: Ajustes = {
  rutinaActiva: "",
  descanso: 90,
  tema: "oscuro",
  videosPropios: {},
  videosOcultos: {},
  fusionIgnoradas: [],
  aiLevel: "avanzado",
  trainingIntensity: "moderada",
  periodizar: true,
};
