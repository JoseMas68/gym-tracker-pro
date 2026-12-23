// Peso corporal y medidas: una entrada por día. Dan contexto a la fuerza (no es lo mismo mover 80 kg pesando 65 que 95).
import { FECHA_RE, diasEntre, estimarRM, num, sesionesEjercicio, type Registro } from "./core";
import type { Catalogo } from "./catalogo";

export const CAMPOS_MEDIDA = [
  { id: "peso", nombre: "Peso corporal", corto: "Peso", unidad: "kg", min: 20, max: 400 },
  { id: "grasa", nombre: "Grasa corporal", corto: "Grasa", unidad: "%", min: 2, max: 70 },
  { id: "cintura", nombre: "Cintura", corto: "Cintura", unidad: "cm", min: 30, max: 250 },
  { id: "cadera", nombre: "Cadera", corto: "Cadera", unidad: "cm", min: 30, max: 250 },
  { id: "pecho", nombre: "Pecho", corto: "Pecho", unidad: "cm", min: 30, max: 250 },
  { id: "brazo", nombre: "Brazo", corto: "Brazo", unidad: "cm", min: 10, max: 100 },
  { id: "muslo", nombre: "Muslo", corto: "Muslo", unidad: "cm", min: 20, max: 150 },
  { id: "gemelo", nombre: "Gemelo", corto: "Gemelo", unidad: "cm", min: 10, max: 100 },
] as const;
export type CampoMedida = (typeof CAMPOS_MEDIDA)[number]["id"];
export type Medida = { fecha: string; updatedAt?: string } & Record<CampoMedida, number | null>;

/** Devuelve una entrada limpia, o null si no trae fecha válida ni ningún dato dentro de rango. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function limpiarMedida(x: any): Medida | null {
  if (!x || typeof x !== "object") return null;
  const fecha = String(x.fecha || "").slice(0, 10);
  if (!FECHA_RE.test(fecha) || isNaN(new Date(fecha + "T00:00:00").getTime())) return null;
  const m = { fecha } as Medida;
  let hay = false;
  CAMPOS_MEDIDA.forEach((c) => {
    const n = num(x[c.id], NaN);
    const ok = Number.isFinite(n) && n >= c.min && n <= c.max;
    m[c.id] = ok ? Math.round(n * 10) / 10 : null;
    hay ||= ok;
  });
  if (!hay) return null;
  if (x.updatedAt) m.updatedAt = String(x.updatedAt).slice(0, 40);
  return m;
}
export const ordenarMedidas = (ms: Medida[]): Medida[] => [...ms].sort((a, b) => a.fecha.localeCompare(b.fecha));
/** Une dos listas por fecha; gana la modificada más recientemente. */
export function mezclarMedidas(locales: Medida[], otras: unknown[]): Medida[] {
  const m = new Map(locales.map((x) => [x.fecha, x]));
  otras.forEach((raw) => {
    const x = limpiarMedida(raw);
    if (!x) return;
    const p = m.get(x.fecha);
    if (!p || (x.updatedAt || "") > (p.updatedAt || "")) m.set(x.fecha, x);
  });
  return ordenarMedidas([...m.values()]);
}
export const serieMedida = (ms: Medida[], campo: CampoMedida): { fecha: string; valor: number }[] =>
  ordenarMedidas(ms).filter((m) => m[campo] !== null).map((m) => ({ fecha: m.fecha, valor: m[campo]! }));

/** Peso corporal en una fecha: el último anotado hasta ese día o, si no hay, el primero de los 30 días siguientes. */
export function pesoEn(ms: Medida[], fecha: string): number | null {
  const s = serieMedida(ms, "peso");
  const antes = s.filter((x) => x.fecha <= fecha).pop();
  if (antes) return antes.valor;
  return s.length && diasEntre(fecha, s[0].fecha) <= 30 ? s[0].valor : null;
}

/** 1RM estimado de un registro. En ejercicios corporales suma tu peso; sin ese dato no se puede calcular. */
export function rmReal(cat: Catalogo, ms: Medida[], d: Registro): number | null {
  const cuerpo = cat.de(d.maquina)?.corporal ? pesoEn(ms, d.fecha) : 0;
  if (cuerpo === null) return null;
  const rm = Math.max(0, ...d.sets.map((s) => estimarRM(s.peso + cuerpo, s.reps)));
  return rm || null;
}
export type FuerzaRelativa = { nombre: string; rm: number; veces: number; antes: number | null };
/** Mejor 1RM estimado de los últimos 42 días dividido entre tu peso de ese día, y el mismo dato del periodo anterior. */
export function fuerzaRelativa(cat: Catalogo, datos: Registro[], ms: Medida[], nombre: string, hoy: string): FuerzaRelativa | null {
  let actual: { rm: number; veces: number } | null = null,
    antes: number | null = null;
  sesionesEjercicio(datos, nombre).forEach((d) => {
    const dias = diasEntre(d.fecha, hoy);
    if (dias < 0 || dias > 126) return;
    const rm = rmReal(cat, ms, d),
      peso = pesoEn(ms, d.fecha);
    if (!rm || !peso) return;
    const veces = rm / peso;
    if (dias <= 42) {
      if (!actual || veces > actual.veces) actual = { rm, veces };
    } else antes = Math.max(antes ?? 0, veces);
  });
  const a = actual as { rm: number; veces: number } | null;
  return a && { nombre, rm: a.rm, veces: a.veces, antes };
}
