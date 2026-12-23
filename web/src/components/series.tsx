"use client";
// Fila de serie (peso, reps, RIR, «Hecha») y frase «Última vez…», compartidas por el entreno en curso y el registro manual.
import { PASO_DEFECTO } from "@/lib/gym/catalogo";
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
  /** Los valores los ha puesto la app y aún no se han confirmado */
  sugerida?: boolean;
  paso?: number;
  error?: string;
  pr?: "peso" | "rm";
  ph?: { peso?: Valor; reps?: Valor; rir?: Valor };
  onChange: (campo: Campo, valor: string) => void;
  onCheck: () => void;
  onRemove: () => void;
}) {
  const v = (x: Valor) => (x === "" || x == null ? "" : String(x).replace(",", "."));
  const ph = p.ph || {};
  const kg = p.paso || PASO_DEFECTO;
  const paso = (campo: "peso" | "reps", actual: Valor, placeholder: Valor | undefined, delta: number) => {
    let base = num(actual, NaN);
    if (!Number.isFinite(base)) base = num(placeholder, 0);
    p.onChange(campo, String(Math.max(0, Math.min(999, Math.round((base + delta) * 100) / 100))));
  };
  // Los − / + son para el dedo: con teclado se escribe el número y Enter marca la serie.
  const enter = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    p.onCheck();
  };
  const idErr = p.error ? "err-serie-" + p.n : undefined;
  return (
    <div className={"set" + (p.hecha ? " done" : "") + (p.just ? " just" : "") + (p.pr && p.just ? " pr" : "") + (p.sugerida && !p.hecha ? " sug" : "") + (p.error ? " mal" : "")}>
      <span className="set-n">{p.n}</span>
      <div className="stepper st-peso">
        <button type="button" tabIndex={-1} className="st-btn" aria-label={"Quitar " + fmt(kg) + " kilos, serie " + p.n} onClick={() => paso("peso", p.peso, ph.peso, -kg)}><Ic n="minus" /></button>
        <label className="st-field">
          <input type="number" className="setPeso" inputMode="decimal" step="any" min="0" max="999" placeholder={ph.peso != null ? String(ph.peso) : ""} value={v(p.peso)} onKeyDown={enter} onChange={(e) => p.onChange("peso", e.target.value)} aria-label={"Peso en kilos, serie " + p.n} aria-invalid={!!p.error} aria-describedby={idErr} />
          <small>kg</small>
        </label>
        <button type="button" tabIndex={-1} className="st-btn" aria-label={"Añadir " + fmt(kg) + " kilos, serie " + p.n} onClick={() => paso("peso", p.peso, ph.peso, kg)}><Ic n="plus" /></button>
      </div>
      <div className="stepper st-reps">
        <button type="button" tabIndex={-1} className="st-btn" aria-label={"Quitar una repetición, serie " + p.n} onClick={() => paso("reps", p.reps, ph.reps, -1)}><Ic n="minus" /></button>
        <label className="st-field">
          <input type="number" className="setReps" inputMode="numeric" step="1" min="0" max="999" placeholder={ph.reps != null ? String(ph.reps) : ""} value={v(p.reps)} onKeyDown={enter} onChange={(e) => p.onChange("reps", e.target.value)} aria-label={"Repeticiones, serie " + p.n} aria-invalid={!!p.error} aria-describedby={idErr} />
          <small>reps</small>
        </label>
        <button type="button" tabIndex={-1} className="st-btn" aria-label={"Añadir una repetición, serie " + p.n} onClick={() => paso("reps", p.reps, ph.reps, 1)}><Ic n="plus" /></button>
      </div>
      <label className="rir-field">
        RIR
        <input type="number" className="setRir" inputMode="numeric" step="1" min="0" max="10" placeholder={ph.rir != null ? String(ph.rir) : ""} value={v(p.rir)} onKeyDown={enter} onChange={(e) => p.onChange("rir", e.target.value)} aria-label={"Repeticiones en reserva, serie " + p.n} />
      </label>
      <button type="button" className="set-check" aria-pressed={p.hecha} aria-label={"Serie " + p.n + " hecha"} onClick={p.onCheck}><Ic n="check" /><span>Hecha</span></button>
      <button type="button" className="remove-set" aria-label={"Quitar serie " + p.n} onClick={p.onRemove}><Ic n="x" /></button>
      {p.error && <div className="set-err" id={idErr} role="alert">{p.error}</div>}
      {p.pr && <div className="set-pr"><Ic n="trophy" />{p.pr === "peso" ? "Récord de peso" : "Nuevo 1RM estimado"}</div>}
    </div>
  );
}

/** Frase «Última vez…» para mostrar dentro de cada ejercicio */
export function UltimaVez({ datos, nombre, excluirId }: { datos: Registro[]; nombre: string; excluirId?: string | null }) {
  const previos = excluirId ? datos.filter((d) => d.id !== excluirId) : datos;
  const ult = sesionesEjercicio(previos, nombre).pop();
  if (!ult)
    return (
      <div className="last-hint"><Ic n="info" /><div>Primera vez con este ejercicio: empieza ligero y anota cómo se siente.</div></div>
    );
  const rec = recordEjercicio(previos, nombre);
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
