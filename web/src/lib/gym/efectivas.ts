// Series efectivas y progreso real.
// El volumen (peso × reps) trata igual una serie al fallo que una con 5 en reserva. Aquí se cuentan las series
// que de verdad estimulan: RIR ≤ 3, con el músculo principal a 1 y cada secundario a ½.
import { musculosDe, type Catalogo } from "./catalogo";
import { diasEntre, estimarRM, lunesDe, sesionesEjercicio, sumarDias, type Registro, type SetReg } from "./core";

export const RIR_EFECTIVO = 3;
export const OBJETIVO_SERIES = { min: 10, max: 20 };
/** Sin RIR anotado se da por efectiva: casi todo el historial antiguo no lo tiene. La pantalla dice cuántas son. */
export const esEfectiva = (s: SetReg): boolean => s.reps > 0 && (s.rir === null || s.rir <= RIR_EFECTIVO);
export const seriesEfectivas = (d: Registro): number => d.sets.filter(esEfectiva).length;

export type ResumenSeries = { porMusculo: Record<string, number>; hechas: number; efectivas: number; sinRir: number };
export function resumenSeries(cat: Catalogo, datos: Registro[], desde: string, hasta: string): ResumenSeries {
  const r: ResumenSeries = { porMusculo: {}, hechas: 0, efectivas: 0, sinRir: 0 };
  datos.forEach((d) => {
    if (d.fecha < desde || d.fecha > hasta) return;
    const n = seriesEfectivas(d);
    r.hechas += d.sets.length;
    r.efectivas += n;
    r.sinRir += d.sets.filter((s) => s.rir === null).length;
    musculosDe(cat, d).forEach(([m, peso]) => (r.porMusculo[m] = (r.porMusculo[m] || 0) + n * peso));
  });
  return r;
}

// ---------- ¿Progresas? ----------
export type Tendencia = "sube" | "igual" | "baja" | "sin-datos";
export const VENTANA = 28;
/** Cambio de fuerza: mejor 1RM estimado de los últimos 28 días frente a los 28 anteriores, en tanto por uno. */
export function cambioFuerza(datos: Registro[], nombre: string, hoy: string): number | null {
  let actual = 0,
    antes = 0;
  sesionesEjercicio(datos, nombre).forEach((d) => {
    const dias = diasEntre(d.fecha, hoy);
    if (dias < 0 || dias >= VENTANA * 2) return;
    const rm = Math.max(0, ...d.sets.map((s) => estimarRM(s.peso, s.reps)));
    if (dias < VENTANA) actual = Math.max(actual, rm);
    else antes = Math.max(antes, rm);
  });
  return actual && antes ? actual / antes - 1 : null;
}
export const tendencia = (cambio: number | null): Tendencia => (cambio === null ? "sin-datos" : cambio > 0.01 ? "sube" : cambio < -0.01 ? "baja" : "igual");

export type ProgresoMusculo = { musculo: string; series: number; cambio: number | null; tendencia: Tendencia; consejo: string };
/** Por músculo: media semanal de series efectivas (4 semanas completas) y cambio medio de fuerza de sus ejercicios principales. */
export function progresoMuscular(cat: Catalogo, datos: Registro[], hoy: string): ProgresoMusculo[] {
  const lunes = lunesDe(hoy),
    r = resumenSeries(cat, datos, sumarDias(lunes, -28), sumarDias(lunes, -1));
  const ejs = new Map<string, Set<string>>();
  datos.forEach((d) => {
    const dias = diasEntre(d.fecha, hoy);
    if (dias < 0 || dias >= VENTANA * 2) return;
    const [[m]] = musculosDe(cat, d);
    if (!ejs.has(m)) ejs.set(m, new Set());
    ejs.get(m)!.add(d.maquina);
  });
  return [...new Set([...Object.keys(r.porMusculo), ...ejs.keys()])]
    .filter((m) => m !== "Cardio" && m !== "Otros")
    .map((musculo) => {
      const series = (r.porMusculo[musculo] || 0) / 4;
      const cambios = [...(ejs.get(musculo) ?? [])].map((n) => cambioFuerza(datos, n, hoy)).filter((c): c is number => c !== null);
      const cambio = cambios.length ? cambios.reduce((a, b) => a + b, 0) / cambios.length : null;
      const t = tendencia(cambio);
      const pocas = series < OBJETIVO_SERIES.min,
        muchas = series > OBJETIVO_SERIES.max;
      const consejo =
        t === "sin-datos"
          ? "Faltan sesiones para comparar"
          : t === "sube"
            ? "Vas bien: mantén lo que haces"
            : pocas
              ? "Prueba a sumar series efectivas"
              : muchas
                ? "Quizá es demasiado: baja series y descansa más"
                : "Series suficientes: acércate más al fallo o cambia el rango de repeticiones";
      return { musculo, series, cambio, tendencia: t, consejo };
    })
    .sort((a, b) => b.series - a.series);
}
