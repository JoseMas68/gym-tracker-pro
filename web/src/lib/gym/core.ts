// Núcleo del dominio: tipos, fechas, grupos musculares y validación de registros.
// Portado de la app original (index.html); todas las funciones son puras.

export type SetReg = { peso: number; reps: number; rir: number | null };
export type Registro = {
  id: string;
  fecha: string;
  maquina: string;
  muscle: string;
  repMin: number;
  repMax: number;
  notas: string;
  sets: SetReg[];
  sesionId?: string;
  updatedAt?: string;
};

// ---------- Fechas (siempre en hora local, formato AAAA-MM-DD) ----------
export function isoLocal(d: Date): string {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
export const hoyISO = () => isoLocal(new Date());
export function sumarDias(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return isoLocal(d);
}
export function diasEntre(a: string, b: string): number {
  return Math.round((new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / 86400000);
}
export function lunesDe(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoLocal(d);
}
export function fmtFecha(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  return isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString("es-ES", { day: "numeric", month: "short" }).replace(".", "");
}
export function hace(iso: string): string {
  const n = diasEntre(iso, hoyISO());
  return n <= 0 ? "hoy" : n === 1 ? "ayer" : "hace " + n + " días";
}
export function fmt(n: number | string | null | undefined): string {
  return Number(n || 0).toLocaleString("es-ES", { maximumFractionDigits: 1 });
}
export const num = (x: unknown, def = 0): number => {
  if (x === null || x === undefined || x === "") return def;
  const n = Number(String(x).replace(",", "."));
  return Number.isFinite(n) ? n : def;
};
export function nuevoId(pre: string): string {
  return pre + "_" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
}
export function hashStr(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

// ---------- Nombres y grupos musculares ----------
export const norm = (s: unknown): string =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const MUSCULOS = ["Pecho", "Espalda", "Hombros", "Bíceps", "Tríceps", "Cuádriceps", "Isquiotibiales", "Glúteos", "Aductores", "Abdominales", "Gemelos", "Cardio", "Otros"];

export const GRUPOS: Record<string, string> = {
 'Leg Press':'Cuádriceps','Press Horizontal':'Pecho','Seated Leg Curling':'Isquiotibiales','Leg Extension':'Cuádriceps',
 'Aductor':'Aductores','Peck Black':'Pecho','Peck Deck':'Pecho','Lat Pulldown':'Espalda','Pulley Row':'Espalda',
 'Deltoid Press':'Hombros','Hammer Curl Biceps':'Bíceps','Romanian Deadlift':'Isquiotibiales','Sentadilla':'Cuádriceps',
 'Press banca':'Pecho','Press militar':'Hombros','Curl bíceps':'Bíceps','Extensión tríceps':'Tríceps','Abdominales':'Abdominales',
 'Gemelos':'Gemelos','Cardio':'Cardio','Lying Leg Curl':'Isquiotibiales','Abductor':'Glúteos','Hip Thrust máquina':'Glúteos',
 'Gemelos en máquina':'Gemelos','Hack Squat':'Cuádriceps','Smith en cuclillas':'Cuádriceps','Sentadilla búlgara':'Cuádriceps',
 'Peso muerto rumano':'Isquiotibiales','Peso muerto convencional':'Espalda','Zancadas con mancuernas':'Glúteos','Step up':'Glúteos',
 'Gemelos de pie':'Gemelos','Press inclinado mancuernas':'Pecho','Aperturas con mancuernas':'Pecho','Cruce de poleas':'Pecho',
 'Fondos en paralelas':'Pecho','Jalón al pecho':'Espalda','Remo con mancuerna':'Espalda','Remo en barra':'Espalda','Dominadas':'Espalda',
 'Pullover en polea':'Espalda','Face pull':'Hombros','Elevaciones laterales':'Hombros','Pájaros con mancuernas':'Hombros',
 'Press Arnold':'Hombros','Curl martillo':'Bíceps','Curl en polea':'Bíceps','Extensión tríceps en polea':'Tríceps',
 'Fondos en banco':'Tríceps','Plancha':'Abdominales','Elevación de piernas':'Abdominales',
 // variantes con otra grafía que ya aparecían en el historial
 'Elevación lateral':'Hombros','Peck back':'Pecho','Press de pechó plano':'Pecho','Press de pechó inclinado':'Pecho','Press de pecho plano':'Pecho','Press de pecho inclinado':'Pecho'
};
const GRUPOS_N: Record<string, string> = {};
Object.keys(GRUPOS).forEach((k) => {
  GRUPOS_N[norm(k)] = GRUPOS[k];
});
export function grupoDe(nombre: string): string {
  return GRUPOS_N[norm(nombre)] || "Otros";
}
export const grupoConocido = (nombre: string): boolean => !!GRUPOS_N[norm(nombre)];

// Catálogo base del selector de ejercicios, por bloques
export const CATALOGO: { titulo: string; items: string[] }[] = [
  { titulo: "Pierna · máquina", items: ["Leg Press", "Leg Extension", "Seated Leg Curling", "Lying Leg Curl", "Aductor", "Abductor", "Hip Thrust máquina", "Gemelos en máquina", "Hack Squat", "Smith en cuclillas"] },
  { titulo: "Pierna · libre", items: ["Sentadilla", "Sentadilla búlgara", "Peso muerto rumano", "Peso muerto convencional", "Zancadas con mancuernas", "Step up", "Gemelos de pie"] },
  { titulo: "Pecho", items: ["Press Horizontal", "Press banca", "Press inclinado mancuernas", "Peck Deck", "Peck Black", "Aperturas con mancuernas", "Cruce de poleas", "Fondos en paralelas"] },
  { titulo: "Espalda", items: ["Lat Pulldown", "Jalón al pecho", "Pulley Row", "Remo con mancuerna", "Remo en barra", "Dominadas", "Pullover en polea", "Face pull"] },
  { titulo: "Hombro", items: ["Deltoid Press", "Press militar", "Elevaciones laterales", "Pájaros con mancuernas", "Press Arnold"] },
  { titulo: "Brazo", items: ["Hammer Curl Biceps", "Curl bíceps", "Curl martillo", "Curl en polea", "Extensión tríceps", "Extensión tríceps en polea", "Fondos en banco"] },
  { titulo: "Core y cardio", items: ["Abdominales", "Plancha", "Elevación de piernas", "Cardio"] },
];
const BASE = new Set(CATALOGO.flatMap((g) => g.items));
/** Grupos del selector: catálogo base + «Tus ejercicios» (los del historial que no están en él). */
export function gruposCatalogo(datos: Registro[]): { titulo: string; items: string[] }[] {
  const propios = ejercicios(datos).filter((n) => !BASE.has(n));
  return propios.length ? [...CATALOGO, { titulo: "Tus ejercicios", items: propios }] : CATALOGO;
}
export const nombresCatalogo = (datos: Registro[]): string[] => gruposCatalogo(datos).flatMap((g) => g.items);

// ---------- Validación y migración de registros ----------
export const FECHA_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Devuelve un registro limpio o null si no es válido. Nada entra en la app (ni en la BD) sin pasar por aquí. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function limpiarRegistro(d: any): Registro | null {
  if (!d || typeof d !== "object") return null;
  const fecha = String(d.fecha || "").slice(0, 10);
  const maquina = String(d.maquina || "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!FECHA_RE.test(fecha) || isNaN(new Date(fecha + "T00:00:00").getTime()) || !maquina) return null;
  const esAntiguo = !Array.isArray(d.sets);
  let sets: SetReg[];
  if (!esAntiguo) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sets = d.sets.slice(0, 60).map((s: any) => ({
      peso: Math.max(0, num(s && s.peso)),
      reps: Math.max(0, Math.round(num(s && s.reps))),
      rir: s && s.rir !== null && s.rir !== undefined && s.rir !== "" ? Math.max(0, Math.min(10, Math.round(num(s.rir)))) : null,
    }));
  } else {
    const n = Math.max(1, Math.min(30, Math.round(num(d.series, 1))));
    sets = Array.from({ length: n }, () => ({ peso: Math.max(0, num(d.peso)), reps: Math.max(0, Math.round(num(d.repeticiones))), rir: null }));
  }
  if (!sets.length) return null;
  const repMin = Math.max(1, Math.round(num(d.repMin, 8)));
  const repMax = Math.max(repMin, Math.round(num(d.repMax, 12)));
  const r: Registro = {
    id:
      d.id !== undefined && d.id !== null && String(d.id) !== ""
        ? String(d.id).slice(0, 80)
        : "h_" + hashStr(fecha + "|" + maquina + "|" + JSON.stringify(sets.map((s) => [s.peso, s.reps]))),
    fecha,
    maquina,
    muscle: typeof d.muscle === "string" && d.muscle.trim() ? d.muscle.trim().slice(0, 40) : grupoDe(maquina),
    repMin,
    repMax,
    notas: typeof d.notas === "string" ? d.notas.slice(0, 200) : esAntiguo ? "Registro importado del programa original" : "",
    sets,
  };
  if (d.sesionId) r.sesionId = String(d.sesionId).slice(0, 60);
  if (d.updatedAt) r.updatedAt = String(d.updatedAt).slice(0, 40);
  return r;
}

export function migrarDatos(arr: unknown): Registro[] {
  const vistos = new Set<string>();
  const out: Registro[] = [];
  (Array.isArray(arr) ? arr : []).forEach((d) => {
    const r = limpiarRegistro(d);
    if (!r) return;
    if (vistos.has(r.id)) r.id = nuevoId("e");
    vistos.add(r.id);
    out.push(r);
  });
  return out;
}

// ---------- Consultas sobre el historial ----------
export const volumen = (d: Registro): number => d.sets.reduce((s, x) => s + x.peso * x.reps, 0);
export const ordenarDesc = (arr: Registro[]): Registro[] => [...arr].sort((a, b) => b.fecha.localeCompare(a.fecha));
export const fechasUnicas = (datos: Registro[]): string[] => [...new Set(datos.map((d) => d.fecha))].sort();
export function ejercicios(datos: Registro[]): string[] {
  return [...new Set(datos.map((d) => d.maquina))].sort((a, b) => a.localeCompare(b, "es"));
}
export const sesionesEjercicio = (datos: Registro[], n: string): Registro[] =>
  datos.filter((d) => d.maquina === n).sort((a, b) => a.fecha.localeCompare(b.fecha) || String(a.updatedAt || "").localeCompare(String(b.updatedAt || "")));
export const estimarRM = (peso: number, reps: number): number => (!peso || !reps ? 0 : peso * (1 + reps / 30));
export const ultimaEjecucion = (datos: Registro[], n: string): Registro | null => {
  const s = sesionesEjercicio(datos, n);
  return s.length ? s[s.length - 1] : null;
};
export const musculoDe = (d: Registro): string => d.muscle || grupoDe(d.maquina);

export type Record_ = { nombre: string; mejorPeso: number; mejorRM: number; fechaPeso: string | null; fechaRM: string | null; sesiones: number };
/** Mejores marcas de un ejercicio, con la fecha en que se lograron */
export function recordEjercicio(datos: Registro[], nombre: string, hastaFechaExcl?: string): Record_ {
  let mejorPeso = 0,
    mejorRM = 0,
    fechaPeso: string | null = null,
    fechaRM: string | null = null,
    sesiones = 0;
  sesionesEjercicio(datos, nombre).forEach((d) => {
    if (hastaFechaExcl && d.fecha >= hastaFechaExcl) return;
    sesiones++;
    d.sets.forEach((s) => {
      if (s.peso > mejorPeso + 1e-9) {
        mejorPeso = s.peso;
        fechaPeso = d.fecha;
      }
      const rm = estimarRM(s.peso, s.reps);
      if (rm > mejorRM + 1e-9) {
        mejorRM = rm;
        fechaRM = d.fecha;
      }
    });
  });
  return { nombre, mejorPeso, mejorRM, fechaPeso, fechaRM, sesiones };
}
export const obtenerPR = (datos: Registro[]): Record_[] => ejercicios(datos).map((n) => recordEjercicio(datos, n));
export function prsRecientes(datos: Registro[]): Record_[] {
  const hoy = hoyISO();
  return obtenerPR(datos)
    .filter((p) => p.sesiones >= 2 && p.fechaRM && diasEntre(p.fechaRM, hoy) <= 30)
    .sort((a, b) => b.fechaRM!.localeCompare(a.fechaRM!));
}
/** ¿Esta sesión supera las marcas anteriores del ejercicio? */
export function hayRecord(datos: Registro[], nombre: string, sets: SetReg[], fecha: string): "peso" | "rm" | null {
  const r = recordEjercicio(datos, nombre, fecha);
  if (!r.sesiones) return null;
  const pesoMax = Math.max(...sets.map((s) => s.peso)),
    rmMax = Math.max(...sets.map((s) => estimarRM(s.peso, s.reps)));
  if (pesoMax > r.mejorPeso + 1e-9) return "peso";
  if (rmMax > r.mejorRM + 1e-9) return "rm";
  return null;
}
export function resumenSets(sets: SetReg[]): string {
  if (!sets || !sets.length) return "";
  const iguales = sets.every((s) => s.peso === sets[0].peso && s.reps === sets[0].reps);
  if (iguales) return sets.length + (sets.length === 1 ? " serie de " : " series de ") + fmt(sets[0].peso) + " kg × " + sets[0].reps;
  return sets.map((s) => fmt(s.peso) + " × " + s.reps).join(" · ") + " (kg × reps)";
}

// ---------- Fusión de copias ----------
export const firmaRegistro = (d: Registro): string => d.fecha + "|" + d.maquina + "|" + d.sets.map((s) => s.peso + "x" + s.reps).join(",");
/** Une dos listas por id (gana la modificada más recientemente). Con `porFirma`, además descarta
 *  los registros entrantes que ya existen con otro id (mismo entreno traído de otra copia). */
export function mezclarRegistros(locales: Registro[], remotos: unknown[], opt: { porFirma?: boolean } = {}): Registro[] {
  const t = (x: Registro) => Date.parse(x.updatedAt || x.fecha || "") || 0;
  const map = new Map<string, Registro>();
  (Array.isArray(locales) ? locales : []).forEach((it) => {
    if (it && it.id !== undefined) map.set(String(it.id), it);
  });
  const firmas = opt.porFirma ? new Set([...map.values()].map(firmaRegistro)) : null;
  (Array.isArray(remotos) ? remotos : []).forEach((raw) => {
    const it = limpiarRegistro(raw);
    if (!it) return;
    const k = String(it.id),
      prev = map.get(k);
    if (!prev) {
      if (firmas && firmas.has(firmaRegistro(it))) return;
      map.set(k, it);
    } else if (t(it) >= t(prev)) map.set(k, it);
  });
  return [...map.values()].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
}
