// Catálogo, series efectivas, fatiga, medidas y resumen de sesiones: lo que decide si la app dice la verdad.
import { describe, expect, it } from "vitest";
import { estadoMuscular, incoherenciasMusculo } from "./analisis";
import { CATALOGO_BASE, CATALOGO_VACIO, claveEjercicio, crearCatalogo, limpiarEjercicio, musculosDe, norm } from "./catalogo";
import { limpiarRegistro, mismoEjercicio, sesionesEjercicio, sumarDias, type Registro } from "./core";
import { cambioFuerza, esEfectiva, progresoMuscular, resumenSeries } from "./efectivas";
import { fuerzaRelativa, limpiarMedida, mezclarMedidas, pesoEn, type Medida } from "./medidas";
import { agruparSesiones } from "./sesiones";

const HOY = "2026-12-16"; // miércoles
type S = [peso: number, reps: number, rir: number | null];
let n = 0;
const reg = (dias: number, maquina: string, sets: S[], extra: object = {}): Registro =>
  limpiarRegistro({ id: "t" + n++, fecha: sumarDias(HOY, -dias), maquina, sets: sets.map(([peso, reps, rir]) => ({ peso, reps, rir })), ...extra })!;
const med = (dias: number, peso: number) => limpiarMedida({ fecha: sumarDias(HOY, -dias), peso })!;
const cat = CATALOGO_VACIO;

describe("catálogo", () => {
  it("no hay dos ejercicios base que compartan nombre o alias", () => {
    const vistos = new Map<string, string>();
    CATALOGO_BASE.forEach((e) =>
      new Set([e.nombre, ...e.alias].map(norm)).forEach((k) => {
        expect(vistos.get(k), k).toBeUndefined();
        vistos.set(k, e.nombre);
      }),
    );
  });
  it("ningún secundario repite el principal", () => {
    CATALOGO_BASE.forEach((e) => expect(e.secundarios, e.nombre).not.toContain(e.principal));
  });
  it("un alias y su nombre son el mismo ejercicio en todo el historial", () => {
    expect(mismoEjercicio("Lat Pulldown", "Jalón al pecho")).toBe(true);
    const datos = [reg(3, "Lat Pulldown", [[50, 10, 2]]), reg(1, "Jalón al pecho", [[55, 10, 2]])];
    expect(sesionesEjercicio(datos, "Jalón al pecho")).toHaveLength(2);
  });
  it("la ficha propia manda sobre la de la app", () => {
    const propia = limpiarEjercicio({ nombre: "Press banca", principal: "Tríceps", secundarios: ["Pecho", "Tríceps", "Inventado"] })!;
    expect(propia.secundarios).toEqual(["Pecho"]);
    expect(propia.id).toBe(claveEjercicio("Press banca"));
    const c = crearCatalogo([propia]);
    expect(musculosDe(c, { maquina: "Press banca" })).toEqual([["Tríceps", 1], ["Pecho", 0.5]]);
  });
  it("detecta registros con un músculo distinto al de su ficha", () => {
    const d = reg(1, "Press banca", [[60, 8, 2]], { muscle: "Espalda" });
    expect(incoherenciasMusculo(cat, [d])).toMatchObject([{ maquina: "Press banca", de: "Espalda", a: "Pecho", n: 1 }]);
  });
});

describe("series efectivas", () => {
  it("cuenta RIR 3 o menos, y las que no tienen RIR", () => {
    expect([0, 3, null].map((rir) => esEfectiva({ peso: 50, reps: 8, rir }))).toEqual([true, true, true]);
    expect(esEfectiva({ peso: 50, reps: 8, rir: 4 })).toBe(false);
  });
  it("reparte entre principal y secundarios, y separa las series flojas", () => {
    const r = resumenSeries(cat, [reg(1, "Press banca", [[60, 8, 1], [60, 8, 5], [60, 8, null]])], sumarDias(HOY, -6), HOY);
    expect(r).toMatchObject({ hechas: 3, efectivas: 2, sinRir: 1 });
    expect(r.porMusculo.Pecho).toBe(2);
    expect(r.porMusculo["Tríceps"]).toBe(1);
  });
  it("mucho volumen flojo no gana a poco volumen duro", () => {
    const flojo = resumenSeries(cat, [reg(1, "Press banca", [[60, 20, 6], [60, 20, 6]])], HOY.slice(0, 8) + "01", HOY);
    const duro = resumenSeries(cat, [reg(1, "Press banca", [[60, 8, 1]])], HOY.slice(0, 8) + "01", HOY);
    expect(duro.efectivas).toBeGreaterThan(flojo.efectivas);
  });
});

describe("¿progresas?", () => {
  it("compara el mejor 1RM de 28 días con los 28 anteriores", () => {
    const datos = [reg(40, "Press banca", [[60, 8, 2]]), reg(5, "Press banca", [[66, 8, 2]])];
    expect(cambioFuerza(datos, "Press banca", HOY)).toBeCloseTo(0.1);
    expect(progresoMuscular(cat, datos, HOY).find((m) => m.musculo === "Pecho")?.tendencia).toBe("sube");
  });
  it("sin periodo anterior no se inventa una tendencia", () => {
    expect(cambioFuerza([reg(5, "Press banca", [[66, 8, 2]])], "Press banca", HOY)).toBeNull();
  });
});

describe("fatiga", () => {
  const pecho = (sets: S[], dias = 0) => estadoMuscular(cat, [reg(dias, "Press banca", sets)], HOY)["Pecho"];
  const s = (k: number, rir = 2): S[] => Array.from({ length: k }, () => [60, 8, rir]);
  it("depende de cuántas series hiciste, no solo de los días", () => {
    expect(pecho(s(10)).carga).toBeGreaterThan(pecho(s(2)).carga);
    expect(pecho(s(10)).listoEn).toBeGreaterThan(pecho(s(2)).listoEn);
    expect(pecho(s(10)).estado).toBe("f");
    expect(pecho(s(1)).estado).not.toBe("f");
  });
  it("baja con los días hasta recuperarse", () => {
    const cargas = [0, 1, 3, 7].map((d) => pecho(s(8), d).carga);
    expect([...cargas].sort((a, b) => b - a)).toEqual(cargas);
    expect(pecho(s(8), 7)).toMatchObject({ estado: "v", listoEn: 0 });
  });
  it("los secundarios se cansan menos que el principal", () => {
    const e = estadoMuscular(cat, [reg(0, "Press banca", s(6))], HOY);
    expect(e["Tríceps"].carga).toBeGreaterThan(0);
    expect(e["Tríceps"].carga).toBeLessThan(e["Pecho"].carga);
    expect(e["Gemelos"].estado).toBe("e");
  });
});

describe("medidas", () => {
  it("limpia rangos y comas, y descarta entradas vacías", () => {
    expect(limpiarMedida({ fecha: "2026-12-01", peso: "81,46", cintura: 9999 })).toMatchObject({ peso: 81.5, cintura: null });
    expect(limpiarMedida({ fecha: "2026-12-01", peso: 5 })).toBeNull();
    expect(limpiarMedida({ fecha: "ayer", peso: 80 })).toBeNull();
  });
  it("una entrada por día: gana la más reciente", () => {
    const a = { ...med(1, 80), updatedAt: "2026-12-15T08:00:00Z" },
      b = { ...med(1, 81), updatedAt: "2026-12-15T20:00:00Z" };
    expect(mezclarMedidas([a], [b]).map((m) => m.peso)).toEqual([81]);
    expect(mezclarMedidas([b], [a]).map((m) => m.peso)).toEqual([81]);
  });
  it("usa el peso que tenías ese día", () => {
    const ms = [med(60, 90), med(10, 80)];
    expect(pesoEn(ms, sumarDias(HOY, -30))).toBe(90);
    expect(pesoEn(ms, HOY)).toBe(80);
    expect(pesoEn([], HOY)).toBeNull();
  });
  it("adelgazar moviendo lo mismo sube la fuerza relativa", () => {
    const ms: Medida[] = [med(80, 90), med(10, 80)];
    const r = fuerzaRelativa(cat, [reg(70, "Press banca", [[80, 5, 1]]), reg(5, "Press banca", [[80, 5, 1]])], ms, "Press banca", HOY)!;
    expect(r.veces).toBeGreaterThan(r.antes!);
    expect(fuerzaRelativa(cat, [reg(5, "Press banca", [[80, 5, 1]])], [], "Press banca", HOY)).toBeNull();
  });
});

describe("agruparSesiones", () => {
  it("une los ejercicios de un entreno y separa los sueltos", () => {
    const de = { sesionId: "s1", notas: "Torso" };
    const r = agruparSesiones([reg(1, "Press banca", [[60, 8, 1], [60, 8, 5]], de), reg(1, "Leg Press", [[100, 10, 2]], de), reg(1, "Curl martillo", [[12, 10, 2]])]);
    expect(r).toHaveLength(2);
    expect(r.find((x) => x.id === "s1")).toMatchObject({ nombre: "Torso", series: 3, efectivas: 2 });
    expect(r.find((x) => x.id !== "s1")?.nombre).toBe("Curl martillo");
  });
  it("dos entrenos del mismo día: el último guardado va primero, venga como venga la lista", () => {
    const a = reg(0, "Press banca", [[60, 8, 1]], { sesionId: "a", updatedAt: "2026-12-16T08:00:00Z" }),
      b = reg(0, "Leg Press", [[60, 8, 1]], { sesionId: "b", updatedAt: "2026-12-16T19:00:00Z" });
    expect(agruparSesiones([a, b]).map((x) => x.id)).toEqual(["b", "a"]);
    expect(agruparSesiones([b, a]).map((x) => x.id)).toEqual(["b", "a"]);
  });
});
