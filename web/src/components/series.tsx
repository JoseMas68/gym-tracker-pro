"use client";
// Fila de serie (peso, reps, RIR, «Hecha») y frase «Última vez…», compartidas por el entreno en curso y el registro manual.
import { fmt, fmtFecha, hace, num, recordEjercicio, resumenSets, sesionesEjercicio, type Registro } from "@/lib/gym/core";
import { Ic } from "./icons";

type Valor = number | string;
export type Campo = "peso" | "reps" | "rir";

export function SetRow(p: {
  n: number;
  peso: Valor;
  reps: Valor;
  rir: Valor;
  hecha: boolean;
  just?: boolean;
  pr?: "peso" | "rm";
  ph?: { peso?: Valor; reps?: Valor; rir?: Valor };
  onChange: (campo: Campo, valor: string) => void;
  onCheck: () => void;
  onRemove: () => void;
}) {
  const v = (x: Valor) => (x === "" || x == null ? "" : String(x).replace(",", "."));
  const ph = p.ph || {};
  const paso = (campo: "peso" | "reps", actual: Valor, placeholder: Valor | undefined, delta: number) => {
    let base = num(actual, NaN);
    if (!Number.isFinite(base)) base = num(placeholder, 0);
    p.onChange(campo, String(Math.max(0, Math.min(999, Math.round((base + delta) * 100) / 100))));
  };
  return (
    <div className={"set" + (p.hecha ? " done" : "") + (p.just ? " just" : "") + (p.pr && p.just ? " pr" : "")}>
      <span className="set-n">{p.n}</span>
      <div className="stepper st-peso">
        <button type="button" className="st-btn" aria-label="Quitar 2,5 kilos" onClick={() => paso("peso", p.peso, ph.peso, -2.5)}><Ic n="minus" /></button>
        <label className="st-field">
          <input type="number" className="setPeso" inputMode="decimal" step="0.5" min="0" max="999" placeholder={ph.peso != null ? String(ph.peso) : ""} value={v(p.peso)} onChange={(e) => p.onChange("peso", e.target.value)} aria-label={"Peso en kilos, serie " + p.n} />
          <small>kg</small>
        </label>
        <button type="button" className="st-btn" aria-label="Añadir 2,5 kilos" onClick={() => paso("peso", p.peso, ph.peso, 2.5)}><Ic n="plus" /></button>
      </div>
      <div className="stepper st-reps">
        <button type="button" className="st-btn" aria-label="Quitar una repetición" onClick={() => paso("reps", p.reps, ph.reps, -1)}><Ic n="minus" /></button>
        <label className="st-field">
          <input type="number" className="setReps" inputMode="numeric" step="1" min="0" max="999" placeholder={ph.reps != null ? String(ph.reps) : ""} value={v(p.reps)} onChange={(e) => p.onChange("reps", e.target.value)} aria-label={"Repeticiones, serie " + p.n} />
          <small>reps</small>
        </label>
        <button type="button" className="st-btn" aria-label="Añadir una repetición" onClick={() => paso("reps", p.reps, ph.reps, 1)}><Ic n="plus" /></button>
      </div>
      <label className="rir-field">
        RIR
        <input type="number" className="setRir" inputMode="numeric" step="1" min="0" max="10" placeholder={ph.rir != null ? String(ph.rir) : ""} value={v(p.rir)} onChange={(e) => p.onChange("rir", e.target.value)} aria-label={"Repeticiones en reserva, serie " + p.n} />
      </label>
      <button type="button" className="set-check" aria-pressed={p.hecha} onClick={p.onCheck}><Ic n="check" /><span>Hecha</span></button>
      <button type="button" className="remove-set" aria-label={"Eliminar serie " + p.n} onClick={p.onRemove}><Ic n="x" /></button>
      {p.pr && <div className="set-pr"><Ic n="trophy" />{p.pr === "peso" ? "Récord de peso" : "Nuevo 1RM estimado"}</div>}
    </div>
  );
}

/** Frase «Última vez…» para mostrar dentro de cada ejercicio */
export function UltimaVez({ datos, nombre, excluirId }: { datos: Registro[]; nombre: string; excluirId?: string | null }) {
  const ult = sesionesEjercicio(datos, nombre).filter((d) => d.id !== excluirId).pop();
  if (!ult)
    return (
      <div className="last-hint"><Ic n="info" /><div>Primera vez con este ejercicio: empieza ligero y anota cómo se siente.</div></div>
    );
  const rec = recordEjercicio(datos, nombre);
  return (
    <div className="last-hint">
      <Ic n="clock" />
      <div>
        Última vez · <b>{fmtFecha(ult.fecha)}</b> ({hace(ult.fecha)}): {resumenSets(ult.sets)}
        {rec.mejorPeso ? (<><br />Tu récord: {fmt(rec.mejorPeso)} kg</>) : null}
      </div>
    </div>
  );
}
