import { describe, expect, it } from "vitest";
import { estimarRM, grupoDe, hayRecord, limpiarRegistro, mezclarRegistros, migrarDatos, recordEjercicio, resumenSets, type Registro } from "./core";
import { parecidos } from "./analisis";
import { planSeries } from "./rutinas";
import { extraerIdYouTube } from "./videos";

const reg = (o: Partial<Registro> & { fecha: string; maquina: string }): Registro =>
  limpiarRegistro({ sets: [{ peso: 60, reps: 10 }], ...o })!;

describe("limpiarRegistro", () => {
  it("rechaza lo que no es un entrenamiento", () => {
    expect(limpiarRegistro(null)).toBeNull();
    expect(limpiarRegistro({ fecha: "ayer", maquina: "Leg Press", sets: [] })).toBeNull();
    expect(limpiarRegistro({ fecha: "2026-11-10", maquina: "  ", sets: [{ peso: 1, reps: 1 }] })).toBeNull();
  });
  it("normaliza series, comas decimales y RIR", () => {
    const r = limpiarRegistro({ fecha: "2026-11-10T08:00", maquina: " Leg   Press ", sets: [{ peso: "62,5", reps: "9.6", rir: 14 }, { peso: -3, reps: 8, rir: "" }] })!;
    expect(r.maquina).toBe("Leg Press");
    expect(r.fecha).toBe("2026-11-10");
    expect(r.muscle).toBe("Cuádriceps");
    expect(r.sets).toEqual([{ peso: 62.5, reps: 10, rir: 10 }, { peso: 0, reps: 8, rir: null }]);
    expect(r.id).toMatch(/^h_/);
  });
  it("migra el formato antiguo (series/peso/repeticiones)", () => {
    const r = limpiarRegistro({ fecha: "2026-01-02", maquina: "Press banca", series: 3, peso: 50, repeticiones: 8 })!;
    expect(r.sets).toHaveLength(3);
    expect(r.notas).toBe("Registro importado del programa original");
  });
  it("migrarDatos no deja ids repetidos", () => {
    const out = migrarDatos([{ id: "a", fecha: "2026-01-02", maquina: "X", sets: [{ peso: 1, reps: 1 }] }, { id: "a", fecha: "2026-01-03", maquina: "X", sets: [{ peso: 1, reps: 1 }] }]);
    expect(new Set(out.map((r) => r.id)).size).toBe(2);
  });
});

describe("récords", () => {
  const datos = [reg({ id: "1", fecha: "2026-11-01", maquina: "Leg Press", sets: [{ peso: 60, reps: 10, rir: null }] }), reg({ id: "2", fecha: "2026-11-08", maquina: "Leg Press", sets: [{ peso: 70, reps: 8, rir: null }] })];
  it("calcula mejor peso y 1RM con su fecha", () => {
    const r = recordEjercicio(datos, "Leg Press");
    expect(r.mejorPeso).toBe(70);
    expect(r.fechaPeso).toBe("2026-11-08");
    expect(r.mejorRM).toBeCloseTo(estimarRM(70, 8));
  });
  it("detecta récord frente a sesiones anteriores", () => {
    expect(hayRecord(datos, "Leg Press", [{ peso: 75, reps: 5, rir: null }], "2026-11-15")).toBe("peso");
    expect(hayRecord(datos, "Leg Press", [{ peso: 70, reps: 12, rir: null }], "2026-11-15")).toBe("rm");
    expect(hayRecord(datos, "Leg Press", [{ peso: 50, reps: 5, rir: null }], "2026-11-15")).toBeNull();
    expect(hayRecord(datos, "Nuevo", [{ peso: 50, reps: 5, rir: null }], "2026-11-15")).toBeNull();
  });
});

describe("mezclarRegistros", () => {
  const a = reg({ id: "1", fecha: "2026-11-01", maquina: "Leg Press", updatedAt: "2026-11-01T10:00:00Z" });
  it("gana el modificado más recientemente", () => {
    const nuevo = { ...a, notas: "editado", updatedAt: "2026-11-02T10:00:00Z" };
    expect(mezclarRegistros([a], [nuevo])[0].notas).toBe("editado");
    expect(mezclarRegistros([nuevo], [a])[0].notas).toBe("editado");
  });
  it("con porFirma descarta el mismo entreno traído con otro id", () => {
    expect(mezclarRegistros([a], [{ ...a, id: "otro" }], { porFirma: true })).toHaveLength(1);
    expect(mezclarRegistros([a], [{ ...a, id: "otro" }])).toHaveLength(2);
  });
});

describe("otros", () => {
  it("grupoDe ignora tildes y mayúsculas", () => {
    expect(grupoDe("curl biceps")).toBe("Bíceps");
    expect(grupoDe("Inventado")).toBe("Otros");
  });
  it("resumenSets", () => {
    expect(resumenSets([{ peso: 60, reps: 10, rir: null }, { peso: 60, reps: 10, rir: null }])).toBe("2 series de 60 kg × 10");
    expect(resumenSets([{ peso: 60, reps: 10, rir: null }, { peso: 60, reps: 9, rir: null }, { peso: 1062.5, reps: 5, rir: 1 }])).toBe("60 kg × 10, 9 · 1.062,5 kg × 5");
  });
  it("parecidos distingue aductor de abductor", () => {
    expect(parecidos("Aductor", "Abductor")).toBe(false);
    expect(parecidos("Elevación lateral", "Elevaciones laterales")).toBe(true);
    expect(parecidos("Lat Pulldown", "Jalón al pecho")).toBe(true);
  });
  it("planSeries sube peso al llegar al tope de reps con RIR holgado", () => {
    const datos = [reg({ id: "1", fecha: "2026-11-01", maquina: "Leg Press", sets: [{ peso: 60, reps: 12, rir: 2 }, { peso: 60, reps: 12, rir: 3 }] })];
    const filas = planSeries(datos, { maquina: "Leg Press", musculo: "Cuádriceps", series: 3, repMin: 8, repMax: 12 });
    expect(filas).toHaveLength(3);
    expect(filas[0]).toMatchObject({ peso: 62.5, reps: 8, hecha: false });
    const descarga = planSeries(datos, { maquina: "Leg Press", musculo: "Cuádriceps", series: 3, repMin: 8, repMax: 12 }, { descarga: true });
    expect(descarga[0]).toMatchObject({ peso: 54, reps: 8 });
  });
  it("extraerIdYouTube", () => {
    expect(extraerIdYouTube("https://youtube.com/shorts/voXz7k7PXIA?x=1")).toBe("voXz7k7PXIA");
    expect(extraerIdYouTube("https://www.youtube.com/watch?v=voXz7k7PXIA")).toBe("voXz7k7PXIA");
    expect(extraerIdYouTube("hola mundo")).toBe("");
  });
});
