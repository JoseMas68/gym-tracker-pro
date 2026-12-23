// Tests de integración de la capa de datos contra Postgres (pnpm db:up).
// Lo importante: que un usuario no pueda leer ni modificar los datos de otro.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { limpiarSesion } from "./rutinas";
import * as repo from "./repo";

const A = "test_user_a_" + Date.now();
const B = "test_user_b_" + Date.now();
const reg = (id: string, maquina: string) => ({ id, fecha: "2026-11-10", maquina, sets: [{ peso: 60, reps: 10 }] });

let hayBD = true;
beforeAll(async () => {
  try {
    await prisma.user.createMany({ data: [A, B].map((id) => ({ id, name: id, email: id + "@test.invalid" })) });
  } catch {
    hayBD = false;
  }
});
afterAll(async () => {
  if (hayBD) await prisma.user.deleteMany({ where: { id: { in: [A, B] } } });
  await prisma.$disconnect();
});

describe("primera entrada", () => {
  it("dos cargas a la vez tras registrarse no chocan al crear las rutinas iniciales", async (ctx) => {
    if (!hayBD) return ctx.skip();
    const cargas = await Promise.all(Array.from({ length: 6 }, () => repo.cargarEstado(A)));
    const guardadas = await prisma.routine.count({ where: { userId: A } });
    expect(guardadas).toBeGreaterThan(0);
    cargas.forEach((e) => expect(e.rutinas).toHaveLength(guardadas));
  });
});

describe("aislamiento entre usuarios", () => {
  it("cada usuario solo ve su historial, aunque los ids coincidan", async (ctx) => {
    if (!hayBD) return ctx.skip();
    await repo.guardarCambiosHistorial(A, [reg("mismo-id", "Leg Press")], []);
    await repo.guardarCambiosHistorial(B, [reg("mismo-id", "Press banca")], []);
    const a = await repo.cargarEstado(A),
      b = await repo.cargarEstado(B);
    expect(a.datos.map((d) => d.maquina)).toEqual(["Leg Press"]);
    expect(b.datos.map((d) => d.maquina)).toEqual(["Press banca"]);
  });
  it("borrar o sobrescribir con el id de otro no le afecta", async (ctx) => {
    if (!hayBD) return ctx.skip();
    await repo.guardarCambiosHistorial(B, [], ["mismo-id"]);
    await repo.guardarCambiosHistorial(B, [{ ...reg("mismo-id", "Intruso"), userId: A }], []);
    const a = await repo.cargarEstado(A);
    expect(a.datos).toHaveLength(1);
    expect(a.datos[0].maquina).toBe("Leg Press");
  });
  it("rutinas, entreno en curso y ajustes son por usuario", async (ctx) => {
    if (!hayBD) return ctx.skip();
    await repo.guardarRutinas(A, [{ id: "r1", nombre: "Solo de A", ejercicios: [] }]);
    await repo.guardarAjustes(A, { descanso: 120, tema: "claro" });
    await repo.guardarSesion(A, { id: "s1", nombre: "Entreno de A", ejercicios: [{ maquina: "Leg Press", filas: [{ peso: 60, reps: 10, hecha: true }] }] });
    const a = await repo.cargarEstado(A),
      b = await repo.cargarEstado(B);
    expect(a.rutinas.map((r) => r.nombre)).toEqual(["Solo de A"]);
    expect(a.sesion?.nombre).toBe("Entreno de A");
    expect(a.ajustes).toMatchObject({ descanso: 120, tema: "claro" });
    expect(b.rutinas.map((r) => r.nombre)).not.toContain("Solo de A");
    expect(b.sesion).toBeNull();
    expect(b.ajustes.descanso).toBe(90);
  });
  it("medidas y fichas de ejercicio son por usuario", async (ctx) => {
    if (!hayBD) return ctx.skip();
    await repo.guardarMedidas(A, [{ fecha: "2026-12-01", peso: 80 }], []);
    await repo.guardarMedidas(B, [{ fecha: "2026-12-01", peso: 65 }], []);
    await repo.guardarEjercicios(A, [{ nombre: "Press banca", principal: "Pecho", secundarios: ["Tríceps"], paso: 1.25 }], []);
    await repo.guardarMedidas(B, [], ["2026-12-01"]);
    await repo.guardarEjercicios(B, [], [(await repo.cargarEstado(A)).propios[0].id]);
    const a = await repo.cargarEstado(A),
      b = await repo.cargarEstado(B);
    expect(a.medidas.map((m) => m.peso)).toEqual([80]);
    expect(a.propios).toMatchObject([{ nombre: "Press banca", paso: 1.25, secundarios: ["Tríceps"] }]);
    expect(b.medidas).toEqual([]);
    expect(b.propios).toEqual([]);
  });
  it("al borrar el usuario desaparecen todos sus datos", async (ctx) => {
    if (!hayBD) return ctx.skip();
    await prisma.user.delete({ where: { id: A } });
    expect(await prisma.workout.count({ where: { userId: A } })).toBe(0);
    expect(await prisma.routine.count({ where: { userId: A } })).toBe(0);
    expect(await prisma.userState.count({ where: { userId: A } })).toBe(0);
    expect(await prisma.workout.count({ where: { userId: B } })).toBe(1);
  });
});

describe("validación de entrada", () => {
  it("rechaza ajustes fuera de rango", async (ctx) => {
    if (!hayBD) return ctx.skip();
    await expect(repo.guardarAjustes(B, { descanso: 999999 })).rejects.toThrow();
    await expect(repo.guardarAjustes(B, { tema: "<script>" })).rejects.toThrow();
  });
  it("el entreno en curso se reconstruye campo a campo", () => {
    const s = limpiarSesion({ id: "x", nombre: "N", extra: "<img onerror=1>", activo: 99, ejercicios: [{ maquina: "Leg Press", oculto: { a: 1 }, filas: [{ peso: "62,5", reps: "abc", rir: 2, hecha: 1, pr: "otro" }] }] })!;
    expect(Object.keys(s)).not.toContain("extra");
    expect(Object.keys(s.ejercicios[0])).not.toContain("oculto");
    expect(s.activo).toBe(0);
    expect(s.ejercicios[0].filas[0]).toEqual({ peso: "62,5", reps: "", rir: 2, hecha: true });
    expect(limpiarSesion({ ejercicios: [{ maquina: "", filas: [] }] })).toBeNull();
  });
});
