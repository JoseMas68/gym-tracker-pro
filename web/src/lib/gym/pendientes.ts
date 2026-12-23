// Cola de cambios sin confirmar por el servidor. Vive en memoria y en localStorage: si falla la red o se cierra
// la app, los cambios siguen ahí y se reenvían. Cada cambio se retira solo cuando el servidor confirma ESE valor.
import { limpiarEjercicio, type Ejercicio } from "./catalogo";
import { limpiarRegistro, type Registro } from "./core";
import type { Ajustes, EstadoApp } from "./estado";
import { limpiarMedida, ordenarMedidas, type Medida } from "./medidas";
import { limpiarRutina, limpiarSesion, type Rutina, type Sesion } from "./rutinas";

/** id → valor nuevo, o null si se ha borrado */
type Cambios<T> = Record<string, T | null>;
export type SesionLocal = Sesion & { t?: number };
export type Pendientes = {
  datos: Cambios<Registro>;
  medidas: Cambios<Medida>;
  propios: Cambios<Ejercicio>;
  rutinas?: Rutina[];
  ajustes?: Partial<Ajustes>;
  sesion?: { v: SesionLocal | null };
};
export const sinPendientes = (): Pendientes => ({ datos: {}, medidas: {}, propios: {} });
export const contarPendientes = (p: Pendientes): number =>
  Object.keys(p.datos).length + Object.keys(p.medidas).length + Object.keys(p.propios).length + (p.rutinas ? 1 : 0) + (p.ajustes ? 1 : 0) + (p.sesion ? 1 : 0);

/** Diferencias entre dos listas: lo nuevo o cambiado con su valor, lo que falta con null. */
export function diferencias<T>(antes: T[], ahora: T[], id: (x: T) => string): Cambios<T> {
  const out: Cambios<T> = {};
  const m = new Map(antes.map((x) => [id(x), x]));
  ahora.forEach((x) => {
    const k = id(x),
      a = m.get(k);
    m.delete(k);
    if (a !== x && (!a || JSON.stringify(a) !== JSON.stringify(x))) out[k] = x;
  });
  m.forEach((_, k) => (out[k] = null));
  return out;
}
/** Quita de `actual` lo que se acaba de confirmar, salvo lo que haya vuelto a cambiar mientras se enviaba. */
export function confirmar<T>(actual: Cambios<T>, enviado: Cambios<T>): Cambios<T> {
  return Object.fromEntries(Object.entries(actual).filter(([k, v]) => !(k in enviado) || enviado[k] !== v));
}
export const partir = <T,>(c: Cambios<T>): { altas: T[]; bajas: string[] } => ({
  altas: Object.values(c).filter((v): v is T => v !== null),
  bajas: Object.keys(c).filter((k) => c[k] === null),
});

/** Lee la cola guardada. Todo se limpia otra vez: localStorage no es de fiar. */
export function leerPendientes(raw: string | null): Pendientes {
  const p = sinPendientes();
  if (!raw) return p;
  try {
    const x = JSON.parse(raw);
    const leer = <T,>(o: unknown, limpiar: (v: unknown) => T | null): Cambios<T> => {
      const out: Cambios<T> = {};
      Object.entries((o && typeof o === "object" ? o : {}) as Record<string, unknown>).forEach(([k, v]) => {
        const l = v === null ? null : limpiar(v);
        if (v === null || l) out[k] = l;
      });
      return out;
    };
    p.datos = leer(x.datos, limpiarRegistro);
    p.medidas = leer(x.medidas, limpiarMedida);
    p.propios = leer(x.propios, limpiarEjercicio);
    if (Array.isArray(x.rutinas)) p.rutinas = x.rutinas.map(limpiarRutina).filter(Boolean) as Rutina[];
    if (x.ajustes && typeof x.ajustes === "object") p.ajustes = x.ajustes;
    if (x.sesion && typeof x.sesion === "object") p.sesion = { v: limpiarSesion(x.sesion.v) };
  } catch {}
  return p;
}

function aplicarCambios<T>(lista: T[], c: Cambios<T>, id: (x: T) => string): T[] {
  const cuando = (x?: T) => (x as { updatedAt?: string } | undefined)?.updatedAt;
  const m = new Map(lista.map((x) => [id(x), x]));
  Object.entries(c).forEach(([k, v]) => {
    if (v === null) m.delete(k);
    // Si otro dispositivo guardó después una versión más nueva, gana la del servidor.
    else if ((cuando(v) || "~") >= (cuando(m.get(k)) || "")) m.set(k, v);
  });
  return [...m.values()];
}
/** Pone la cola encima de lo que ha devuelto el servidor al abrir la app. */
export function aplicarPendientes(e: EstadoApp, p: Pendientes): EstadoApp {
  const srv = e.sesion as SesionLocal | null;
  const usarSesion = p.sesion && (!p.sesion.v || !srv || (p.sesion.v.t || 0) >= (srv.t || 0));
  return {
    planes: e.planes,
    datos: aplicarCambios(e.datos, p.datos, (x) => x.id),
    medidas: ordenarMedidas(aplicarCambios(e.medidas, p.medidas, (x) => x.fecha)),
    propios: aplicarCambios(e.propios, p.propios, (x) => x.id),
    rutinas: p.rutinas?.length ? p.rutinas : e.rutinas,
    ajustes: { ...e.ajustes, ...p.ajustes },
    sesion: usarSesion ? p.sesion!.v : e.sesion,
  };
}

/** Deshace solo lo que cambió entre `antes` y `tras`; lo que se haya hecho después en `actual` se conserva. */
export function revertir(actual: EstadoApp, antes: EstadoApp, tras: EstadoApp): EstadoApp {
  const lista = <T,>(ahora: T[], a: T[], t: T[], id: (x: T) => string): T[] => {
    if (a === t) return ahora;
    if (ahora === t) return a;
    const m = new Map(ahora.map((x) => [id(x), x]));
    Object.entries(diferencias(t, a, id)).forEach(([k, v]) => (v === null ? m.delete(k) : m.set(k, v)));
    return [...m.values()];
  };
  const ajustes = { ...actual.ajustes };
  (Object.keys(antes.ajustes) as (keyof Ajustes)[]).forEach((k) => {
    if (antes.ajustes[k] !== tras.ajustes[k]) Object.assign(ajustes, { [k]: antes.ajustes[k] });
  });
  return {
    planes: actual.planes, // el plan no pasa por la cola: se guarda en el servidor al momento
    datos: lista(actual.datos, antes.datos, tras.datos, (x) => x.id),
    medidas: ordenarMedidas(lista(actual.medidas, antes.medidas, tras.medidas, (x) => x.fecha)),
    propios: lista(actual.propios, antes.propios, tras.propios, (x) => x.id),
    rutinas: lista(actual.rutinas, antes.rutinas, tras.rutinas, (x) => x.id),
    ajustes,
    // El entreno en curso solo vuelve atrás si no se ha tocado desde entonces.
    sesion: actual.sesion === tras.sesion ? antes.sesion : actual.sesion,
  };
}
