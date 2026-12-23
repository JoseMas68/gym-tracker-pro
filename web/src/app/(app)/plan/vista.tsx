"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { DireccionMcp } from "@/components/conexion-ia";
import { Ic } from "@/components/icons";
import { useGym } from "@/components/store";
import { useUI } from "@/components/ui";
import { fmtFecha, hoyISO, isoLocal, lunesDe, nuevoId, pl, sumarDias } from "@/lib/gym/core";
import { cumplimiento, diasSustituidos, fechaValida, revisarPlan, type DiaPlan, type EstadoDia, type Plan } from "@/lib/gym/plan";
import type { EjercicioRutina } from "@/lib/gym/rutinas";
import { agruparSesiones } from "@/lib/gym/sesiones";

const TXT: Record<EstadoDia, string> = { hecho: "Hecho", hoy: "Toca hoy", pendiente: "Pendiente", saltado: "Sin hacer" };
const ICONO: Record<EstadoDia, string> = { hecho: "check", hoy: "dumbbell", pendiente: "dumbbell", saltado: "minus" };
const largo = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });

function Ejercicios({ xs }: { xs: EjercicioRutina[] }) {
  return (
    <ul className="lista-ej">
      {xs.map((e, i) => <li key={i}><b>{e.maquina}</b><span>{e.series} × {e.repMin === e.repMax ? e.repMin : e.repMin + "-" + e.repMax}{e.rir !== undefined && " · RIR " + e.rir}</span></li>)}
    </ul>
  );
}

function Borrador({ p, calendario }: { p: Plan; calendario: Plan | null }) {
  const { cat, datos, rutinas, setRutinas, plan } = useGym();
  const ui = useUI();
  const [ocupado, setOcupado] = useState(false);
  const hoy = hoyISO();
  const avisos = useMemo(() => revisarPlan(cat, datos, p, hoy), [cat, datos, p, hoy]);
  const esMes = p.tipo === "mes",
    caducado = esMes && p.dias.every((d) => d.fecha < hoy);
  const con = async (fn: () => Promise<void>) => {
    setOcupado(true);
    await fn();
    setOcupado(false);
  };
  const activar = () => con(async () => {
    if (!esMes) {
      if (!(await plan.descartar(p.id))) return; // primero sale de borradores: si falla la red no se duplica
      setRutinas([...rutinas, { id: nuevoId("r"), nombre: p.dias[0].nombre, ejercicios: p.dias[0].ejercicios }]);
      return ui.toast("Añadida a tus rutinas");
    }
    const n = diasSustituidos(calendario, p, hoy);
    if (n && !(await ui.confirmar("Activar «" + p.nombre + "»", "Sustituye " + pl(n, "entreno que tenías previsto", "entrenos que tenías previstos") + " entre el " + fmtFecha(p.desde) + " y el " + fmtFecha(p.hasta) + ". Lo que ya has entrenado no se toca.", { ok: "Activar" }))) return;
    if (await plan.activar(p.id)) ui.toast("Plan activado");
  });
  const descartar = () => con(async () => {
    if (!(await ui.confirmar("Descartar propuesta", "Se eliminará «" + p.nombre + "». Tendrías que pedírsela otra vez a tu asistente.", { ok: "Descartar", peligro: true }))) return;
    if (await plan.descartar(p.id)) ui.toast("Propuesta descartada");
  });
  const semanas = new Map<string, DiaPlan[]>();
  if (esMes) p.dias.forEach((d) => semanas.set(lunesDe(d.fecha), [...(semanas.get(lunesDe(d.fecha)) ?? []), d]));
  return (
    <div className="card borrador">
      <h2 className="section-title">{p.nombre}</h2>
      <p className="muted small-text" style={{ marginTop: -6 }}>Propuesta sin activar · {esMes ? "del " + fmtFecha(p.desde) + " al " + fmtFecha(p.hasta) + " · " + pl(p.dias.length, "entreno", "entrenos") : "rutina de " + pl(p.dias[0].ejercicios.length, "ejercicio", "ejercicios")}</p>
      {p.nota && <p className="nota">{p.nota}</p>}
      {avisos.length > 0 && <div className="revisar"><b>Para revisar</b><ul>{avisos.map((a) => <li key={a}>{a}</li>)}</ul></div>}
      {esMes ? [...semanas].map(([l, ds]) => (
        <details key={l}>
          <summary>Semana del {fmtFecha(l)} <span>{pl(ds.length, "entreno", "entrenos")}{ds.some((d) => d.descarga) && " · descarga"}</span><Ic n="chev-d" /></summary>
          {ds.map((d) => <div key={d.fecha} style={{ marginBottom: 14 }}><b>{d.nombre}</b> <span className="muted small-text">{largo(d.fecha)}</span>{d.nota && <p className="small-text">{d.nota}</p>}<Ejercicios xs={d.ejercicios} /></div>)}
        </details>
      )) : <Ejercicios xs={p.dias[0].ejercicios} />}
      {caducado && <p className="campo-err">Todas sus fechas han pasado: ya no se puede activar.</p>}
      <div className="form-actions">
        <button type="button" className="btn" disabled={ocupado || caducado} onClick={activar}>{esMes ? "Activar plan" : "Añadir a mis rutinas"}</button>
        <button type="button" className="btn secondary" disabled={ocupado} onClick={descartar}>Descartar</button>
      </div>
    </div>
  );
}

function Calendario({ p }: { p: Plan }) {
  const { datos, sesion, empezarDia, plan } = useGym();
  const ui = useUI();
  const router = useRouter();
  const hoy = hoyISO();
  const estados = useMemo(() => cumplimiento(p, agruparSesiones(datos), hoy), [p, datos, hoy]);
  const proximo = p.dias.find((d) => d.fecha >= hoy && estados[d.fecha] !== "hecho") ?? p.dias[p.dias.length - 1];
  const [elegido, setElegido] = useState("");
  const [mes, setMes] = useState(proximo.fecha.slice(0, 7));
  const dia = p.dias.find((d) => d.fecha === elegido) ?? p.dias.find((d) => d.fecha === proximo.fecha)!;
  const estado = estados[dia.fecha];
  const primero = mes + "-01",
    ini = lunesDe(primero);
  const salta = (n: number) => {
    const d = new Date(primero + "T00:00:00");
    d.setMonth(d.getMonth() + n);
    return isoLocal(d).slice(0, 7);
  };
  // Semanas enteras hasta cubrir el mes
  const celdas: string[] = [];
  for (let f = ini; f.slice(0, 7) <= mes || celdas.length % 7; f = sumarDias(f, 1)) celdas.push(f);
  const delMes = p.dias.filter((d) => d.fecha.startsWith(mes)),
    hechos = delMes.filter((d) => estados[d.fecha] === "hecho").length;

  async function mover() {
    const r = await ui.abrirModal({ titulo: "Mover " + dia.nombre, mensaje: "Si ese día ya tiene entreno, se intercambian.", campos: [{ id: "f", label: "Nuevo día", tipo: "date", valor: dia.fecha < hoy ? hoy : dia.fecha }], botones: [{ texto: "Cancelar", valor: "no", clase: "secondary" }, { texto: "Mover", valor: "si" }] });
    if (r?.boton !== "si" || r.valores.f === dia.fecha) return;
    if (!fechaValida(r.valores.f) || r.valores.f < hoy) return ui.toast("Elige un día de hoy en adelante", "err");
    if (await plan.mover(dia.fecha, r.valores.f)) {
      setElegido(r.valores.f);
      setMes(r.valores.f.slice(0, 7));
      ui.toast("Entreno movido al " + fmtFecha(r.valores.f));
    }
  }
  async function quitar() {
    if (!(await ui.confirmar("Quitar del plan", "Se quitará «" + dia.nombre + "» del " + fmtFecha(dia.fecha) + ". Tu historial no se toca.", { ok: "Quitar", peligro: true }))) return;
    if (await plan.mover(dia.fecha, null)) {
      setElegido("");
      ui.toast("Entreno quitado del plan");
    }
  }
  return (
    <div className="card">
      <div className="cal-cab">
        <button type="button" className="icon-btn" aria-label="Mes anterior" onClick={() => setMes(salta(-1))}><Ic n="chev-r" style={{ transform: "rotate(180deg)" }} /></button>
        <h2 className="section-title" aria-live="polite">{new Date(primero + "T00:00:00").toLocaleDateString("es-ES", { month: "long", year: "numeric" })}</h2>
        <button type="button" className="icon-btn" aria-label="Mes siguiente" onClick={() => setMes(salta(1))}><Ic n="chev-r" /></button>
      </div>
      <div className="cal">
        {["L", "M", "X", "J", "V", "S", "D"].map((d) => <span className="dow" key={d} aria-hidden="true">{d}</span>)}
        {celdas.map((f) => {
          const d = p.dias.find((x) => x.fecha === f);
          if (f.slice(0, 7) !== mes) return <span key={f} />;
          const cls = "celda" + (f === hoy ? " hoy" : "");
          return d ? (
            <button type="button" key={f} className={cls + " " + estados[f]} aria-pressed={dia.fecha === f} aria-label={largo(f) + ": " + d.nombre + ", " + TXT[estados[f]].toLowerCase()} onClick={() => setElegido(f)}>
              {Number(f.slice(8))}<Ic n={ICONO[estados[f]]} /><small>{d.nombre}</small>
            </button>
          ) : (
            <span key={f} className={cls}>{Number(f.slice(8))}</span>
          );
        })}
      </div>
      <p className="muted small-text" style={{ marginTop: 12 }}>{delMes.length ? hechos + " de " + pl(delMes.length, "entreno hecho", "entrenos hechos") + " este mes" : "No hay entrenos previstos este mes"}</p>
      <div className="dia-det">
        <h3>{dia.nombre}</h3>
        <p className="small-text" style={{ margin: "4px 0 0" }}><span className={"dia-estado " + estado}>{TXT[estado]}</span> · {largo(dia.fecha)}{dia.descarga && " · descarga"}</p>
        {dia.nota && <p className="small-text">{dia.nota}</p>}
        <Ejercicios xs={dia.ejercicios} />
        {estado !== "hecho" && (
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => { if (!sesion) empezarDia(dia); router.push("/entrenamiento"); }}><Ic n="play" />{sesion ? "Continuar entreno en curso" : estado === "hoy" ? "Empezar entreno" : "Hacerlo hoy"}</button>
            <button type="button" className="btn secondary" onClick={mover}>Mover</button>
            <button type="button" className="btn ghost peligro" onClick={quitar}>Quitar</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function PaginaPlan() {
  const { planes } = useGym();
  const calendario = planes.find((p) => p.estado === "activo") ?? null,
    borradores = planes.filter((p) => p.estado === "borrador");
  return (
    <section className="page active">
      <h1 className="page-title">Plan</h1>
      {borradores.map((p) => <Borrador key={p.id} p={p} calendario={calendario} />)}
      {calendario && <Calendario p={calendario} />}
      {!planes.length && (
        <div className="card">
          <h2 className="section-title">Pídele el mes a tu asistente de IA</h2>
          <p>Conecta tu asistente (Claude o ChatGPT) y dile algo como «quiero entrenar 4 días por semana, prepárame el mes». Mirará tus entrenos y te dejará aquí una propuesta para que la revises.</p>
          <DireccionMcp />
          <p className="ayuda">Pega la dirección en Claude (Conectores → Añadir conector personalizado) o en ChatGPT (chatgpt.com/plugins → + → servidor MCP personalizado). Sin asistente, la app funciona igual con tus rutinas.</p>
        </div>
      )}
    </section>
  );
}
