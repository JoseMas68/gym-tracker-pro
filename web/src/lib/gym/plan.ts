// Plan de entrenos con fecha. Funciones puras: las usan la app y el servidor MCP.
// Hay un calendario (el plan «activo») y propuestas («borrador»). Activar una propuesta la vuelca en el
// calendario: sustituye solo los días de su intervalo, de hoy en adelante, y respeta el resto.
import { UMBRAL_RECUPERADO, SESION_NORMAL, FATIGA_DIAS } from "./analisis";
import { MUSCULOS, musculosDe, type Catalogo } from "./catalogo";
import { FECHA_RE, diasEntre, fmt, fmtFecha, isoLocal, lunesDe, nuevoId, sumarDias, type Registro } from "./core";
import { OBJETIVO_SERIES, RIR_EFECTIVO, resumenSeries } from "./efectivas";
import { limpiarRutina, type EjercicioRutina, type Rutina } from "./rutinas";
import type { SesionHecha } from "./sesiones";

export type DiaPlan = { fecha: string; nombre: string; nota: string; descarga: boolean; ejercicios: EjercicioRutina[] };
export type Plan = { id: string; estado: "activo" | "borrador"; tipo: "mes" | "rutina"; nombre: string; nota: string; desde: string; hasta: string; dias: DiaPlan[] };

export const MAX_DIAS_PROPUESTA = 62;
export const MAX_BORRADORES = 5;
/** Días pasados que se conservan en el calendario */
const DIAS_HISTORIA = 370;

export const fechaValida = (f: unknown): f is string => typeof f === "string" && FECHA_RE.test(f) && isoLocal(new Date(f + "T00:00:00")) === f;
const texto = (x: unknown, max: number) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function limpiarDia(x: any, conFecha = true): DiaPlan | null {
  if (!x || typeof x !== "object" || (conFecha && !fechaValida(x.fecha))) return null;
  const r = limpiarRutina({ id: "x", nombre: texto(x.nombre, 60) || "Entreno", ejercicios: Array.isArray(x.ejercicios) ? x.ejercicios.slice(0, 20) : [] });
  if (!r?.ejercicios.length) return null;
  const ejercicios = r.ejercicios.map((e) => {
    const repMin = Math.min(100, e.repMin);
    return { ...e, maquina: texto(e.maquina, 80), repMin, repMax: Math.max(repMin, Math.min(100, e.repMax)) };
  });
  return { fecha: conFecha ? x.fecha : "", nombre: r.nombre, nota: texto(x.nota, 300), descarga: !!x.descarga, ejercicios };
}
/** Un entreno por día como mucho, en orden. */
export function limpiarDias(xs: unknown): DiaPlan[] {
  const m = new Map<string, DiaPlan>();
  (Array.isArray(xs) ? xs : []).slice(0, 800).forEach((x) => {
    const d = limpiarDia(x);
    if (d) m.set(d.fecha, d);
  });
  return [...m.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function limpiarPlan(x: any): Plan | null {
  if (!x || typeof x !== "object") return null;
  const tipo = x.tipo === "rutina" ? "rutina" : "mes";
  const dias = tipo === "rutina" ? [limpiarDia(x.dias?.[0], false)].filter((d): d is DiaPlan => !!d) : limpiarDias(x.dias);
  if (!dias.length) return null;
  const primero = dias[0].fecha,
    ultimo = dias[dias.length - 1].fecha;
  return {
    id: String(x.id || nuevoId("plan")).slice(0, 60),
    estado: x.estado === "activo" ? "activo" : "borrador",
    tipo,
    nombre: texto(x.nombre, 80) || "Plan",
    nota: texto(x.nota, 1500),
    desde: fechaValida(x.desde) && x.desde <= primero ? x.desde : primero,
    hasta: fechaValida(x.hasta) && x.hasta >= ultimo ? x.hasta : ultimo,
    dias,
  };
}

/** Vuelca una propuesta en el calendario. Lo pasado no se toca nunca. */
export function activar(calendario: Plan | null, propuesta: Plan, hoy: string): Plan | null {
  const desde = propuesta.desde > hoy ? propuesta.desde : hoy;
  const nuevos = propuesta.dias.filter((d) => d.fecha >= desde);
  if (propuesta.tipo !== "mes" || !nuevos.length) return null;
  const limite = sumarDias(hoy, -DIAS_HISTORIA);
  const quedan = (calendario?.dias ?? []).filter((d) => d.fecha >= limite && (d.fecha < desde || d.fecha > propuesta.hasta));
  const dias = [...quedan, ...nuevos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  return { id: "calendario", estado: "activo", tipo: "mes", nombre: propuesta.nombre, nota: propuesta.nota, desde: dias[0].fecha, hasta: dias[dias.length - 1].fecha, dias };
}
/** Días del calendario que se perderían al activar la propuesta. */
export const diasSustituidos = (calendario: Plan | null, propuesta: Plan, hoy: string): number =>
  (calendario?.dias ?? []).filter((d) => d.fecha >= hoy && d.fecha >= propuesta.desde && d.fecha <= propuesta.hasta).length;

/** Cambia un entreno de día (si el destino está ocupado, los intercambia) o lo quita con `a = null`. */
export function moverDia(p: Plan, de: string, a: string | null): Plan | null {
  const dias = p.dias
    .filter((d) => a !== null || d.fecha !== de)
    .map((d) => (a === null ? d : d.fecha === de ? { ...d, fecha: a } : d.fecha === a ? { ...d, fecha: de } : d))
    .sort((x, y) => x.fecha.localeCompare(y.fecha));
  return dias.length ? { ...p, dias, desde: dias[0].fecha, hasta: dias[dias.length - 1].fecha } : null;
}

export type EstadoDia = "hecho" | "hoy" | "pendiente" | "saltado";
/** Qué ha pasado con cada día. Cuenta lo entrenado ese día o, si se hizo otro día de la misma semana, el entreno con ese nombre. */
export function cumplimiento(p: Plan, sesiones: SesionHecha[], hoy: string): Record<string, EstadoDia> {
  const usadas = new Set<string>(),
    r: Record<string, EstadoDia> = {};
  const casar = (d: DiaPlan, vale: (s: SesionHecha) => boolean) => {
    if (r[d.fecha]) return;
    const s = sesiones.find((x) => !usadas.has(x.id) && vale(x));
    if (!s) return;
    usadas.add(s.id);
    r[d.fecha] = "hecho";
  };
  p.dias.forEach((d) => casar(d, (s) => s.fecha === d.fecha && s.nombre === d.nombre));
  p.dias.forEach((d) => casar(d, (s) => s.nombre === d.nombre && s.fecha <= hoy && lunesDe(s.fecha) === lunesDe(d.fecha)));
  p.dias.forEach((d) => casar(d, (s) => s.fecha === d.fecha));
  p.dias.forEach((d) => (r[d.fecha] ??= d.fecha === hoy ? "hoy" : d.fecha > hoy ? "pendiente" : "saltado"));
  return r;
}

export const rutinaDeDia = (d: DiaPlan): Rutina => ({ id: "plan_" + d.fecha, nombre: d.nombre, ejercicios: d.ejercicios });

/** Series efectivas por músculo que suman unos días del plan. */
export function seriesPlan(cat: Catalogo, dias: DiaPlan[]): Record<string, number> {
  const r: Record<string, number> = {};
  dias.forEach((d) =>
    d.ejercicios.forEach((e) => {
      if (e.rir !== undefined && e.rir > RIR_EFECTIVO) return;
      musculosDe(cat, { maquina: e.maquina, muscle: e.musculo }).forEach(([m, peso]) => (r[m] = (r[m] || 0) + e.series * peso));
    }),
  );
  return r;
}

const GRANDES = ["Pecho", "Espalda", "Hombros", "Cuádriceps", "Isquiotibiales", "Glúteos"];
/** Avisos para quien revisa la propuesta. No la bloquean: puede haber buenos motivos para saltárselos. */
export function revisarPlan(cat: Catalogo, datos: Registro[], p: Plan, hoy: string): string[] {
  const avisos: string[] = [];
  const nuevos = new Set<string>();
  p.dias.forEach((d) => d.ejercicios.forEach((e) => {
    if (!cat.de(e.maquina) && !datos.some((x) => x.maquina === e.maquina)) nuevos.add(e.maquina);
  }));
  if (nuevos.size) avisos.push("Ejercicios que no están en el catálogo ni en tu historial: " + [...nuevos].slice(0, 8).join(", ") + ".");
  if (p.tipo === "rutina") return avisos;

  // Series por semana: solo semanas enteras dentro del plan y sin contar las de descarga.
  const semanas = new Map<string, DiaPlan[]>();
  p.dias.forEach((d) => semanas.set(lunesDe(d.fecha), [...(semanas.get(lunesDe(d.fecha)) ?? []), d]));
  const enteras = [...semanas].filter(([l, ds]) => l >= p.desde && sumarDias(l, 6) <= p.hasta && !ds.every((d) => d.descarga)).map(([, ds]) => seriesPlan(cat, ds));
  if (enteras.length) {
    const media = (m: string) => enteras.reduce((a, s) => a + (s[m] || 0), 0) / enteras.length;
    const lista = (ms: string[]) => ms.map((m) => m + " (" + fmt(media(m)) + ")").join(", ");
    const pocas = GRANDES.filter((m) => media(m) < OBJETIVO_SERIES.min),
      muchas = MUSCULOS.filter((m) => m !== "Cardio" && m !== "Otros" && media(m) > OBJETIVO_SERIES.max);
    if (pocas.length) avisos.push("Por debajo de " + OBJETIVO_SERIES.min + " series efectivas por semana: " + lista(pocas) + ".");
    if (muchas.length) avisos.push("Por encima de " + OBJETIVO_SERIES.max + " series efectivas por semana: " + lista(muchas) + ".");
    const lunes = lunesDe(hoy),
      antes = resumenSeries(cat, datos, sumarDias(lunes, -28), sumarDias(lunes, -1)).porMusculo;
    const saltos = GRANDES.filter((m) => (antes[m] || 0) / 4 >= 4 && media(m) > ((antes[m] || 0) / 4) * 1.5);
    if (saltos.length) avisos.push("Sube más de un 50 % sobre tus últimas 4 semanas: " + saltos.map((m) => m + " (de " + fmt(antes[m] / 4) + " a " + fmt(media(m)) + ")").join(", ") + ".");
  }

  // Recuperación: mismo músculo con carga suficiente en días demasiado juntos (mismo modelo que el mapa de fatiga).
  const pronto: string[] = [];
  p.dias.forEach((d, i) => {
    const sig = p.dias[i + 1];
    if (!sig) return;
    const a = seriesPlan(cat, [d]),
      b = seriesPlan(cat, [sig]);
    const ms = Object.keys(a).filter((m) => {
      if (!FATIGA_DIAS[m] || (b[m] || 0) < 3) return false;
      return a[m] * Math.exp((-diasEntre(d.fecha, sig.fecha) * Math.log(SESION_NORMAL / UMBRAL_RECUPERADO)) / FATIGA_DIAS[m]) > UMBRAL_RECUPERADO * 1.2;
    });
    if (ms.length) pronto.push(fmtFecha(d.fecha) + " y " + fmtFecha(sig.fecha) + " (" + ms.join(", ") + ")");
  });
  if (pronto.length) avisos.push("Repite músculo sin tiempo de recuperarse: " + pronto.slice(0, 4).join("; ") + (pronto.length > 4 ? " y " + (pronto.length - 4) + " veces más" : "") + ".");
  return avisos;
}
