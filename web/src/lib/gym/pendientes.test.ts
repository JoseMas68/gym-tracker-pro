// La cola que evita perder un entreno al quedarse sin cobertura.
import { describe, expect, it } from "vitest";
import { limpiarRegistro, type Registro } from "./core";
import { AJUSTES_DEFECTO, type EstadoApp } from "./estado";
import { aplicarPendientes, confirmar, contarPendientes, diferencias, leerPendientes, partir, revertir, sinPendientes } from "./pendientes";

const reg = (id: string, peso = 60, updatedAt?: string): Registro => limpiarRegistro({ id, fecha: "2026-12-10", maquina: "Leg Press", sets: [{ peso, reps: 10 }], updatedAt })!;
const estado = (datos: Registro[]): EstadoApp => ({ datos, rutinas: [], sesion: null, ajustes: { ...AJUSTES_DEFECTO }, medidas: [], propios: [], planes: [] });
const id = (x: Registro) => x.id;

describe("cola de cambios", () => {
  it("anota altas, cambios y bajas, y nada más", () => {
    const [a, b, c] = [reg("a"), reg("b"), reg("c")];
    const d = diferencias([a, b, c], [a, { ...b, notas: "x" }, reg("d")], id);
    expect(Object.keys(d).sort()).toEqual(["b", "c", "d"]);
    expect(partir(d).bajas).toEqual(["c"]);
  });
  it("al confirmar conserva lo que cambió mientras se enviaba", () => {
    const enviado = { a: reg("a", 60), b: reg("b") };
    const quedan = confirmar({ ...enviado, a: reg("a", 70) }, enviado);
    expect(Object.keys(quedan)).toEqual(["a"]);
    expect(quedan.a?.sets[0].peso).toBe(70);
  });
  it("sobrevive a cerrar la app: se lee de nuevo y se aplica sobre el servidor", () => {
    const p = sinPendientes();
    p.datos = { nuevo: reg("nuevo"), viejo: null };
    p.sesion = { v: null };
    const leida = leerPendientes(JSON.stringify(p));
    expect(contarPendientes(leida)).toBe(3);
    const e = aplicarPendientes({ ...estado([reg("viejo"), reg("otro")]), sesion: { id: "s", nombre: "Torso" } as never }, leida);
    expect(e.datos.map(id).sort()).toEqual(["nuevo", "otro"]);
    expect(e.sesion).toBeNull();
  });
  it("si otro dispositivo guardó algo más nuevo, gana el servidor", () => {
    const p = { ...sinPendientes(), datos: { a: reg("a", 60, "2026-12-10T08:00:00Z") } };
    expect(aplicarPendientes(estado([reg("a", 80, "2026-12-10T09:00:00Z")]), p).datos[0].sets[0].peso).toBe(80);
  });
  it("una cola corrupta no rompe la app", () => {
    expect(contarPendientes(leerPendientes("{no es json"))).toBe(0);
    expect(contarPendientes(leerPendientes('{"datos":{"a":{"basura":1}},"medidas":5}'))).toBe(0);
  });
});

describe("deshacer", () => {
  it("devuelve lo borrado sin llevarse lo que se hizo después", () => {
    const [a, b, nuevo] = [reg("a"), reg("b"), reg("entreno-nuevo")];
    const antes = { ...estado([a, b]), sesion: { id: "s", nombre: "Torso" } as never };
    const tras = { ...antes, datos: [b] };
    const actual = { ...tras, datos: [b, nuevo], sesion: null, ajustes: { ...tras.ajustes, descanso: 120 } };
    const r = revertir(actual, antes, tras);
    expect(r.datos.map(id).sort()).toEqual(["a", "b", "entreno-nuevo"]);
    expect(r.sesion).toBeNull();
    expect(r.ajustes.descanso).toBe(120);
  });
  it("si no ha pasado nada más, deja todo como estaba", () => {
    const antes = { ...estado([reg("a")]), sesion: { id: "s" } as never };
    const tras = { ...antes, datos: [], sesion: null, ajustes: { ...antes.ajustes, rutinaActiva: "otra" } };
    expect(revertir(tras, antes, tras)).toEqual(antes);
  });
});
