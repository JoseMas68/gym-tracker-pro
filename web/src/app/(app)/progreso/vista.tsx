"use client";
import { useEffect } from "react";
import { Grafica, configLinea, opcionesEjes } from "@/components/grafica";
import { Ic } from "@/components/icons";
import { useGym } from "@/components/store";
import { ejercicios, fmt, fmtFecha, obtenerPR, ordenarDesc, sesionesEjercicio, ultimaEjecucion, volumen } from "@/lib/gym/core";
import { recomendacion } from "@/lib/gym/analisis";

export default function PaginaProgreso() {
  const { datos, ajustes, ejProgreso, setEjProgreso } = useGym();
  const nombres = ejercicios(datos);
  const nombre = nombres.includes(ejProgreso) ? ejProgreso : ordenarDesc(datos)[0]?.maquina || nombres[0] || "";
  useEffect(() => {
    if (nombre !== ejProgreso) setEjProgreso(nombre);
  }, [nombre, ejProgreso, setEjProgreso]);

  const ses = nombre ? sesionesEjercicio(datos, nombre) : [];
  const maximos = ses.map((d) => Math.max(...d.sets.map((s) => s.peso)));
  let resumen = null;
  if (ses.length) {
    const mejorSet = [...ses[ses.length - 1].sets].sort((a, b) => b.peso - a.peso || b.reps - a.reps)[0];
    const dif = maximos[maximos.length - 1] - maximos[0];
    resumen = (
      <>
        <b>{fmt(mejorSet.peso)} kg × {mejorSet.reps}</b> · mejor serie reciente
        {dif ? <span className={dif > 0 ? "up" : "down"}> {(dif > 0 ? "▲ +" : "▼ ") + fmt(dif)} kg desde la primera sesión</span> : null}
      </>
    );
  }
  const rec = nombre ? recomendacion(datos, nombre, ajustes.aiLevel, ajustes.trainingIntensity) : null;
  const ult = nombre ? ultimaEjecucion(datos, nombre) : null;
  const porEj: Record<string, number> = {};
  datos.forEach((d) => (porEj[d.maquina] = (porEj[d.maquina] || 0) + volumen(d)));
  const top = Object.entries(porEj).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const prs = [...obtenerPR(datos)].sort((a, b) => b.mejorPeso - a.mejorPeso);

  return (
    <section className="page active">
      <h2 className="page-title">Progreso</h2>
      <div className="card">
        <h2 className="section-title">Evolución de fuerza</h2>
        <div className="field">
          <label htmlFor="ejercicioProgreso">Ejercicio</label>
          <select id="ejercicioProgreso" value={nombre} onChange={(e) => setEjProgreso(e.target.value)}>
            {nombres.length ? nombres.map((n) => <option key={n} value={n}>{n}</option>) : <option value="">Sin ejercicios todavía</option>}
          </select>
        </div>
        <p className="grafica-resumen">{resumen}</p>
        <div className="chart-wrap">
          <Grafica deps={[datos, nombre]} vacio="Elige un ejercicio con registros." construir={(c, ctx) => (ses.length ? configLinea(c, ctx, ses.map((d) => fmtFecha(d.fecha)), maximos, c.primary, "kg (peso máximo)") : null)} />
        </div>
        <div style={{ marginTop: 14 }}>
          {nombre &&
            (rec ? (
              <div className="recommendation">
                <h3>Próximo objetivo</h3>
                <strong>{rec.objetivo}</strong>
                <p>{rec.texto}</p>
                {rec.comparacion && <p className="small-text">{rec.comparacion}</p>}
                {rec.extra.map((x) => <p className="small-text" key={x}>{x}</p>)}
              </div>
            ) : (
              <div className="empty">Sin datos para este ejercicio.</div>
            ))}
        </div>
        <h3 className="section-title" style={{ marginTop: 20 }}>Última sesión del ejercicio</h3>
        <div className="muted">
          {ult ? (
            <>
              <strong>{ult.maquina}</strong> · {ult.fecha}
              {ult.sets.map((s, i) => (
                <span key={i}><br />Serie {i + 1}: {fmt(s.peso)} kg × {s.reps} reps · RIR {s.rir == null ? "—" : s.rir}</span>
              ))}
            </>
          ) : (
            "Sin registros."
          )}
        </div>
      </div>
      <div className="grid two" style={{ marginTop: 16 }}>
        <div className="card">
          <h3 className="section-title">Volumen por ejercicio</h3>
          <div className="chart-wrap" style={{ height: Math.max(160, top.length * 34 + 30) }}>
            <Grafica
              deps={[datos]}
              vacio="Aún no hay datos."
              construir={(c) => {
                if (!top.length) return null;
                const opts = opcionesEjes(c, { indexAxis: "y" });
                opts.scales = {
                  x: { beginAtZero: true, grid: { display: false }, border: { display: false }, ticks: { color: c.muted, font: { size: 11 }, maxTicksLimit: 4 } },
                  y: { grid: { display: false }, border: { display: false }, ticks: { color: c.text, font: { size: 12 } } },
                };
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                opts.plugins.tooltip.callbacks = { label: (i: any) => fmt(i.parsed.x) + " kg" };
                return { type: "bar", data: { labels: top.map((x) => x[0]), datasets: [{ data: top.map((x) => x[1]), backgroundColor: c.green, borderRadius: 6, barThickness: 16 }] }, options: opts };
              }}
            />
          </div>
        </div>
        <div className="card">
          <h3 className="section-title">Récords personales</h3>
          <div>
            {prs.length ? (
              prs.map((p) => (
                <div className="exercise-card" key={p.nombre}>
                  <span className="ico"><Ic n="trophy" /></span>
                  <div><strong>{p.nombre}</strong><div className="muted">{fmt(p.mejorPeso)} kg · 1RM est. {fmt(p.mejorRM)} kg{p.fechaPeso ? " · " + fmtFecha(p.fechaPeso) : ""}</div></div>
                </div>
              ))
            ) : (
              <div className="empty">Aún no hay récords.</div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
