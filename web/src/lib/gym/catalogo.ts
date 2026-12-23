// Catálogo de ejercicios como entidad: cada ejercicio tiene músculo principal, músculos secundarios,
// otros nombres con los que puede aparecer en el historial, y ajustes de carga.
// La base vive aquí; lo que el usuario crea o corrige se guarda en la tabla `exercise` y tiene prioridad.

export const norm = (s: unknown): string =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const MUSCULOS = ["Pecho", "Espalda", "Hombros", "Bíceps", "Tríceps", "Cuádriceps", "Isquiotibiales", "Glúteos", "Aductores", "Abdominales", "Gemelos", "Cardio", "Otros"];

export type Ejercicio = {
  id: string;
  nombre: string;
  principal: string;
  secundarios: string[];
  /** Salto de los botones − / + en kilos */
  paso: number;
  /** El propio cuerpo es parte de la carga (dominadas, fondos…) */
  corporal: boolean;
};
export type EjercicioBase = Ejercicio & { bloque: string; alias: string[] };
export const PASO_DEFECTO = 2.5;

type Def = [nombre: string, principal: string, secundarios: string[], alias?: string[], extra?: { paso?: number; corporal?: boolean }];
const BLOQUES: [string, Def[]][] = [
  ["Pierna · máquina", [
    ["Prensa de piernas", "Cuádriceps", ["Glúteos", "Aductores"], ["Leg Press"], { paso: 5 }],
    ["Extensión de cuádriceps", "Cuádriceps", [], ["Leg Extension"]],
    ["Curl femoral sentado", "Isquiotibiales", [], ["Seated Leg Curling", "Seated Leg Curl"]],
    ["Curl femoral tumbado", "Isquiotibiales", ["Gemelos"], ["Lying Leg Curl"]],
    ["Aductor", "Aductores", []],
    ["Abductor", "Glúteos", []],
    ["Hip Thrust máquina", "Glúteos", ["Isquiotibiales"], [], { paso: 5 }],
    ["Gemelos en máquina", "Gemelos", [], ["Gemelos"]],
    ["Hack Squat", "Cuádriceps", ["Glúteos"], [], { paso: 5 }],
    ["Smith en cuclillas", "Cuádriceps", ["Glúteos"]],
  ]],
  ["Pierna · libre", [
    ["Sentadilla", "Cuádriceps", ["Glúteos", "Aductores"]],
    ["Sentadilla búlgara", "Cuádriceps", ["Glúteos"]],
    ["Peso muerto rumano", "Isquiotibiales", ["Glúteos", "Espalda"], ["Romanian Deadlift"]],
    ["Peso muerto convencional", "Espalda", ["Glúteos", "Isquiotibiales"]],
    ["Zancadas con mancuernas", "Glúteos", ["Cuádriceps"]],
    ["Step up", "Glúteos", ["Cuádriceps"]],
    ["Gemelos de pie", "Gemelos", []],
  ]],
  ["Pecho", [
    ["Press Horizontal", "Pecho", ["Tríceps", "Hombros"]],
    ["Press banca", "Pecho", ["Tríceps", "Hombros"]],
    ["Press inclinado mancuernas", "Pecho", ["Hombros", "Tríceps"], [], { paso: 2 }],
    ["Peck Deck", "Pecho", ["Hombros"], ["Pec Deck"]],
    ["Peck Black", "Pecho", ["Hombros"], ["Peck back"]],
    ["Aperturas con mancuernas", "Pecho", ["Hombros"], [], { paso: 2 }],
    ["Cruce de poleas", "Pecho", ["Hombros"]],
    ["Fondos en paralelas", "Pecho", ["Tríceps", "Hombros"], [], { corporal: true }],
  ]],
  ["Espalda", [
    ["Jalón al pecho", "Espalda", ["Bíceps"], ["Lat Pulldown"]],
    ["Remo en polea", "Espalda", ["Bíceps", "Hombros"], ["Pulley Row"]],
    ["Remo con mancuerna", "Espalda", ["Bíceps", "Hombros"], [], { paso: 2 }],
    ["Remo en barra", "Espalda", ["Bíceps", "Hombros"]],
    ["Dominadas", "Espalda", ["Bíceps"], [], { corporal: true }],
    ["Pullover en polea", "Espalda", []],
    ["Face pull", "Hombros", ["Espalda"]],
  ]],
  ["Hombro", [
    ["Press de hombro en máquina", "Hombros", ["Tríceps"], ["Deltoid Press"]],
    ["Press militar", "Hombros", ["Tríceps"]],
    ["Elevaciones laterales", "Hombros", [], ["Elevación lateral"], { paso: 1 }],
    ["Pájaros con mancuernas", "Hombros", ["Espalda"], [], { paso: 1 }],
    ["Press Arnold", "Hombros", ["Tríceps"], [], { paso: 2 }],
  ]],
  ["Brazo", [
    ["Curl bíceps", "Bíceps", [], [], { paso: 1 }],
    ["Curl martillo", "Bíceps", [], ["Hammer Curl Biceps"], { paso: 1 }],
    ["Curl en polea", "Bíceps", []],
    ["Extensión tríceps", "Tríceps", []],
    ["Extensión tríceps en polea", "Tríceps", []],
    ["Fondos en banco", "Tríceps", ["Pecho", "Hombros"], [], { corporal: true }],
  ]],
  ["Core y cardio", [
    ["Abdominales", "Abdominales", [], [], { corporal: true }],
    ["Plancha", "Abdominales", [], [], { corporal: true }],
    ["Elevación de piernas", "Abdominales", [], [], { corporal: true }],
    ["Cardio", "Cardio", []],
  ]],
];
export const CATALOGO_BASE: EjercicioBase[] = BLOQUES.flatMap(([bloque, defs]) =>
  defs.map(([nombre, principal, secundarios, alias = [], x = {}]) => ({
    id: "base_" + norm(nombre).replace(/ /g, "_"),
    nombre,
    principal,
    secundarios,
    alias,
    bloque,
    paso: x.paso ?? PASO_DEFECTO,
    corporal: !!x.corporal,
  })),
);
// Grafías del historial original que no son un ejercicio del catálogo, pero sí tienen músculo conocido.
const SOLO_MUSCULO: Record<string, string> = { "press de pecho plano": "Pecho", "press de pecho inclinado": "Pecho" };

const POR_NOMBRE = new Map<string, EjercicioBase>();
CATALOGO_BASE.forEach((e) => [e.nombre, ...e.alias].forEach((n) => POR_NOMBRE.set(norm(n), e)));
const cacheClave = new Map<string, string>();
/** Identidad de un ejercicio a partir de su nombre: «Lat Pulldown» y «Jalón al pecho» dan la misma. */
export function claveEjercicio(nombre: string): string {
  let c = cacheClave.get(nombre);
  if (c === undefined) {
    const n = norm(nombre);
    // Un nombre sin letras ni números (emoji, otro alfabeto) no puede compartir clave con los demás.
    c = POR_NOMBRE.get(n)?.id ?? (n || String(nombre));
    if (cacheClave.size > 5000) cacheClave.clear();
    cacheClave.set(nombre, c);
  }
  return c;
}
export const ejercicioBase = (nombre: string): EjercicioBase | undefined => POR_NOMBRE.get(norm(nombre));
export const grupoDe = (nombre: string): string => ejercicioBase(nombre)?.principal ?? SOLO_MUSCULO[norm(nombre)] ?? "Otros";
export const grupoConocido = (nombre: string): boolean => grupoDe(nombre) !== "Otros";

/** Devuelve un ejercicio propio limpio, o null si no es válido. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function limpiarEjercicio(x: any): Ejercicio | null {
  if (!x || typeof x !== "object") return null;
  const nombre = String(x.nombre || "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!nombre) return null;
  const principal = MUSCULOS.includes(x.principal) ? (x.principal as string) : grupoDe(nombre);
  const secundarios = [...new Set((Array.isArray(x.secundarios) ? x.secundarios : []) as unknown[])].filter((m): m is string => typeof m === "string" && MUSCULOS.includes(m) && m !== principal && m !== "Otros" && m !== "Cardio").slice(0, 5);
  const paso = Number(x.paso);
  // La identidad es el nombre: así no puede haber dos fichas del mismo ejercicio.
  return { id: claveEjercicio(nombre).slice(0, 80), nombre, principal, secundarios, paso: Number.isFinite(paso) && paso >= 0.25 && paso <= 50 ? Math.round(paso * 100) / 100 : PASO_DEFECTO, corporal: !!x.corporal };
}

export type Catalogo = {
  propios: Ejercicio[];
  /** Ficha del ejercicio (la del usuario si existe, si no la base). */
  de: (nombre: string) => Ejercicio | undefined;
};
export function crearCatalogo(propios: Ejercicio[]): Catalogo {
  const mapa = new Map(propios.map((e) => [e.id, e]));
  return { propios, de: (nombre) => mapa.get(claveEjercicio(nombre).slice(0, 80)) ?? ejercicioBase(nombre) };
}
export const CATALOGO_VACIO = crearCatalogo([]);

/** Músculos que trabaja un registro y cuánto cuenta cada serie para ellos: principal 1, secundario ½. */
export const PESO_SECUNDARIO = 0.5;
export function musculosDe(cat: Catalogo, d: { maquina: string; muscle?: string }): [musculo: string, peso: number][] {
  const ficha = cat.de(d.maquina);
  const propia = ficha && cat.propios.includes(ficha);
  // Sin ficha propia manda el músculo guardado en el registro, que el usuario pudo elegir a mano.
  const principal = (propia ? ficha.principal : d.muscle) || ficha?.principal || "Otros";
  return [[principal, 1], ...(ficha?.secundarios ?? []).filter((m) => m !== principal).map((m): [string, number] => [m, PESO_SECUNDARIO])];
}
