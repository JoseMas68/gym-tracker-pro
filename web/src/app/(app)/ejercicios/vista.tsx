"use client";
// Catálogo: músculos, salto de peso y nombre de cada ejercicio, y limpieza de duplicados.
import { useState } from "react";
import { Ic } from "@/components/icons";
import { useGym } from "@/components/store";
import { Dialogo, useUI } from "@/components/ui";
import { calcularSugerencias, claveSug, incoherenciasMusculo, musculoDeFusion } from "@/lib/gym/analisis";
import { MUSCULOS, PASO_DEFECTO, claveEjercicio, ejercicioBase, limpiarEjercicio, norm, type Ejercicio } from "@/lib/gym/catalogo";
import { fmt, gruposCatalogo, mismoEjercicio, musculoDe, num, pl, sesionesEjercicio } from "@/lib/gym/core";

export default function PaginaEjercicios() {
  const g = useGym();
  const { datos, ajustes, cat, propios, setDatos, setAjustes, setPropios, snapshot, ofrecerDeshacer } = g;
  const ui = useUI();
  const [q, setQ] = useState("");
  const [editando, setEditando] = useState<string | null>(null);
  const sugerencias = calcularSugerencias(datos, ajustes.fusionIgnoradas);
  const incoherentes = incoherenciasMusculo(cat, datos);
  const grupos = gruposCatalogo(datos, propios)
    .map((x) => ({ ...x, items: x.items.filter((n) => norm(n + " " + (ejercicioBase(n)?.alias.join(" ") ?? "") + " " + (cat.de(n)?.principal ?? "")).includes(norm(q))) }))
    .filter((x) => x.items.length);

  /** Une `origen` con `destino` (o renombra, si destino aún no existe) en historial, rutinas, entreno en curso, vídeos y catálogo. */
  function fusionar(origen: string, destinoRaw: string) {
    const destino = destinoRaw.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!destino || destino === origen) return;
    const snap = snapshot(),
      ahora = new Date().toISOString();
    const musc = cat.de(destino)?.principal ?? cat.de(origen)?.principal ?? musculoDeFusion(datos, origen, destino);
    let n = 0;
    setDatos(datos.map((d) => (d.maquina === origen ? (n++, { ...d, maquina: destino, muscle: musc, updatedAt: ahora }) : d)));
    if (g.rutinas.some((r) => r.ejercicios.some((e) => e.maquina === origen)))
      g.setRutinas(g.rutinas.map((r) => ({ ...r, ejercicios: r.ejercicios.map((e) => (e.maquina === origen ? { ...e, maquina: destino, musculo: musc } : e)) })));
    if (g.sesion?.ejercicios.some((e) => e.maquina === origen))
      g.setSesion({ ...g.sesion, ejercicios: g.sesion.ejercicios.map((e) => (e.maquina === origen ? { ...e, maquina: destino, musculo: musc } : e)) }, { ya: true });
    if (ajustes.videosPropios[origen]) {
      const p = { ...ajustes.videosPropios };
      if (!p[destino]) p[destino] = p[origen];
      delete p[origen];
      setAjustes({ videosPropios: p });
    }
    // La ficha propia sigue al ejercicio: cambia de nombre, o desaparece si el destino ya tenía la suya.
    const ficha = propios.find((e) => e.id === claveEjercicio(origen));
    if (ficha) {
      const otra = limpiarEjercicio({ ...ficha, nombre: destino })!;
      const resto = propios.filter((e) => e.id !== ficha.id);
      setPropios(cat.de(destino) && otra.id !== ficha.id ? resto : [...resto, otra]);
    }
    if (g.ejProgreso === origen) g.setEjProgreso(destino);
    ofrecerDeshacer("«" + origen + "» ahora es «" + destino + "» (" + pl(n, "registro", "registros") + ")", snap, 9000);
  }
  async function corregirMusculos() {
    const total = incoherentes.reduce((a, x) => a + x.n, 0);
    if (!(await ui.confirmar("Corregir músculos", incoherentes.map((x) => x.maquina + ": " + x.de + " → " + x.a).join(". ") + ". Se actualizarán " + pl(total, "registro", "registros") + ".", { ok: "Corregir" }))) return;
    const snap = snapshot(),
      ahora = new Date().toISOString();
    setDatos(datos.map((d) => {
      const m = cat.de(d.maquina)?.principal;
      return m && m !== "Otros" && musculoDe(d) !== m ? { ...d, muscle: m, updatedAt: ahora } : d;
    }));
    ofrecerDeshacer(pl(total, "registro corregido", "registros corregidos"), snap);
  }

  return (
    <section className="page active">
      <h1 className="page-title">Ejercicios</h1>
      {(sugerencias.length > 0 || incoherentes.length > 0) && (
        <div className="card">
          <h2 className="section-title">Para revisar</h2>
          {sugerencias.map((p) => (
            <div className="sugerencia" key={claveSug(p)}>
              <b>{p.a}</b> ({pl(p.na, "registro", "registros")}) y <b>{p.b}</b> ({pl(p.nb, "registro", "registros")}) parecen el mismo ejercicio.
              <div className="acts">
                <button type="button" className="btn small secondary" onClick={() => fusionar(p.b, p.a)}>Dejar «{p.a}»</button>
                <button type="button" className="btn small secondary" onClick={() => fusionar(p.a, p.b)}>Dejar «{p.b}»</button>
                <button type="button" className="btn small ghost" onClick={() => setAjustes({ fusionIgnoradas: [...ajustes.fusionIgnoradas, claveSug(p)] })}>Son distintos</button>
              </div>
            </div>
          ))}
          {incoherentes.length > 0 && (
            <div className="sugerencia">
              {incoherentes.length === 1 ? "Un ejercicio tiene" : incoherentes.length + " ejercicios tienen"} registros con un músculo distinto al de su ficha.
              <div className="acts"><button type="button" className="btn small secondary" onClick={corregirMusculos}>Ver y corregir</button></div>
            </div>
          )}
        </div>
      )}
      <div className="card">
        <p className="muted small-text intro">Los músculos de cada ejercicio deciden cómo se reparten tus series efectivas y la fatiga. Toca uno para cambiarlos.</p>
        <div className="filters"><input type="search" placeholder="Buscar por nombre o músculo" aria-label="Buscar ejercicio" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {grupos.map((x) => (
          <section className="cat-grupo" key={x.titulo}>
            <h2>{x.titulo}</h2>
            <ul>
              {x.items.map((n) => {
                const e = cat.de(n);
                return (
                  <li key={n}>
                    <button type="button" onClick={() => setEditando(n)}>
                      <span className="grow"><b>{n}</b><small>{e?.principal ?? datos.find((d) => mismoEjercicio(d.maquina, n))?.muscle ?? "Otros"}{e?.secundarios.length ? " · también " + e.secundarios.join(", ").toLowerCase() : ""}</small></span>
                      {e && propios.includes(e) && <span className="chip">Tuyo</span>}
                      <Ic n="chev-r" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {!grupos.length && <div className="empty">Ningún ejercicio coincide con «{q}».</div>}
        <button type="button" className="btn secondary" onClick={() => setEditando("")}><Ic n="plus" />Nuevo ejercicio</button>
      </div>
      {editando !== null && <Ficha key={editando} nombre={editando} cerrar={() => setEditando(null)} renombrar={fusionar} />}
    </section>
  );
}

function Ficha({ nombre, cerrar, renombrar }: { nombre: string; cerrar: () => void; renombrar: (de: string, a: string) => void }) {
  const { datos, cat, propios, setPropios, snapshot, ofrecerDeshacer } = useGym();
  const ini: Partial<Ejercicio> = cat.de(nombre) ?? { principal: datos.find((d) => mismoEjercicio(d.maquina, nombre))?.muscle };
  const [n, setN] = useState(nombre);
  const [principal, setPrincipal] = useState(MUSCULOS.includes(ini.principal ?? "") ? ini.principal! : "Pecho");
  const [secundarios, setSecundarios] = useState<string[]>(ini.secundarios ?? []);
  const [paso, setPaso] = useState(String(ini.paso ?? PASO_DEFECTO));
  const [corporal, setCorporal] = useState(!!ini.corporal);
  const [err, setErr] = useState("");
  const registros = nombre ? sesionesEjercicio(datos, nombre).length : 0;
  const propia = propios.find((e) => nombre && e.id === claveEjercicio(nombre));
  const base = nombre ? ejercicioBase(nombre) : undefined;
  function guardar(e: React.FormEvent) {
    e.preventDefault();
    const final = n.replace(/\s+/g, " ").trim();
    const p = num(paso, 0);
    if (!final) return setErr("Escribe el nombre.");
    if (p < 0.25 || p > 50) return setErr("El salto de peso va de 0,25 a 50 kg.");
    if (!nombre && cat.de(final)) return setErr("Ese ejercicio ya está en el catálogo.");
    // Cambiar el nombre une o renombra; los músculos del destino se ajustan después, en su propia ficha.
    if (nombre && final !== nombre) {
      cerrar();
      return renombrar(nombre, final);
    }
    const snap = snapshot();
    const ficha = limpiarEjercicio({ nombre: final, principal, secundarios, paso: p, corporal })!;
    setPropios([...propios.filter((x) => x.id !== ficha.id), ficha]);
    ofrecerDeshacer("«" + final + "» guardado", snap);
    cerrar();
  }
  function restablecer() {
    const snap = snapshot();
    setPropios(propios.filter((x) => x !== propia));
    ofrecerDeshacer(base ? "Ficha original recuperada" : "«" + nombre + "» quitado del catálogo", snap);
    cerrar();
  }
  const cambiaNombre = !!nombre && n.trim() !== nombre;
  return (
    <Dialogo titulo={nombre || "Nuevo ejercicio"} cerrar={cerrar}>
      <form onSubmit={guardar} noValidate>
        {(!nombre || registros > 0) && (
          <div className="field">
            <label htmlFor="fichaNombre">Nombre</label>
            <input id="fichaNombre" maxLength={80} value={n} onChange={(e) => setN(e.target.value)} />
            {cambiaNombre && <p className="ayuda">{cat.de(n) ? "Ya existe: se unirán los registros de los dos." : "Se cambiará en " + pl(registros, "registro", "registros") + " y en tus rutinas."}</p>}
          </div>
        )}
        {!cambiaNombre && (
          <>
            <div className="field">
              <label htmlFor="fichaPrincipal">Músculo principal (cada serie cuenta 1)</label>
              <select id="fichaPrincipal" value={principal} onChange={(e) => { setPrincipal(e.target.value); setSecundarios((s) => s.filter((m) => m !== e.target.value)); }}>{MUSCULOS.map((m) => <option key={m}>{m}</option>)}</select>
            </div>
            <fieldset className="field">
              <legend>Músculos secundarios (cada serie cuenta ½)</legend>
              <div className="chip-row">
                {MUSCULOS.filter((m) => m !== principal && m !== "Otros" && m !== "Cardio").map((m) => {
                  const on = secundarios.includes(m);
                  return <button type="button" key={m} className={"chip" + (on ? " active" : "")} aria-pressed={on} onClick={() => setSecundarios(on ? secundarios.filter((x) => x !== m) : [...secundarios, m])}>{m}</button>;
                })}
              </div>
            </fieldset>
            <div className="field">
              <label htmlFor="fichaPaso">Salto de los botones − y + (kg)</label>
              <input id="fichaPaso" inputMode="decimal" value={paso} onChange={(e) => setPaso(e.target.value)} />
            </div>
            <label className="casilla"><input type="checkbox" checked={corporal} onChange={(e) => setCorporal(e.target.checked)} /><span>Mueves tu propio cuerpo<small>Tu peso se suma a la carga al calcular la fuerza relativa. Anota solo el lastre.</small></span></label>
          </>
        )}
        {err && <p className="campo-err" role="alert">{err}</p>}
        <div className="actions">
          <button type="button" className="btn secondary" onClick={cerrar}>Cancelar</button>
          <button type="submit" className="btn">{cambiaNombre ? (cat.de(n) ? "Unir" : "Cambiar nombre") : "Guardar"}</button>
        </div>
        {propia && (base || !registros) && <button type="button" className="btn small ghost block" style={{ marginTop: 12 }} onClick={restablecer}>{base ? "Volver a la ficha original" : "Quitar del catálogo"}</button>}
        {nombre && <p className="ayuda">{pl(registros, "registro", "registros")} en tu historial. Botones de peso: {fmt(num(paso, PASO_DEFECTO))} kg.</p>}
      </form>
    </Dialogo>
  );
}
