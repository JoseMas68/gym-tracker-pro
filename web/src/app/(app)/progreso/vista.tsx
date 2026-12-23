"use client";
import Link from "next/link";
import { Grafica, configLinea } from "@/components/grafica";
import { Ic } from "@/components/icons";
import { EjercicioPicker } from "@/components/pickers";
import { useGym } from "@/components/store";
import { recomendacion } from "@/lib/gym/analisis";
import { ejercicios, estimarRM, fmt, fmtFecha, hoyISO, mismoEjercicio, obtenerPR, ordenarDesc, pl, sesionesEjercicio } from "@/lib/gym/core";
import { OBJETIVO_SERIES, progresoMuscular, type Tendencia } from "@/lib/gym/efectivas";
import type { Ajustes } from "@/lib/gym/estado";
import { fuerzaRelativa } from "@/lib/gym/medidas";

const TXT: Record<Tendencia, string> = { sube: "Sube", igual: "Se mantiene", baja: "Baja", "sin-datos": "Sin datos" };
const CLS: Record<Tendencia, string> = { sube: "up", igual: "eq", baja: "down", "sin-datos": "eq" };

export default function PaginaProgreso() {
  const { datos, cat, medidas, ajustes, setAjustes, ejProgreso, setEjProgreso } = useGym();
  const hoy = hoyISO();
  const nombres = ejercicios(datos);
  const nombre = nombres.find((n) => mismoEjercicio(n, ejProgreso)) || ordenarDesc(datos)[0]?.maquina || "";
  const ses = nombre ? sesionesEjercicio(datos, nombre) : [];
  const rms = ses.map((d) => Math.max(...d.sets.map((s) => estimarRM(s.peso, s.reps))));
  const rec = nombre ? recomendacion(datos, nombre, ajustes.aiLevel, ajustes.trainingIntensity) : null;
  const ult = ses[ses.length - 1];
  const rel = nombre ? fuerzaRelativa(cat, datos, medidas, nombre, hoy) : null;
  const musculos = progresoMuscular(cat, datos, hoy);
  const prs = [...obtenerPR(datos)].sort((a, b) => (b.fechaRM || "").localeCompare(a.fechaRM || ""));
  const dif = rms.length > 1 ? rms[rms.length - 1] - rms[0] : 0;
  const elegir = (n: string) => {
    setEjProgreso(n);
    document.getElementById("evolucion")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section className="page active">
      <h1 className="page-title">Progreso</h1>
      <div className="card">
        <h2 className="section-title">¿Estás progresando?</h2>
        <p className="muted small-text intro">Fuerza: tu mejor 1RM estimado de los últimos 28 días frente a los 28 anteriores. Series: media semanal de series efectivas en las últimas 4 semanas completas.</p>
        {musculos.length ? (
          <ul className="prog">
            {musculos.map((m) => (
              <li key={m.musculo}>
                <b>{m.musculo}</b>
                <span className={"delta " + CLS[m.tendencia]}>{TXT[m.tendencia]}{m.cambio !== null && m.tendencia !== "igual" ? " " + fmt(Math.abs(m.cambio * 100)) + " %" : ""}</span>
                <span className={"prog-series" + (m.series < OBJETIVO_SERIES.min || m.series > OBJETIVO_SERIES.max ? " fuera" : "")}>{fmt(m.series)} series/sem.</span>
                <small>{m.consejo}</small>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty">Con un par de semanas de entrenos podrás ver aquí si cada músculo avanza.</div>
        )}
      </div>
      <div className="card" id="evolucion">
        <h2 className="section-title">Fuerza por ejercicio</h2>
        <div className="field">
          <label htmlFor="ejercicioProgreso">Ejercicio</label>
          <EjercicioPicker id="ejercicioProgreso" valor={nombre} grupos={[{ titulo: "Con registros", items: nombres }]} onChange={setEjProgreso} otra={false} />
        </div>
        {ses.length > 0 && (
          <p className="grafica-resumen">
            <b>{fmt(rms[rms.length - 1])} kg</b> de 1RM estimado en la última sesión
            {Math.abs(dif) >= 0.5 && <span className={dif > 0 ? "up" : "down"}> · {(dif > 0 ? "+" : "−") + fmt(Math.abs(dif))} kg desde la primera</span>}
          </p>
        )}
        <div className="chart-wrap">
          <Grafica titulo={"Evolución del 1RM estimado de " + nombre + " en " + pl(ses.length, "sesión", "sesiones")} deps={[datos, nombre]} vacio="Aún no hay registros." construir={(c, ctx) => (ses.length ? configLinea(c, ctx, ses.map((d) => fmtFecha(d.fecha)), rms.map((r) => Math.round(r * 10) / 10), c.primary, "kg de 1RM estimado") : null)} />
        </div>
        {nombre && (
          <p className="relativa">
            <Ic n="scale" />
            {rel ? (
              <span>Mueves <b>{rel.veces.toLocaleString("es-ES", { maximumFractionDigits: 2 })} veces tu peso</b>{cat.de(nombre)?.corporal ? ", contando tu cuerpo" : ""}.{rel.antes !== null && " Hace dos o tres meses eran " + rel.antes.toLocaleString("es-ES", { maximumFractionDigits: 2 }) + "."}</span>
            ) : (
              <span><Link href="/cuerpo">Anota tu peso corporal</Link> para ver tu fuerza en relación con él.</span>
            )}
          </p>
        )}
        {rec && (
          <div className="recommendation">
            <h3>Próximo objetivo: {rec.objetivo.charAt(0).toLowerCase() + rec.objetivo.slice(1)}</h3>
            <p>{rec.texto}</p>
            {rec.comparacion && <p>{rec.comparacion}</p>}
            {rec.extra.map((x) => <p key={x}>{x}</p>)}
          </div>
        )}
        <details className="semana">
          <summary>Ajustar las recomendaciones</summary>
          <div className="grid two">
            <div className="field">
              <label htmlFor="aiLevel">Detalle</label>
              <select id="aiLevel" value={ajustes.aiLevel} onChange={(e) => setAjustes({ aiLevel: e.target.value as Ajustes["aiLevel"] })}>
                <option value="basico">Básico: solo el próximo objetivo</option>
                <option value="avanzado">Avanzado: añade series efectivas y tendencia</option>
                <option value="experto">Experto: añade tu 1RM y el peso para 5 repeticiones</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="trainingIntensity">Cómo prefieres entrenar</label>
              <select id="trainingIntensity" value={ajustes.trainingIntensity} onChange={(e) => setAjustes({ trainingIntensity: e.target.value as Ajustes["trainingIntensity"] })}>
                <option value="hiit">Cerca del fallo: subir peso antes</option>
                <option value="moderada">Equilibrado</option>
                <option value="baja">Más series, menos esfuerzo en cada una</option>
              </select>
            </div>
          </div>
        </details>
        {ult && (
          <>
            <h3 className="section-title" style={{ marginTop: 22 }}>Última sesión, {fmtFecha(ult.fecha)}</h3>
            <ol className="ult-series">
              {ult.sets.map((s, i) => <li key={i}>{fmt(s.peso)} kg × {s.reps}<small>{s.rir === null ? "sin RIR" : "RIR " + s.rir}</small></li>)}
            </ol>
          </>
        )}
      </div>
      <div className="card">
        <h2 className="section-title">Récords personales</h2>
        {prs.length ? (
          <div className="exlist dos">
            {prs.map((p) => (
              <button type="button" key={p.nombre} onClick={() => elegir(p.nombre)}>
                <span className="ico"><Ic n="trophy" /></span>
                <span className="txt"><b>{p.nombre}</b><small>{fmt(p.mejorPeso)} kg · 1RM estimado {fmt(p.mejorRM)} kg{p.fechaRM ? " · " + fmtFecha(p.fechaRM) : ""}</small></span>
              </button>
            ))}
          </div>
        ) : (
          <div className="empty">Aún no hay récords.</div>
        )}
      </div>
    </section>
  );
}
