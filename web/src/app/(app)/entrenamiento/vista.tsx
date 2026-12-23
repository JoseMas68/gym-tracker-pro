"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FormRegistro } from "@/components/form-registro";
import { Ic } from "@/components/icons";
import { RutinaPicker } from "@/components/pickers";
import { SetRow, UltimaVez, type Campo } from "@/components/series";
import { useGym } from "@/components/store";
import { DescansoAnclado, useTimer } from "@/components/timer";
import { Dialogo, useUI, vibrar } from "@/components/ui";
import { VideoTecnica } from "@/components/video";
import { fmt, fmtFecha, grupoDe, hoyISO, limpiarRegistro, num, nuevoId, pl, ultimaEjecucion, type Registro } from "@/lib/gym/core";
import { completarFila, detectarRecordSerie, estaEstancado, proximoEjercicioPendiente, resumenRutina, resumirSesion, semanaActual, seriesHechas, type Fila, type ResumenSesion, type Sesion } from "@/lib/gym/rutinas";

export default function PaginaEntrenamiento() {
  const { sesion } = useGym();
  const [resumen, setResumen] = useState<ResumenSesion | null>(null);
  return (
    <section className="page active">
      <h1 className="page-title">Entrenamiento</h1>
      {sesion ? <EntrenoEnCurso sesion={sesion} alTerminar={setResumen} /> : <EmpezarEntreno />}
      {!sesion && <RegistroManual />}
      {resumen && <Resumen r={resumen} cerrar={() => setResumen(null)} />}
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
        <label htmlFor="rutinaEjecutar">Rutina</label>
        <RutinaPicker id="rutinaEjecutar" rutinas={rutinas} activa={r} onChange={elegirRutina} />
      </div>
      <div className="muted small-text">{r && resumenRutina(r)}</div>
      <div className="stack" style={{ marginTop: 14 }}>
        <button className="btn block" type="button" onClick={() => (!r || !r.ejercicios.length ? ui.toast("La rutina está vacía", "err") : empezarEntrenoDe(r))}><Ic n="play" />Empezar entreno</button>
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

/** Cierre del entreno: qué has hecho y cómo queda frente a la última vez que hiciste esta rutina. */
function Resumen({ r, cerrar }: { r: ResumenSesion; cerrar: () => void }) {
  const a = r.anterior;
  const dif = a && a.volumen ? Math.round((r.volumen / a.volumen - 1) * 100) : null;
  return (
    <Dialogo titulo={r.records.length ? "Entreno terminado, con " + pl(r.records.length, "récord", "récords") : "Entreno terminado"} cerrar={cerrar}>
      <p>{r.nombre} · {r.minutos} min</p>
      <dl className="resumen">
        <div><dt>Ejercicios</dt><dd>{r.ejercicios}</dd></div>
        <div><dt>Series efectivas</dt><dd>{r.efectivas}<small> de {r.series}</small></dd></div>
        <div><dt>Volumen</dt><dd>{fmt(r.volumen)}<small> kg</small></dd></div>
      </dl>
      {r.records.length > 0 && (
        <ul className="resumen-pr">{r.records.map((n) => <li key={n}><Ic n="trophy" />{n}</li>)}</ul>
      )}
      <p>
        {a
          ? "La última vez (" + fmtFecha(a.fecha) + ") hiciste " + pl(a.efectivas, "serie efectiva", "series efectivas") + " y " + fmt(a.volumen) + " kg" + (dif === null ? "." : dif === 0 ? ": el mismo volumen." : ": hoy, un " + Math.abs(dif) + " % " + (dif > 0 ? "más" : "menos") + " de volumen.")
          : "Es la primera vez que guardas esta rutina: la próxima tendrás con qué comparar."}
      </p>
      <div className="actions">
        <Link className="btn secondary" href="/historial">Ver en Historial</Link>
        <button type="button" className="btn" data-foco="" onClick={cerrar}>Listo</button>
      </div>
    </Dialogo>
  );
}

function EntrenoEnCurso({ sesion, alTerminar }: { sesion: Sesion; alTerminar: (r: ResumenSesion) => void }) {
  const { datos, setDatos, setSesion, cat, ajustes, setAjustes } = useGym();
  const ui = useUI();
  const timer = useTimer();
  const [ultima, setUltima] = useState<{ ei: number; si: number } | null>(null);
  const [error, setError] = useState<{ ei: number; si: number; txt: string } | null>(null);
  const activo = typeof sesion.activo !== "number" || sesion.activo >= sesion.ejercicios.length ? 0 : sesion.activo;
  const sem = semanaActual();
  const hechas = sesion.ejercicios.reduce((a, e) => a + seriesHechas(e), 0);
  const total = sesion.ejercicios.reduce((a, e) => a + e.filas.length, 0);

  // «Deshacer» puede pulsarse después de otros cambios: repone la serie sobre el entreno tal y como esté entonces.
  const reponer = useRef<(ei: number, si: number, f: Fila) => void>(() => {});
  useEffect(() => {
    reponer.current = (ei, si, f) => cambiar((s) => { s.ejercicios[ei]?.filas.splice(si, 0, f); });
  });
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
      setError({ ei, si, txt: "Pon el peso (0 si es solo tu cuerpo) y las repeticiones." });
      return setSesion(s);
    }
    setError(null);
    f.hecha = true;
    delete f.sug;
    const pr = detectarRecordSerie(datos, e, si);
    if (pr) {
      f.pr = pr;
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
      delete f.sug;
      n++;
      const pr = detectarRecordSerie(datos, e, si);
      if (pr) f.pr = pr;
    });
    if (!n) {
      setError({ ei, si: e.filas.findIndex((f) => !f.hecha), txt: "Pon el peso y las repeticiones de las series pendientes." });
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
  function quitarSerie(ei: number, si: number) {
    if (sesion.ejercicios[ei].filas.length < 2) return ui.toast("Deja al menos una serie. Si no vas a hacer el ejercicio, no marques ninguna.", "err");
    const quitada = sesion.ejercicios[ei].filas[si];
    cambiar((s) => { s.ejercicios[ei].filas.splice(si, 1); });
    setUltima(null);
    setError(null);
    ui.toast("Serie " + (si + 1) + " quitada", "ok", { accion: "Deshacer", tiempo: 6000, onClick: () => reponer.current(ei, si, quitada) });
  }
  async function finalizar() {
    if (!hechas) return ui.toast("No has marcado ninguna serie como hecha", "err");
    if (hechas < total && !(await ui.confirmar("Series sin marcar", (total - hechas === 1 ? "Queda 1 serie sin marcar." : "Quedan " + (total - hechas) + " series sin marcar.") + " Solo se guardan las que hayas marcado como hechas.", { ok: "Guardar lo hecho", cancelar: "Seguir" }))) return;
    const records: string[] = [];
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
      if (ok.some((f) => f.pr)) records.push(e.maquina);
    });
    if (!nuevos.length) return ui.toast("No hay series válidas para guardar", "err");
    const minutos = Math.max(1, Math.round((Date.now() - (sesion.inicio || Date.now())) / 60000));
    setDatos([...datos, ...nuevos]);
    setSesion(null);
    timer.ocultar();
    if (records.length) vibrar([60, 60, 60, 60, 120]);
    alTerminar(resumirSesion(datos, nuevos, { nombre: sesion.nombre, minutos, records }));
  }
  async function cancelar() {
    if (!(await ui.confirmar("Descartar entreno", "No se guardará nada de este entreno.", { ok: "Descartar", peligro: true, cancelar: "Seguir entrenando" }))) return;
    setSesion(null);
    timer.ocultar();
    ui.toast("Entreno descartado");
  }
  const verVideo = (nombre: string) => void ui.abrirModal({ titulo: "Técnica", contenido: <VideoTecnica nombre={nombre} />, botones: [{ texto: "Cerrar", valor: "ok", clase: "secondary" }] });

  return (
    <div className="card sesion">
      <div className="session-bar">
        <div className="session-fila">
          <div className="grow"><h2>{sesion.nombre}</h2><small>{hechas} de {pl(total, "serie", "series")}</small></div>
          <Reloj inicio={sesion.inicio} />
          <button className={"btn small" + (hechas < total ? " secondary" : "")} type="button" onClick={finalizar}>Finalizar</button>
        </div>
        <div className="session-prog" aria-hidden="true"><i style={{ width: (total ? Math.round((hechas / total) * 100) : 0) + "%" }} /></div>
        <DescansoAnclado />
      </div>
      {ajustes.periodizar && (
        <details className="semana">
          <summary>{sesion.tipoSemana === "descarga" ? "Semana de descarga: peso −10 %, RIR 4" : "Semana de carga " + sem.numero + " de 3: RIR 2"}</summary>
          <p>El plan va en ciclos de cuatro semanas: tres de carga y una más ligera para recuperar. El RIR son las repeticiones que podrías haber hecho de más. Las series sugeridas ya lo tienen en cuenta.</p>
          <button type="button" className="btn small secondary" onClick={() => { setAjustes({ periodizar: false }); ui.toast("Ciclos desactivados. Puedes volver a activarlos en Herramientas."); }}>No usar ciclos</button>
        </details>
      )}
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
                  <b>{e.maquina}<span className="target">{e.repMin}-{e.repMax} reps{e.rir !== undefined && " · RIR " + e.rir}</span></b>
                  <small>{e.musculo || grupoDe(e.maquina)} · {h} de {pl(t, "serie", "series")}{estaEstancado(datos, e.maquina) && <span className="badge-warn">sin avances en 3 sesiones</span>}</small>
                </div>
                <span className="dots" aria-hidden="true">{e.filas.slice(0, 8).map((f, i) => <i key={i} className={f.hecha ? "on" : ""} />)}</span>
                <span className="ex-chev"><Ic n="chev-r" /></span>
              </button>
              {abierto && (
                <div className="ex-body">
                  <UltimaVez datos={datos} nombre={e.maquina} />
                  {e.filas.some((f) => f.sug && !f.hecha) && <p className="nota-sug">En cursiva, lo que te sugiere la app. Cámbialo si hiciste otra cosa.</p>}
                  <div className="sets">{e.filas.map((f, si) => {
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
                        ph={{ peso: ref ? ref.peso : "", reps: ref ? ref.reps : "", rir: "–" }}
                        sugerida={f.sug}
                        paso={cat.de(e.maquina)?.paso}
                        error={error && error.ei === ei && error.si === si ? error.txt : undefined}
                        onChange={(campo: Campo, valor) => { setError(null); cambiar((s) => { const x = s.ejercicios[ei].filas[si]; x[campo] = valor; if (campo !== "rir") delete x.sug; }, false); }}
                        onCheck={() => marcarFila(ei, si)}
                        onRemove={() => quitarSerie(ei, si)}
                      />
                    );
                  })}</div>
                  <div className="ex-actions">
                    <button type="button" className="btn secondary" onClick={() => cambiar((s) => { const fl = s.ejercicios[ei].filas, u = fl[fl.length - 1] || { peso: "", reps: "" }; fl.push({ peso: u.peso, reps: u.reps, rir: "", hecha: false, ...(u.peso !== "" && { sug: true }) }); })}><Ic n="plus" />Serie</button>
                    <button type="button" className="btn secondary" onClick={() => marcarTodas(ei)}><Ic n="check" />Marcar todas</button>
                    <button type="button" className="btn secondary" aria-label={"Ver técnica de " + e.maquina} onClick={() => verVideo(e.maquina)}><Ic n="video" /></button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="stack" style={{ marginTop: 8 }}>
        <button className="btn block" type="button" onClick={finalizar}><Ic n="save" />Finalizar y guardar</button>
        <button className="btn secondary block" type="button" onClick={cancelar}>Descartar entreno</button>
      </div>
    </div>
  );
}

// ---------- Registro manual de un ejercicio ----------
function RegistroManual() {
  return (
    <details className="card plegable">
      <summary><span>Registrar un ejercicio suelto</span><Ic n="chev-d" /></summary>
      <p className="muted small-text">Para ejercicios que no están en tu rutina. Solo se guardan las series que marques como hechas.</p>
      <FormRegistro />
    </details>
  );
}
