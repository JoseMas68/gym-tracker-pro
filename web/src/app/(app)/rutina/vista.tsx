"use client";
import Link from "next/link";
import { useState } from "react";
import { Ic } from "@/components/icons";
import { EjercicioPicker, RutinaPicker } from "@/components/pickers";
import { useGym } from "@/components/store";
import { Dialogo, useUI } from "@/components/ui";
import { MUSCULOS, limpiarEjercicio } from "@/lib/gym/catalogo";
import { grupoDe, gruposCatalogo, num, nuevoId, pl } from "@/lib/gym/core";
import { resumenRutina, type EjercicioRutina, type Rutina } from "@/lib/gym/rutinas";

export default function PaginaRutina() {
  const { rutinas, rutinaActiva: r, setRutinas, elegirRutina, snapshot, ofrecerDeshacer } = useGym();
  const ui = useUI();
  const [editando, setEditando] = useState<number | null>(null); // -1 = nuevo
  const cambiar = (fn: (r: Rutina) => Rutina) => r && setRutinas(rutinas.map((x) => (x.id === r.id ? fn(x) : x)));

  const mover = (i: number, d: number) => {
    const j = i + d;
    if (!r || j < 0 || j >= r.ejercicios.length) return;
    cambiar((x) => {
      const ej = [...x.ejercicios];
      [ej[i], ej[j]] = [ej[j], ej[i]];
      return { ...x, ejercicios: ej };
    });
  };
  const quitar = (i: number) => {
    if (!r) return;
    const snap = snapshot(),
      nombre = r.ejercicios[i].maquina;
    cambiar((x) => ({ ...x, ejercicios: x.ejercicios.filter((_, j) => j !== i) }));
    ofrecerDeshacer("«" + nombre + "» quitado de la rutina", snap);
  };
  async function nueva() {
    const nombre = await ui.pedirTexto("Nueva rutina", "Nombre de la rutina", "Mi rutina");
    if (!nombre) return;
    const n = { id: nuevoId("r"), nombre, ejercicios: [] };
    setRutinas([...rutinas, n]);
    elegirRutina(n.id);
    ui.toast("Rutina creada");
  }
  async function renombrar() {
    if (!r) return;
    const nombre = await ui.pedirTexto("Renombrar rutina", "Nombre", r.nombre);
    if (nombre) cambiar((x) => ({ ...x, nombre }));
  }
  async function borrar() {
    if (!r) return;
    if (!(await ui.confirmar("Eliminar rutina", "Se eliminará «" + r.nombre + "». Tu historial no se toca.", { ok: "Eliminar", peligro: true }))) return;
    const snap = snapshot();
    setRutinas(rutinas.filter((x) => x.id !== r.id));
    ofrecerDeshacer("Rutina eliminada", snap);
  }

  return (
    <section className="page active">
      <h1 className="page-title">Rutina</h1>
      <div className="card">
        <div className="field">
          <label htmlFor="rutinaPlan">Rutina</label>
          <div className="con-boton">
            <RutinaPicker id="rutinaPlan" rutinas={rutinas} activa={r} onChange={elegirRutina} />
            <button className="btn secondary" type="button" onClick={nueva}><Ic n="plus" />Nueva</button>
          </div>
        </div>
        <p className="muted small-text">{r ? resumenRutina(r) : ""}</p>
        <div style={{ marginTop: 12 }}>
          {!r ? (
            <div className="empty">No hay rutinas. Crea una.</div>
          ) : r.ejercicios.length ? (
            r.ejercicios.map((e, i) => (
              <div className="routine-item" key={i + e.maquina}>
                <button type="button" className="info" onClick={() => setEditando(i)} aria-label={"Editar " + e.maquina}>
                  <b>{e.maquina}</b><small>{e.musculo || grupoDe(e.maquina)} · {pl(e.series, "serie", "series")} de {e.repMin}-{e.repMax}</small>
                </button>
                <button type="button" className="ico-btn" aria-label={"Subir " + e.maquina} disabled={i === 0} onClick={() => mover(i, -1)}><Ic n="chev-u" /></button>
                <button type="button" className="ico-btn" aria-label={"Bajar " + e.maquina} disabled={i === r.ejercicios.length - 1} onClick={() => mover(i, 1)}><Ic n="chev-d" /></button>
              </div>
            ))
          ) : (
            <div className="empty">Esta rutina está vacía. Añade el primer ejercicio.</div>
          )}
        </div>
        <div className="form-actions">
          <button className="btn secondary" type="button" onClick={() => setEditando(-1)}><Ic n="plus" />Añadir ejercicio</button>
          <Link className="btn" href="/entrenamiento"><Ic n="play" />Ir a entrenar</Link>
        </div>
        <div className="acciones-menores">
          <button className="btn small ghost" type="button" onClick={renombrar}>Cambiar nombre</button>
          <button className="btn small ghost peligro" type="button" onClick={borrar}>Eliminar rutina</button>
        </div>
      </div>
      {r && editando !== null && (
        <EditarEjercicio
          inicial={r.ejercicios[editando]}
          cerrar={() => setEditando(null)}
          quitar={editando >= 0 ? () => { quitar(editando); setEditando(null); } : undefined}
          guardar={(e) => {
            cambiar((x) => ({ ...x, ejercicios: editando < 0 ? [...x.ejercicios, e] : x.ejercicios.map((y, j) => (j === editando ? e : y)) }));
            setEditando(null);
          }}
        />
      )}
    </section>
  );
}

function EditarEjercicio({ inicial, cerrar, quitar, guardar }: { inicial?: EjercicioRutina; cerrar: () => void; quitar?: () => void; guardar: (e: EjercicioRutina) => void }) {
  const { datos, cat, propios, setPropios } = useGym();
  const [valor, setValor] = useState(inicial?.maquina ?? "");
  const [otro, setOtro] = useState("");
  const [musculo, setMusculo] = useState("Pecho");
  const [series, setSeries] = useState(String(inicial?.series ?? 3));
  const [min, setMin] = useState(String(inicial?.repMin ?? 8));
  const [max, setMax] = useState(String(inicial?.repMax ?? 12));
  const [err, setErr] = useState<{ nombre?: string; num?: string }>({});
  const nuevo = valor === "OTRA";
  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const nombre = (nuevo ? otro : valor).replace(/\s+/g, " ").trim();
    const s = num(series, 0),
      a = num(min, 0),
      b = num(max, 0);
    const er: typeof err = {};
    if (!nombre) er.nombre = nuevo ? "Escribe el nombre." : "Elige un ejercicio.";
    if (![s, a, b].every(Number.isInteger) || s < 1 || s > 20 || a < 1 || b < a || b > 100) er.num = "Entre 1 y 20 series, y el mínimo de repeticiones no puede pasar del máximo.";
    setErr(er);
    if (er.nombre || er.num) return;
    if (nuevo && !cat.de(nombre)) {
      const ficha = limpiarEjercicio({ nombre, principal: musculo });
      if (ficha) setPropios([...propios, ficha]);
    }
    const m = nombre === inicial?.maquina ? inicial.musculo : cat.de(nombre)?.principal ?? (nuevo ? musculo : datos.find((d) => d.maquina === nombre)?.muscle ?? grupoDe(nombre));
    guardar({ maquina: nombre, musculo: m, series: s, repMin: a, repMax: b });
  }
  return (
    <Dialogo titulo={inicial ? "Editar ejercicio" : "Añadir ejercicio"} cerrar={cerrar}>
      <form onSubmit={enviar} noValidate>
        <div className="field">
          <label htmlFor="rutEjercicio">Ejercicio</label>
          <EjercicioPicker id="rutEjercicio" valor={valor} grupos={gruposCatalogo(datos, propios)} onChange={setValor} />
          {err.nombre && <p className="campo-err" role="alert">{err.nombre}</p>}
        </div>
        {nuevo && (
          <div className="grid two">
            <div className="field"><label htmlFor="rutOtro">Nombre</label><input id="rutOtro" maxLength={80} value={otro} onChange={(e) => setOtro(e.target.value)} /></div>
            <div className="field"><label htmlFor="rutMusculo">Músculo principal</label><select id="rutMusculo" value={musculo} onChange={(e) => setMusculo(e.target.value)}>{MUSCULOS.map((m) => <option key={m}>{m}</option>)}</select></div>
          </div>
        )}
        <div className="grid tres">
          <div className="field"><label htmlFor="rutSeries">Series</label><input id="rutSeries" type="number" inputMode="numeric" value={series} onChange={(e) => setSeries(e.target.value)} /></div>
          <div className="field"><label htmlFor="rutMin">Reps mín.</label><input id="rutMin" type="number" inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value)} /></div>
          <div className="field"><label htmlFor="rutMax">Reps máx.</label><input id="rutMax" type="number" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} /></div>
        </div>
        {err.num && <p className="campo-err" role="alert">{err.num}</p>}
        <div className="actions">
          <button type="button" className="btn secondary" onClick={cerrar}>Cancelar</button>
          <button type="submit" className="btn">{inicial ? "Guardar" : "Añadir"}</button>
        </div>
        {quitar && <button type="button" className="btn small ghost peligro block" style={{ marginTop: 12 }} onClick={quitar}>Quitar de la rutina</button>}
      </form>
    </Dialogo>
  );
}
