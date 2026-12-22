"use client";
import Link from "next/link";
import { Ic } from "@/components/icons";
import { RutinaPicker } from "@/components/pickers";
import { useGym } from "@/components/store";
import { useUI } from "@/components/ui";
import { grupoDe, nombresCatalogo, num, nuevoId } from "@/lib/gym/core";
import { resumenRutina, type Rutina } from "@/lib/gym/rutinas";

export default function PaginaRutina() {
  const { datos, rutinas, rutinaActiva: r, setRutinas, elegirRutina, snapshot, ofrecerDeshacer } = useGym();
  const ui = useUI();
  const cambiar = (fn: (r: Rutina) => Rutina) => r && setRutinas(rutinas.map((x) => (x.id === r.id ? fn(x) : x)));

  async function editarEjercicio(i: number) {
    if (!r) return;
    const nuevo = i < 0;
    const e = nuevo ? { maquina: "", musculo: "", series: 3, repMin: 8, repMax: 12 } : r.ejercicios[i];
    const res = await ui.abrirModal({
      titulo: nuevo ? "Añadir ejercicio" : "Editar ejercicio",
      campos: [
        { id: "n", label: "Ejercicio", valor: e.maquina, lista: nombresCatalogo(datos), placeholder: "Ej. Leg Press" },
        { id: "s", label: "Series", tipo: "number", valor: e.series, min: 1, max: 20 },
        { id: "a", label: "Repeticiones mínimas", tipo: "number", valor: e.repMin, min: 1, max: 100 },
        { id: "b", label: "Repeticiones máximas", tipo: "number", valor: e.repMax, min: 1, max: 100 },
      ],
      botones: [{ texto: "Cancelar", valor: "no", clase: "secondary" }, { texto: "Guardar", valor: "si", clase: "green" }],
    });
    if (!res || res.boton !== "si") return;
    const nombre = res.valores.n.trim(),
      series = Math.round(num(res.valores.s, 0)),
      a = Math.round(num(res.valores.a, 0)),
      b = Math.round(num(res.valores.b, 0));
    if (!nombre || series < 1 || series > 20 || a < 1 || b < a) return ui.toast("Revisa el nombre, las series (1-20) y el rango de repeticiones", "err");
    const musculo = !nuevo && e.maquina === nombre && e.musculo ? e.musculo : grupoDe(nombre);
    const reg = { maquina: nombre, musculo, series, repMin: a, repMax: b };
    cambiar((x) => ({ ...x, ejercicios: nuevo ? [...x.ejercicios, reg] : x.ejercicios.map((y, j) => (j === i ? reg : y)) }));
    ui.toast(nuevo ? "Ejercicio añadido" : "Ejercicio actualizado");
  }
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
      <h2 className="page-title">Rutina</h2>
      <div className="card">
        <h2 className="section-title">Plan de entrenamiento</h2>
        <p className="muted small-text" style={{ marginTop: -6 }}>
          Aquí solo se <b>planifica</b>: ejercicios, orden, series y rango de repeticiones. Para ejecutarla, ve a <b>Entrenamiento</b> y pulsa «Empezar entreno».
        </p>
        <div className="field" style={{ marginTop: 14 }}>
          <label>Elige una rutina</label>
          <RutinaPicker rutinas={rutinas} activa={r} onChange={elegirRutina} />
        </div>
        <div className="form-actions" style={{ marginTop: 0, marginBottom: 14 }}>
          <button className="btn secondary" type="button" onClick={nueva}><Ic n="plus" />Nueva rutina</button>
        </div>
        <div className="muted small-text">{r ? resumenRutina(r) : ""}</div>
        <div style={{ marginTop: 12 }}>
          {!r ? (
            <div className="empty">No hay rutinas. Crea una.</div>
          ) : r.ejercicios.length ? (
            r.ejercicios.map((e, i) => (
              <div className="routine-item" key={i + e.maquina}>
                <div className="idx">{i + 1}</div>
                <div className="info"><b>{e.maquina}</b><small>{e.musculo || grupoDe(e.maquina)} · {e.series} series · {e.repMin}-{e.repMax} reps</small></div>
                <div className="ops">
                  <button type="button" aria-label="Subir" onClick={() => mover(i, -1)}><Ic n="chev-u" /></button>
                  <button type="button" aria-label="Bajar" onClick={() => mover(i, 1)}><Ic n="chev-d" /></button>
                  <button type="button" aria-label="Editar" onClick={() => editarEjercicio(i)}><Ic n="edit" /></button>
                  <button type="button" aria-label="Quitar" onClick={() => quitar(i)}><Ic n="x" /></button>
                </div>
              </div>
            ))
          ) : (
            <div className="empty">Esta rutina está vacía. Añade ejercicios.</div>
          )}
        </div>
        <div className="form-actions">
          <button className="btn secondary" type="button" onClick={() => editarEjercicio(-1)}><Ic n="plus" />Añadir ejercicio</button>
          <button className="btn secondary" type="button" onClick={renombrar}><Ic n="edit" />Renombrar</button>
          <button className="btn red" type="button" onClick={borrar}><Ic n="trash" />Eliminar rutina</button>
        </div>
        <div className="form-actions"><Link className="btn green" href="/entrenamiento"><Ic n="play" />Ejecutar en Entrenamiento</Link></div>
      </div>
    </section>
  );
}
