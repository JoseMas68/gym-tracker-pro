// Rutinas, periodización y entreno en curso.
import { type Registro, estimarRM, grupoDe, hoyISO, lunesDe, num, nuevoId, ordenarDesc, pl, recordEjercicio, sesionesEjercicio, ultimaEjecucion, volumen } from "./core";
import { seriesEfectivas } from "./efectivas";

export type EjercicioRutina = { maquina: string; musculo: string; series: number; repMin: number; repMax: number; /** RIR objetivo; solo lo traen los días del plan */ rir?: number };
export type Rutina = { id: string; nombre: string; ejercicios: EjercicioRutina[] };
export type Fila = { peso: number | string; reps: number | string; rir: number | string; hecha: boolean; pr?: "peso" | "rm"; /** Valor propuesto por la app que el usuario aún no ha tocado ni confirmado */ sug?: boolean };
export type EjercicioSesion = { maquina: string; musculo: string; repMin: number; repMax: number; seriesObjetivo: number; rir?: number; filas: Fila[] };
export type Sesion = { id: string; rutinaId: string; nombre: string; fecha: string; inicio: number; tipoSemana: string; activo: number; ejercicios: EjercicioSesion[] };

export const RUTINAS_DEFECTO: Rutina[] = [
 {id:'r_push',nombre:'Push (empuje)',ejercicios:[
  {maquina:'Press banca',musculo:'Pecho',series:4,repMin:6,repMax:10},
  {maquina:'Press inclinado mancuernas',musculo:'Pecho',series:3,repMin:8,repMax:12},
  {maquina:'Press de hombro en máquina',musculo:'Hombros',series:3,repMin:8,repMax:12},
  {maquina:'Elevaciones laterales',musculo:'Hombros',series:3,repMin:12,repMax:15},
  {maquina:'Extensión tríceps en polea',musculo:'Tríceps',series:3,repMin:10,repMax:15}]},
 {id:'r_pull',nombre:'Pull (tirón)',ejercicios:[
  {maquina:'Jalón al pecho',musculo:'Espalda',series:4,repMin:8,repMax:12},
  {maquina:'Remo en polea',musculo:'Espalda',series:3,repMin:8,repMax:12},
  {maquina:'Remo con mancuerna',musculo:'Espalda',series:3,repMin:8,repMax:12},
  {maquina:'Face pull',musculo:'Hombros',series:3,repMin:12,repMax:15},
  {maquina:'Curl martillo',musculo:'Bíceps',series:3,repMin:10,repMax:12}]},
 {id:'r_pierna',nombre:'Pierna',ejercicios:[
  {maquina:'Prensa de piernas',musculo:'Cuádriceps',series:4,repMin:8,repMax:12},
  {maquina:'Curl femoral sentado',musculo:'Isquiotibiales',series:3,repMin:10,repMax:12},
  {maquina:'Extensión de cuádriceps',musculo:'Cuádriceps',series:3,repMin:10,repMax:15},
  {maquina:'Aductor',musculo:'Aductores',series:3,repMin:12,repMax:15},
  {maquina:'Gemelos en máquina',musculo:'Gemelos',series:4,repMin:12,repMax:20}]}
];
export const rutinasPorDefecto = (): Rutina[] => JSON.parse(JSON.stringify(RUTINAS_DEFECTO));

const rirObjetivo = (v: unknown): { rir?: number } => (typeof v === "number" && v >= 0 && v <= 10 ? { rir: Math.round(v) } : {});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function limpiarRutina(r: any): Rutina | null {
  if (!r || typeof r !== "object" || !Array.isArray(r.ejercicios)) return null;
  return {
    id: String(r.id || nuevoId("r")).slice(0, 60),
    nombre: String(r.nombre || "Rutina").slice(0, 60),
    ejercicios: r.ejercicios
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((e: any) => {
        if (!e || !e.maquina) return null;
        const repMin = Math.max(1, Math.round(num(e.repMin, 8)));
        return {
          maquina: String(e.maquina).slice(0, 80),
          musculo: e.musculo ? String(e.musculo).slice(0, 40) : grupoDe(e.maquina),
          series: Math.max(1, Math.min(20, Math.round(num(e.series, 3)))),
          repMin,
          repMax: Math.max(repMin, Math.round(num(e.repMax, 12))),
          ...rirObjetivo(e.rir),
        };
      })
      .filter(Boolean)
      .slice(0, 60),
  };
}
/** Reconstruye el entreno en curso campo a campo: lo que no encaja se descarta (nada llega tal cual a la BD). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function limpiarSesion(x: any): Sesion | null {
  if (!x || typeof x !== "object" || !Array.isArray(x.ejercicios) || !x.ejercicios.length) return null;
  const celda = (v: unknown): number | string => {
    if (v === "" || v === null || v === undefined) return "";
    if (typeof v === "number") return Number.isFinite(v) ? Math.max(0, Math.min(9999, v)) : "";
    const t = String(v).slice(0, 8);
    return /^[0-9]*[.,]?[0-9]*$/.test(t) ? t : "";
  };
  const ejercicios: EjercicioSesion[] = [];
  for (const e of x.ejercicios.slice(0, 60)) {
    if (!e || !e.maquina || !Array.isArray(e.filas) || !e.filas.length) return null;
    const repMin = Math.max(1, Math.min(100, Math.round(num(e.repMin, 8))));
    ejercicios.push({
      maquina: String(e.maquina).replace(/\s+/g, " ").trim().slice(0, 80),
      musculo: e.musculo ? String(e.musculo).slice(0, 40) : grupoDe(String(e.maquina)),
      repMin,
      repMax: Math.max(repMin, Math.min(100, Math.round(num(e.repMax, 12)))),
      seriesObjetivo: Math.max(1, Math.min(20, Math.round(num(e.seriesObjetivo, 3)))),
      ...rirObjetivo(e.rir),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      filas: e.filas.slice(0, 60).map((f: any) => {
        const fila: Fila = { peso: celda(f?.peso), reps: celda(f?.reps), rir: celda(f?.rir), hecha: !!f?.hecha };
        if (f?.pr === "peso" || f?.pr === "rm") fila.pr = f.pr;
        if (f?.sug && !fila.hecha) fila.sug = true;
        return fila;
      }),
    });
  }
  const fecha = String(x.fecha || "");
  const s: Sesion & { t?: number } = {
    id: String(x.id || nuevoId("ses")).slice(0, 60),
    rutinaId: String(x.rutinaId || "").slice(0, 60),
    nombre: String(x.nombre || "Entreno").slice(0, 60),
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : hoyISO(),
    inicio: Number.isFinite(Number(x.inicio)) ? Number(x.inicio) : Date.now(),
    tipoSemana: x.tipoSemana === "descarga" ? "descarga" : "carga",
    activo: Number.isInteger(x.activo) ? Math.max(-1, Math.min(ejercicios.length - 1, x.activo)) : 0,
    ejercicios,
  };
  if (Number.isFinite(Number(x.t))) s.t = Number(x.t);
  return s;
}

/** La que «toca» después de la última rutina que hiciste */
export function rutinaSugerida(datos: Registro[], rutinas: Rutina[], activa: Rutina | null): Rutina | null {
  if (!rutinas.length) return null;
  const ult = ordenarDesc(datos).find((d) => rutinas.some((r) => r.nombre === d.notas));
  if (!ult) return activa;
  const i = rutinas.findIndex((r) => r.nombre === ult.notas);
  return rutinas[(i + 1) % rutinas.length];
}

// ---------- Periodización y progresión ----------
export function semanaActual(hoy = hoyISO()): { tipo: "carga" | "descarga"; numero: number } {
  const lunes = lunesDe(hoy);
  const idx = Math.floor(new Date(lunes + "T00:00:00").getTime() / (7 * 86400000));
  return { tipo: idx % 4 === 3 ? "descarga" : "carga", numero: (idx % 4) + 1 };
}
export function estaEstancado(datos: Registro[], nombre: string): boolean {
  const ss = sesionesEjercicio(datos, nombre);
  if (ss.length < 3) return false;
  const best = (d: Registro) => Math.max(...d.sets.map((s) => estimarRM(s.peso, s.reps)));
  const u = ss.slice(-3).map(best);
  return u[2] <= u[0] * 1.005;
}
export function planSeries(datos: Registro[], ex: EjercicioRutina, opt: { descarga?: boolean; estancado?: boolean } = {}): Fila[] {
  const n = Math.max(1, ex.series || 3);
  const ult = ultimaEjecucion(datos, ex.maquina);
  let peso: number | null = null,
    reps: number | null = null;
  if (ult && ult.sets.length) {
    const sets = ult.sets.filter((s) => s.peso > 0 && s.reps > 0);
    if (sets.length) {
      const mejor = [...sets].sort((a, b) => b.peso - a.peso || b.reps - a.reps)[0];
      const topeReps = sets.every((s) => s.reps >= ex.repMax);
      const rirOk = sets.filter((s) => s.rir != null).every((s) => (s.rir as number) >= 2);
      peso = mejor.peso;
      reps = Math.min(ex.repMax, mejor.reps + 1);
      if (topeReps && rirOk && !opt.descarga) {
        peso = Math.round((peso + (peso >= 40 ? 2.5 : 1.25)) * 2) / 2;
        reps = ex.repMin;
      }
      if (opt.descarga) {
        peso = Math.round(peso * 0.9 * 2) / 2;
        reps = ex.repMin;
      }
      if (opt.estancado && !opt.descarga) {
        peso = Math.round(peso * 1.05 * 2) / 2;
        reps = Math.max(ex.repMin, reps - 2);
      }
    }
  }
  return Array.from({ length: n }, () => ({ peso: peso ?? "", reps: reps ?? "", rir: "", hecha: false, ...(peso !== null && { sug: true }) }));
}
/** `tipo` fija la semana de carga o descarga (lo usa el plan, que trae la suya); si falta, manda la periodización. */
export function crearSesion(datos: Registro[], r: Rutina, periodizar = true, tipo?: "carga" | "descarga"): Sesion {
  const sem = tipo ? { tipo } : periodizar ? semanaActual() : { tipo: "carga" as const };
  return {
    id: nuevoId("ses"),
    rutinaId: r.id,
    nombre: r.nombre,
    fecha: hoyISO(),
    inicio: Date.now(),
    tipoSemana: sem.tipo,
    activo: 0,
    ejercicios: r.ejercicios.map((e) => ({
      maquina: e.maquina,
      musculo: e.musculo || grupoDe(e.maquina),
      repMin: e.repMin,
      repMax: e.repMax,
      seriesObjetivo: e.series,
      ...rirObjetivo(e.rir),
      filas: planSeries(datos, e, { descarga: sem.tipo === "descarga", estancado: estaEstancado(datos, e.maquina) }),
    })),
  };
}

export const seriesHechas = (e: EjercicioSesion) => e.filas.filter((f) => f.hecha).length;

/** ¿Esta serie bate una marca anterior (del historial o de otra serie ya hecha hoy)? */
export function detectarRecordSerie(datos: Registro[], e: EjercicioSesion, si: number): "peso" | "rm" | null {
  const f = e.filas[si],
    peso = num(f.peso),
    reps = num(f.reps);
  const r = recordEjercicio(datos, e.maquina);
  if (!r.sesiones) return null; // la primera vez no hay marca que batir
  let mejorPeso = r.mejorPeso,
    mejorRM = r.mejorRM;
  e.filas.forEach((o, i) => {
    if (i !== si && o.hecha) {
      mejorPeso = Math.max(mejorPeso, num(o.peso));
      mejorRM = Math.max(mejorRM, estimarRM(num(o.peso), num(o.reps)));
    }
  });
  if (peso > mejorPeso + 1e-9) return "peso";
  if (estimarRM(peso, reps) > mejorRM + 1e-9) return "rm";
  return null;
}
/** Si dejaste peso o reps vacíos, se usan los de la última vez. Muta `f`. Devuelve si la fila es válida. */
export function completarFila(datos: Registro[], e: EjercicioSesion, si: number, f: Fila): boolean {
  const ult = ultimaEjecucion(datos, e.maquina);
  const ref = ult && ult.sets.length ? ult.sets[si] || ult.sets[ult.sets.length - 1] : null;
  if ((f.peso === "" || f.peso == null) && ref) f.peso = ref.peso;
  if ((f.reps === "" || f.reps == null) && ref) f.reps = ref.reps;
  return f.peso !== "" && f.peso != null && num(f.peso, -1) >= 0 && Math.round(num(f.reps, 0)) >= 1;
}
export function proximoEjercicioPendiente(s: Sesion, desde: number): number {
  const n = s.ejercicios.length;
  for (let k = 1; k <= n; k++) {
    const j = (desde + k) % n;
    if (s.ejercicios[j].filas.some((f) => !f.hecha)) return j;
  }
  return -1;
}

export function resumenRutina(r: Rutina): string {
  const total = r.ejercicios.reduce((a, e) => a + (e.series || 0), 0);
  return pl(r.ejercicios.length, "ejercicio", "ejercicios") + " · " + pl(total, "serie", "series") + " · ~" + Math.round(total * 3.2) + " min";
}

// ---------- Resumen al terminar ----------
export type ResumenSesion = { nombre: string; minutos: number; ejercicios: number; series: number; efectivas: number; volumen: number; records: string[]; anterior: { fecha: string; volumen: number; efectivas: number } | null };
export function resumirSesion(previos: Registro[], nuevos: Registro[], s: { nombre: string; minutos: number; records: string[] }): ResumenSesion {
  const suma = (a: Registro[]) => ({ volumen: a.reduce((t, d) => t + volumen(d), 0), efectivas: a.reduce((t, d) => t + seriesEfectivas(d), 0) });
  const ult = ordenarDesc(previos).find((d) => d.sesionId && d.notas === s.nombre && d.sesionId !== nuevos[0]?.sesionId);
  return {
    ...s,
    ejercicios: nuevos.length,
    series: nuevos.reduce((t, d) => t + d.sets.length, 0),
    ...suma(nuevos),
    anterior: ult ? { fecha: ult.fecha, ...suma(previos.filter((d) => d.sesionId === ult.sesionId)) } : null,
  };
}
