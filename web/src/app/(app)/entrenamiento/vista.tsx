"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Ic } from "@/components/icons";
import { EjercicioPicker, RutinaPicker } from "@/components/pickers";
import { SetRow, UltimaVez, type Campo } from "@/components/series";
import { useGym } from "@/components/store";
import { useTimer } from "@/components/timer";
import { useUI, vibrar } from "@/components/ui";
import { VideoTecnica } from "@/components/video";
import { FECHA_RE, MUSCULOS, fmt, fmtFecha, grupoConocido, grupoDe, gruposCatalogo, hayRecord, hoyISO, limpiarRegistro, nombresCatalogo, num, nuevoId, sesionesEjercicio, ultimaEjecucion, type Registro } from "@/lib/gym/core";
import { completarFila, detectarRecordSerie, estaEstancado, proximoEjercicioPendiente, resumenRutina, semanaActual, seriesHechas, type Sesion } from "@/lib/gym/rutinas";

export default function PaginaEntrenamiento() {
  const { sesion } = useGym();
  return (
    <section className="page active">
      <h2 className="page-title">Entrenamiento</h2>
      {sesion ? <EntrenoEnCurso sesion={sesion} /> : <EmpezarEntreno />}
      <RegistroManual />
    </section>
  );
}

// ---------- Empezar ----------
function EmpezarEntreno() {
  const { rutinas, rutinaActiva: r, elegirRutina, empezarEntrenoDe } = useGym();
  const ui = useUI();
  return (
    <div className="card">
      <h2 className="section-title">Empezar entreno</h2>
      <p className="muted small-text" style={{ marginTop: -6 }}>Carga la rutina con tus series y pesos sugeridos según tu última sesión.</p>
      <div className="field" style={{ marginTop: 14 }}>
        <label>Rutina a ejecutar</label>
        <RutinaPicker rutinas={rutinas} activa={r} onChange={elegirRutina} />
      </div>
      <div className="muted small-text">{r && (<><b>{r.nombre}</b> · {resumenRutina(r)}</>)}</div>
      <div className="stack" style={{ marginTop: 14 }}>
        <button className="btn green block" type="button" onClick={() => (!r || !r.ejercicios.length ? ui.toast("La rutina está vacía", "err") : empezarEntrenoDe(r))}><Ic n="play" />Empezar entreno</button>
        <Link className="btn secondary block" href="/rutina"><Ic n="edit" />Planificar rutina</Link>
      </div>
    </div>
  );
}

// ---------- Entreno en curso ----------
function Reloj({ inicio }: { inicio: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(iv);
  }, []);
  const seg = Math.max(0, Math.floor((Date.now() - (inicio || Date.now())) / 1000));
  const h = Math.floor(seg / 3600),
    m = Math.floor((seg % 3600) / 60),
    s = seg % 60;
  return <div className="clock">{(h ? h + ":" : "") + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0")}</div>;
}

function EntrenoEnCurso({ sesion }: { sesion: Sesion }) {
  const { datos, setDatos, setSesion } = useGym();
  const ui = useUI();
  const timer = useTimer();
  const [ultima, setUltima] = useState<{ ei: number; si: number } | null>(null);
  const activo = typeof sesion.activo !== "number" || sesion.activo >= sesion.ejercicios.length ? 0 : sesion.activo;
  const sem = semanaActual();
  const hechas = sesion.ejercicios.reduce((a, e) => a + seriesHechas(e), 0);
  const total = sesion.ejercicios.reduce((a, e) => a + e.filas.length, 0);
  const ejHechos = sesion.ejercicios.filter((e) => e.filas.length && seriesHechas(e) === e.filas.length).length;

  /** Copia la sesión, aplica el cambio y la guarda. */
  const cambiar = (fn: (s: Sesion) => void, ya = true) => {
    const s = structuredClone(sesion);
    fn(s);
    setSesion(s, { ya });
  };

  function marcarFila(ei: number, si: number) {
    const s = structuredClone(sesion);
    const e = s.ejercicios[ei],
      f = e?.filas[si];
    if (!e || !f) return;
    if (f.hecha) {
      f.hecha = false;
      delete f.pr;
      setUltima(null);
      return setSesion(s, { ya: true });
    }
    if (!completarFila(datos, e, si, f)) {
      ui.toast("Pon el peso (0 si es tu propio peso) y las repeticiones", "err");
      return setSesion(s);
    }
    f.hecha = true;
    const pr = detectarRecordSerie(datos, e, si);
    if (pr) {
      f.pr = pr;
      ui.toast("¡Récord en " + e.maquina + "! " + (pr === "peso" ? fmt(num(f.peso)) + " kg" : "nuevo 1RM estimado"));
      vibrar([40, 60, 40]);
    } else vibrar(35);
    setUltima({ ei, si });
    s.activo = ei;
    timer.iniciarDescanso();
    let avanzar = false;
    if (e.filas.every((x) => x.hecha)) {
      const j = proximoEjercicioPendiente(s, ei);
      if (j >= 0) {
        s.activo = j;
        avanzar = true;
      } else {
        s.activo = -1;
        ui.toast("¡Todos los ejercicios hechos! Pulsa «Finalizar y guardar»");
      }
    }
    setSesion(s, { ya: true });
    if (avanzar) setTimeout(() => document.querySelector(".ex-card.active")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }
  function marcarTodas(ei: number) {
    const s = structuredClone(sesion);
    const e = s.ejercicios[ei];
    let n = 0;
    e.filas.forEach((f, si) => {
      if (f.hecha || !completarFila(datos, e, si, f)) return;
      f.hecha = true;
      n++;
      const pr = detectarRecordSerie(datos, e, si);
      if (pr) f.pr = pr;
    });
    if (!n) {
      ui.toast("Pon peso y repeticiones en las series pendientes", "err");
      return setSesion(s);
    }
    s.activo = ei;
    timer.iniciarDescanso();
    vibrar(35);
    if (e.filas.every((x) => x.hecha)) {
      const j = proximoEjercicioPendiente(s, ei);
      s.activo = j >= 0 ? j : -1;
    }
    setUltima(null);
    setSesion(s, { ya: true });
  }
  async function finalizar() {
    if (!hechas) return ui.toast("No has marcado ninguna serie como hecha", "err");
    if (hechas < total && !(await ui.confirmar("Series sin marcar", "Quedan " + (total - hechas) + " series sin marcar. Solo se guardan las que hayas marcado como hechas.", { ok: "Guardar lo hecho", cancelar: "Seguir" }))) return;
    let records = 0;
    const ahora = new Date().toISOString();
    const nuevos: Registro[] = [];
    sesion.ejercicios.forEach((e) => {
      const ok = e.filas.filter((f) => f.hecha && num(f.peso, -1) >= 0 && num(f.reps) > 0);
      if (!ok.length) return;
      const reg = limpiarRegistro({
        id: nuevoId("e"),
        fecha: sesion.fecha || hoyISO(),
        maquina: e.maquina,
        muscle: e.musculo || grupoDe(e.maquina),
        repMin: e.repMin,
        repMax: e.repMax,
        notas: sesion.nombre,
        sets: ok.map((f) => ({ peso: num(f.peso), reps: num(f.reps), rir: f.rir === "" || f.rir == null ? null : num(f.rir) })),
        sesionId: sesion.id,
        updatedAt: ahora,
      });
      if (!reg) return;
      nuevos.push(reg);
      if (ok.some((f) => f.pr)) records++;
    });
    if (!nuevos.length) return ui.toast("No hay series válidas para guardar", "err");
    const minutos = Math.max(1, Math.round((Date.now() - (sesion.inicio || Date.now())) / 60000));
    setDatos([...datos, ...nuevos]);
    setSesion(null);
    timer.ocultar();
    ui.toast("Sesión guardada: " + nuevos.length + " ejercicios · " + minutos + " min" + (records ? " · " + records + (records > 1 ? " récords" : " récord") : ""));
    if (records) vibrar([60, 60, 60, 60, 120]);
  }
  async function cancelar() {
    if (!(await ui.confirmar("Descartar entreno", "No se guardará nada de este entreno.", { ok: "Descartar", peligro: true, cancelar: "Seguir entrenando" }))) return;
    setSesion(null);
    timer.ocultar();
    ui.toast("Entreno descartado");
  }
  const verVideo = (nombre: string) => ui.abrirModal({ titulo: "Técnica", contenido: <VideoTecnica nombre={nombre} />, botones: [{ texto: "Cerrar", valor: "ok", clase: "secondary" }] });

  return (
    <div className="card">
      <div className="session-bar">
        <div className="grow"><b>{sesion.nombre}</b><small>{ejHechos} de {sesion.ejercicios.length} ejercicios · {hechas} series hechas</small></div>
        <Reloj inicio={sesion.inicio} />
      </div>
      <div className="session-prog"><i style={{ width: (total ? Math.round((hechas / total) * 100) : 0) + "%" }} /></div>
      <div>
        <div className="warn-bar info">{sem.tipo === "descarga" ? "Semana de descarga (4 de 4): peso sugerido −10 %, RIR 4." : "Semana de carga " + sem.numero + " de 4: RIR objetivo 2 (dos repeticiones en reserva)."}</div>
      </div>
      <div>
        {sesion.ejercicios.map((e, ei) => {
          const h = seriesHechas(e),
            t = e.filas.length,
            abierto = ei === activo && sesion.activo !== -1,
            ult = ultimaEjecucion(datos, e.maquina);
          return (
            <div className={"ex-card" + (abierto ? " active" : "") + (h === t ? " finished" : "")} key={ei}>
              <button type="button" className="ex-head" aria-expanded={abierto} onClick={() => cambiar((s) => { s.activo = abierto ? -1 : ei; })}>
                <div className="tt">
                  <b>{e.maquina}<span className="target">{e.repMin}-{e.repMax} reps</span></b>
                  <small>{e.musculo || grupoDe(e.maquina)} · {h}/{t} series{estaEstancado(datos, e.maquina) && <span className="badge-warn">estancado</span>}</small>
                </div>
                <span className="dots" aria-hidden="true">{e.filas.slice(0, 8).map((f, i) => <i key={i} className={f.hecha ? "on" : ""} />)}</span>
                <span className="ex-chev"><Ic n="chev-r" /></span>
              </button>
              {abierto && (
                <div className="ex-body">
                  <UltimaVez datos={datos} nombre={e.maquina} />
                  {e.filas.map((f, si) => {
                    const ref = ult && ult.sets.length ? ult.sets[si] || ult.sets[ult.sets.length - 1] : null;
                    return (
                      <SetRow
                        key={si}
                        n={si + 1}
                        peso={f.peso}
                        reps={f.reps}
                        rir={f.rir}
                        hecha={f.hecha}
                        just={!!ultima && ultima.ei === ei && ultima.si === si}
                        pr={f.pr}
                        ph={{ peso: ref ? ref.peso : "", reps: ref ? ref.reps : "", rir: 2 }}
                        onChange={(campo: Campo, valor) => cambiar((s) => { s.ejercicios[ei].filas[si][campo] = valor; }, false)}
                        onCheck={() => marcarFila(ei, si)}
                        onRemove={() => (e.filas.length > 1 ? cambiar((s) => { s.ejercicios[ei].filas.splice(si, 1); }) : ui.toast("Deja al menos una serie", "err"))}
                      />
                    );
                  })}
                  <div className="ex-actions">
                    <button type="button" className="btn secondary" onClick={() => cambiar((s) => { const fl = s.ejercicios[ei].filas, u = fl[fl.length - 1] || { peso: "", reps: "" }; fl.push({ peso: u.peso, reps: u.reps, rir: "", hecha: false }); })}><Ic n="plus" />Serie</button>
                    <button type="button" className="btn secondary" onClick={() => marcarTodas(ei)}><Ic n="check" />Todas</button>
                    <button type="button" className="btn secondary" aria-label={"Ver técnica de " + e.maquina} onClick={() => verVideo(e.maquina)}><Ic n="video" /></button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="stack" style={{ marginTop: 8 }}>
        <button className="btn green block" type="button" onClick={finalizar}><Ic n="save" />Finalizar y guardar sesión</button>
        <button className="btn secondary block" type="button" onClick={cancelar}>Cancelar entreno</button>
      </div>
    </div>
  );
}

// ---------- Registro manual de un ejercicio ----------
type FilaForm = { k: number; peso: string; reps: string; rir: string; hecha: boolean; just: boolean };
let kSeq = 1;
const fila = (peso: unknown = "", reps: unknown = "", rir: unknown = "", hecha = false): FilaForm => ({ k: kSeq++, peso: String(peso ?? ""), reps: String(reps ?? ""), rir: String(rir ?? ""), hecha, just: false });
const filasVacias = () => [fila(), fila(), fila(), fila()];

function RegistroManual() {
  const { datos, setDatos, editarId, setEditarId } = useGym();
  const ui = useUI();
  const timer = useTimer();
  const det = useRef<HTMLDetailsElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [fecha, setFecha] = useState(hoyISO);
  const [maquina, setMaquina] = useState("");
  const [otro, setOtro] = useState("");
  const [musculo, setMusculo] = useState("Pecho");
  const [repMin, setRepMin] = useState("8");
  const [repMax, setRepMax] = useState("12");
  const [filas, setFilas] = useState<FilaForm[]>(filasVacias);
  const [notas, setNotas] = useState("");
  const custom = maquina === "OTRA";
  const nombre = custom ? otro.trim() : maquina;
  const ponerMusculo = (m: string) => setMusculo(MUSCULOS.includes(m) ? m : "Otros");
  const ultimaDe = (n: string, excluir: string | null) => (n ? sesionesEjercicio(datos, n).filter((d) => d.id !== excluir).pop() || null : null);
  const precargar = (u: Registro) => {
    setRepMin(String(u.repMin || 8));
    setRepMax(String(u.repMax || 12));
    setFilas(u.sets.map((s) => fila(s.peso, s.reps, s.rir == null ? "" : s.rir)));
    setNotas("");
  };
  function limpiar() {
    setEditId(null);
    setFecha(hoyISO());
    setMaquina("");
    setOtro("");
    setNotas("");
    setRepMin("8");
    setRepMax("12");
    setFilas(filasVacias());
  }
  function elegir(v: string) {
    setMaquina(v);
    if (v && v !== "OTRA") {
      ponerMusculo(grupoDe(v));
      if (editId === null) {
        const u = ultimaDe(v, null);
        if (u) precargar(u);
      }
    }
  }
  // Llegada desde Historial → «Editar»
  useEffect(() => {
    if (!editarId) return;
    const d = datos.find((x) => x.id === editarId);
    setEditarId(null);
    if (!d) return;
    setEditId(d.id);
    setFecha(d.fecha);
    setNotas(d.notas || "");
    setRepMin(String(d.repMin || 8));
    setRepMax(String(d.repMax || 12));
    if (nombresCatalogo(datos).includes(d.maquina)) {
      setMaquina(d.maquina);
      setOtro("");
    } else {
      setMaquina("OTRA");
      setOtro(d.maquina);
    }
    ponerMusculo(d.muscle || grupoDe(d.maquina));
    setFilas(d.sets.map((s) => fila(s.peso, s.reps, s.rir == null ? "" : s.rir, true)));
    setAbierto(true);
    setTimeout(() => det.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editarId]);

  async function guardar() {
    if (!fecha || !nombre) return ui.toast("Elige una fecha y un ejercicio", "err");
    if (!FECHA_RE.test(fecha)) return ui.toast("La fecha no es válida", "err");
    const val = (x: string) => {
      const r = x.replace(",", ".").trim();
      return r === "" ? null : Number(r);
    };
    const leidas = filas.map((f) => ({ peso: val(f.peso), reps: val(f.reps), rir: val(f.rir), hecha: f.hecha }));
    const marcadas = leidas.filter((s) => s.hecha);
    const elegidas = marcadas.length ? marcadas : leidas.filter((s) => s.peso !== null && s.reps !== null);
    const min = Number(repMin),
      max = Number(repMax);
    if (!elegidas.length || elegidas.some((s) => !Number.isFinite(s.peso) || s.peso! < 0 || !Number.isInteger(s.reps) || s.reps! < 1 || (s.rir !== null && (!Number.isInteger(s.rir) || s.rir < 0 || s.rir > 10))))
      return ui.toast("Marca como hechas las series completadas y revisa peso y repeticiones (RIR entre 0 y 10).", "err");
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min) return ui.toast("El rango de repeticiones no es válido", "err");
    if (!marcadas.length && !(await ui.confirmar("Ninguna serie marcada", "No has marcado ninguna serie como hecha. Se guardarán todas las que tienen peso y repeticiones, incluidas las precargadas. ¿Las hiciste todas?", { ok: "Guardar todas" }))) return;
    const sets = elegidas.map((s) => ({ peso: s.peso!, reps: s.reps!, rir: s.rir }));
    const d = { fecha, maquina: nombre, muscle: musculo || grupoDe(nombre), repMin: min, repMax: max, sets, notas: notas.trim() };
    const rec = hayRecord(datos.filter((x) => x.id !== editId), nombre, sets, fecha);
    const ahora = new Date().toISOString();
    if (editId !== null) {
      const previo = datos.find((x) => x.id === editId);
      const nuevo = previo && limpiarRegistro({ ...previo, ...d, updatedAt: ahora });
      if (nuevo) setDatos(datos.map((x) => (x.id === editId ? nuevo : x)));
    } else {
      const nuevo = limpiarRegistro({ id: nuevoId("e"), ...d, updatedAt: ahora });
      if (nuevo) setDatos([...datos, nuevo]);
    }
    limpiar();
    if (rec) vibrar([40, 60, 40]);
    ui.toast(rec ? "Entrenamiento guardado. ¡Nuevo récord en " + nombre + "!" : "Entrenamiento guardado");
  }

  const cambiarFila = (k: number, p: Partial<FilaForm>) => setFilas((fs) => fs.map((f) => (f.k === k ? { ...f, ...p } : f)));
  return (
    <details className="card" ref={det} open={abierto} onToggle={(e) => setAbierto((e.target as HTMLDetailsElement).open)}>
      <summary style={{ cursor: "pointer", fontWeight: 800, fontSize: "var(--fs-4)", listStyle: "none", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <span>{editId ? "Editar entrenamiento" : "Registrar un ejercicio suelto"}</span>
        <Ic n="chev-d" style={{ color: "var(--muted)" }} />
      </summary>
      <div style={{ marginTop: 14 }}>
        <div className="notice">Para ejercicios que no están en tu rutina. Pulsa «Hecha» en cada serie que completes: solo esas se guardan.</div>
        <div className="field"><label htmlFor="fecha">Fecha</label><input type="date" id="fecha" value={fecha} onChange={(e) => setFecha(e.target.value)} /></div>
        <div className="field">
          <label>Ejercicio</label>
          <EjercicioPicker valor={maquina} grupos={gruposCatalogo(datos)} onChange={elegir} />
        </div>
        <VideoTecnica nombre={custom ? (otro.trim().length > 2 ? otro.trim() : "") : maquina} />
        <div>{nombre && (!custom || nombre.length > 2) && <UltimaVez datos={datos} nombre={nombre} excluirId={editId} />}</div>
        {custom && (
          <div className="field">
            <label htmlFor="otroEjercicio">Nombre del ejercicio</label>
            <input id="otroEjercicio" placeholder="Nombre del ejercicio" maxLength={80} value={otro} onChange={(e) => { setOtro(e.target.value); if (grupoConocido(e.target.value.trim())) ponerMusculo(grupoDe(e.target.value.trim())); }} />
          </div>
        )}
        <div className="field">
          <label htmlFor="musculo">Grupo muscular</label>
          <select id="musculo" value={musculo} onChange={(e) => setMusculo(e.target.value)}>{MUSCULOS.map((m) => <option key={m}>{m}</option>)}</select>
        </div>
        <div className="field">
          <label>Objetivo de repeticiones por serie</label>
          <div className="grid two" style={{ gap: 10 }}>
            <input type="number" min={1} max={100} value={repMin} onChange={(e) => setRepMin(e.target.value)} placeholder="Mínimo" aria-label="Repeticiones mínimas" />
            <input type="number" min={1} max={100} value={repMax} onChange={(e) => setRepMax(e.target.value)} placeholder="Máximo" aria-label="Repeticiones máximas" />
          </div>
        </div>
        <h3 className="section-title">Series</h3>
        <div>
          {filas.map((f, i) => (
            <SetRow
              key={f.k}
              n={i + 1}
              peso={f.peso}
              reps={f.reps}
              rir={f.rir}
              hecha={f.hecha}
              just={f.just}
              onChange={(campo, valor) => cambiarFila(f.k, { [campo]: valor })}
              onCheck={() => { cambiarFila(f.k, { hecha: !f.hecha, just: !f.hecha }); if (!f.hecha) timer.iniciarDescanso(); }}
              onRemove={() => (filas.length > 1 ? setFilas((fs) => fs.filter((x) => x.k !== f.k)) : ui.toast("Deja al menos una serie", "err"))}
            />
          ))}
        </div>
        <div className="form-actions">
          <button className="btn secondary" type="button" onClick={() => setFilas((fs) => { const u = fs[fs.length - 1]; return [...fs, fila(u?.peso, u?.reps, u?.rir)]; })}><Ic n="plus" />Añadir serie</button>
          <button className="btn secondary" type="button" onClick={() => { const u = ultimaDe(nombre, editId); if (u) { precargar(u); ui.toast("Valores de la última sesión cargados"); } else ui.toast("Aún no hay sesiones previas de este ejercicio", "err"); }}><Ic n="undo" />Repetir la anterior</button>
        </div>
        <div className="field" style={{ marginTop: 16 }}><label htmlFor="notas">Notas (opcional)</label><input id="notas" placeholder="Ej: buena técnica, cansancio…" maxLength={200} value={notas} onChange={(e) => setNotas(e.target.value)} /></div>
        <div className="form-actions">
          <button className="btn green" type="button" onClick={guardar}><Ic n="save" />{editId ? "Guardar cambios" : "Guardar entrenamiento"}</button>
          {editId && <button className="btn secondary" type="button" onClick={limpiar}>Cancelar edición</button>}
        </div>
      </div>
    </details>
  );
}
