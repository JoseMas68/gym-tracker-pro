import { describe, expect, it } from "vitest";
import { CATALOGO_VACIO as cat } from "./catalogo";
import type { Registro } from "./core";
import { activar, cumplimiento, diasSustituidos, limpiarPlan, moverDia, revisarPlan, seriesPlan, type Plan } from "./plan";
import { crearSesion, limpiarSesion } from "./rutinas";
import { agruparSesiones } from "./sesiones";

const HOY = "2027-01-06"; // miércoles
const press = (series = 4, rir = 2) => ({ maquina: "Press banca", series, repMin: 6, repMax: 10, rir });
const dia = (fecha: string, nombre = "Push", ejercicios: unknown[] = [press()]) => ({ fecha, nombre, ejercicios });
const plan = (dias: unknown[], x: object = {}) => limpiarPlan({ nombre: "Enero", dias, ...x }) as Plan;
const reg = (id: string, fecha: string, nombre: string): Registro => ({ id, fecha, maquina: "Press banca", muscle: "Pecho", repMin: 6, repMax: 10, notas: nombre, sesionId: "s" + id, sets: [{ peso: 60, reps: 8, rir: 2 }] });

describe("limpiarPlan", () => {
  it("descarta fechas imposibles y días sin ejercicios, y deja un entreno por día", () => {
    const p = plan([dia("2027-02-30"), dia("2027-01-08", "Vacío", []), dia("2027-01-11", "A"), dia("2027-01-11", "B"), dia("2027-01-07")]);
    expect(p.dias.map((d) => d.fecha + d.nombre)).toEqual(["2027-01-07Push", "2027-01-11B"]);
  });
  it("sin días válidos no hay plan, y un borrador nunca se cuela como activo por error", () => {
    expect(limpiarPlan({ nombre: "x", dias: [] })).toBeNull();
    expect(plan([dia("2027-01-07")], { estado: "loquesea" }).estado).toBe("borrador");
  });
  it("acota series, repeticiones y RIR absurdos", () => {
    const e = plan([dia("2027-01-07", "x", [{ maquina: "Press banca", series: 999, repMin: 500, repMax: 1, rir: 77 }])]).dias[0].ejercicios[0];
    expect(e).toEqual({ maquina: "Press banca", musculo: "Pecho", series: 20, repMin: 100, repMax: 100 });
  });
});

describe("activar", () => {
  const cal = { ...plan([dia("2027-01-04", "Viejo"), dia("2027-01-08", "Viejo"), dia("2027-02-02", "Viejo")]), estado: "activo" as const };
  it("sustituye solo su intervalo de hoy en adelante y conserva lo demás", () => {
    const p = plan([dia("2027-01-04", "Nuevo"), dia("2027-01-07", "Nuevo"), dia("2027-01-31", "Nuevo")], { desde: "2027-01-01", hasta: "2027-01-31" });
    const r = activar(cal, p, HOY)!;
    expect(r.dias.map((d) => d.fecha + d.nombre)).toEqual(["2027-01-04Viejo", "2027-01-07Nuevo", "2027-01-31Nuevo", "2027-02-02Viejo"]);
    expect(r.estado).toBe("activo");
    expect(diasSustituidos(cal, p, HOY)).toBe(1);
  });
  it("una propuesta que ya ha pasado entera no se puede activar", () => expect(activar(cal, plan([dia("2027-01-02")]), HOY)).toBeNull());
});

describe("moverDia", () => {
  const p = plan([dia("2027-01-07", "A"), dia("2027-01-08", "B")]);
  it("intercambia si el destino está ocupado", () => expect(moverDia(p, "2027-01-07", "2027-01-08")!.dias.map((d) => d.nombre)).toEqual(["B", "A"]));
  it("mueve a un día libre y ajusta el intervalo", () => expect(moverDia(p, "2027-01-07", "2027-01-10")!.hasta).toBe("2027-01-10"));
  it("al quitar el último día no queda plan", () => expect(moverDia(plan([dia("2027-01-07")]), "2027-01-07", null)).toBeNull());
});

describe("cumplimiento", () => {
  it("distingue hecho, hecho otro día de la semana, saltado, hoy y pendiente", () => {
    const p = plan([dia("2026-12-30", "Pull"), dia("2027-01-04", "Push"), dia("2027-01-05", "Pierna"), dia(HOY, "Pull"), dia("2027-01-08", "Push")]);
    const s = agruparSesiones([reg("1", "2027-01-04", "Push"), reg("2", "2027-01-04", "Pierna")]);
    expect(cumplimiento(p, s, HOY)).toEqual({ "2026-12-30": "saltado", "2027-01-04": "hecho", "2027-01-05": "hecho", [HOY]: "hoy", "2027-01-08": "pendiente" });
  });
  it("un mismo entreno no cuenta para dos días", () => {
    const p = plan([dia("2027-01-04"), dia("2027-01-05")]);
    expect(Object.values(cumplimiento(p, agruparSesiones([reg("1", "2027-01-05", "Push")]), HOY)).sort()).toEqual(["hecho", "saltado"]);
  });
});

describe("revisarPlan", () => {
  it("cuenta secundarios a la mitad y no cuenta series cómodas", () => {
    const s = seriesPlan(cat, plan([dia("2027-01-07", "x", [press(4), press(3, 5)])]).dias);
    expect(s.Pecho).toBe(4);
    expect(s["Tríceps"]).toBe(2);
  });
  it("avisa de músculos cortos, ejercicios desconocidos y falta de descanso", () => {
    const p = plan([dia("2027-01-11", "A", [press(6)]), dia("2027-01-12", "B", [press(6), { maquina: "Zancada lunar", series: 3 }])], { desde: "2027-01-11", hasta: "2027-01-17" });
    const t = revisarPlan(cat, [], p, HOY).join("\n");
    expect(t).toMatch(/Zancada lunar/);
    expect(t).toMatch(/Por debajo de 10.*Espalda/);
    expect(t).toMatch(/sin tiempo de recuperarse.*Pecho/);
  });
  it("con descanso suficiente no se queja de la recuperación", () => {
    const t = revisarPlan(cat, [], plan([dia("2027-01-11", "A", [press(5)]), dia("2027-01-14", "B", [press(5)])]), HOY).join("\n");
    expect(t).not.toMatch(/recuperarse/);
  });
});

describe("entrenar un día del plan", () => {
  it("lleva el RIR objetivo y la descarga del plan hasta el entreno guardado", () => {
    const d = plan([{ ...dia(HOY), descarga: true }]).dias[0];
    const s = limpiarSesion(crearSesion([], { id: "x", nombre: d.nombre, ejercicios: d.ejercicios }, true, "descarga"))!;
    expect(s.tipoSemana).toBe("descarga");
    expect(s.ejercicios[0]).toMatchObject({ rir: 2, seriesObjetivo: 4 });
  });
});
