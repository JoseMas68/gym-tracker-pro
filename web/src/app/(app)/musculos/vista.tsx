"use client";
import { useState } from "react";
import { useGym } from "@/components/store";
import { CUERPO_BASE_CENTRO, CUERPO_BASE_LADO, FATIGA_DIAS, FATIGA_ESTADOS, PIEZAS_CUERPO, estadoMuscular, textoDias, type EstadoFatiga, type InfoFatiga } from "@/lib/gym/analisis";
import { MUSCULOS, fmt, fmtFecha, hoyISO, lunesDe, musculoDe, sumarDias, volumen } from "@/lib/gym/core";

function Cuerpo({ vista, estados }: { vista: "frente" | "espalda"; estados: Record<string, InfoFatiga> }) {
  const piezas = PIEZAS_CUERPO[vista].map(([m, d], i) => {
    const inf = estados[m] || { estado: "e" as EstadoFatiga, dias: null, fecha: null };
    return (
      <path className="fm" key={i} d={d} fill={FATIGA_ESTADOS[inf.estado].color}>
        <title>{m + " · " + FATIGA_ESTADOS[inf.estado].nombre + " · " + textoDias(inf)}</title>
      </path>
    );
  });
  // La silueta base es SVG estático del propio código (sin datos de usuario).
  return (
    <svg className="body" viewBox="0 0 200 400" role="img" aria-label={"Mapa de fatiga muscular, vista " + (vista === "frente" ? "frontal" : "trasera")}>
      <g className="base" dangerouslySetInnerHTML={{ __html: CUERPO_BASE_CENTRO + CUERPO_BASE_LADO + '<g transform="translate(200 0) scale(-1 1)">' + CUERPO_BASE_LADO + "</g>" }} />
      <g>{piezas}</g>
      <g transform="translate(200 0) scale(-1 1)">{piezas}</g>
    </svg>
  );
}

export default function PaginaMusculos() {
  const { datos } = useGym();
  const [offset, setOffset] = useState(0);
  const lunes = sumarDias(lunesDe(hoyISO()), 7 * offset),
    fin = sumarDias(lunes, 6);
  const por: Record<string, number> = {};
  datos.filter((d) => d.fecha >= lunes && d.fecha <= fin).forEach((d) => (por[musculoDe(d)] = (por[musculoDe(d)] || 0) + d.sets.length));
  const total = Object.values(por).reduce((a, b) => a + b, 0);
  const orden = MUSCULOS.filter((m) => (m !== "Cardio" && m !== "Otros") || por[m]);
  Object.keys(por).forEach((m) => !orden.includes(m) && orden.push(m));
  const max = Math.max(24, ...Object.values(por));

  const est = estadoMuscular(datos),
    hay = datos.length > 0;
  const ordenFatiga = ["Pecho", "Espalda", "Hombros", "Bíceps", "Tríceps", "Abdominales", "Cuádriceps", "Isquiotibiales", "Glúteos", "Aductores", "Gemelos"];
  const acum: Record<string, number> = {};
  datos.forEach((d) => (acum[musculoDe(d)] = (acum[musculoDe(d)] || 0) + volumen(d)));
  const maxAcum = Math.max(1, ...Object.values(acum));

  return (
    <section className="page active">
      <h2 className="page-title">Músculos</h2>
      <div className="card">
        <h2 className="section-title">Series por músculo</h2>
        <p className="muted small-text" style={{ marginTop: -6 }}>Lo que más importa para crecer: entre 10 y 20 series semanales por grupo (zona verde).</p>
        <div className="chip-row">
          <button type="button" className={"chip" + (offset === 0 ? " active" : "")} onClick={() => setOffset(0)}>Esta semana</button>
          <button type="button" className={"chip" + (offset === -1 ? " active" : "")} onClick={() => setOffset(-1)}>Semana pasada</button>
        </div>
        <div>
          <p className="small-text muted" style={{ margin: "0 0 4px" }}>{fmtFecha(lunes)} – {fmtFecha(fin)} · {total} series en total</p>
          {orden.map((m) => {
            const n = por[m] || 0,
              col = n > 20 ? "var(--orange)" : n >= 10 ? "var(--green)" : "var(--blue)";
            return (
              <div className="wk-row" key={m}>
                <div className="l"><span>{m}</span><b style={{ color: n ? col : "var(--muted)" }}>{n} series</b></div>
                <div className="wk-track">
                  <div className="zone" style={{ left: (10 / max) * 100 + "%", width: (10 / max) * 100 + "%" }} />
                  <div className="bar" style={{ width: (n / max) * 100 + "%", background: col }} />
                </div>
              </div>
            );
          })}
          <p className="small-text muted" style={{ margin: "12px 0 0" }}>Zona verde: 10–20 series por semana y grupo.</p>
        </div>
      </div>
      <div style={{ marginTop: 16 }}>
        <div className="card">
          <h2 className="section-title">Mapa de fatiga</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Estado de cada grupo según cuándo lo entrenaste por última vez. Es una estimación orientativa, no un diagnóstico.</p>
          {hay ? (
            <div className="fatiga-wrap" style={{ marginTop: 18 }}>
              <div className="bodies">
                <figure className="body-fig"><Cuerpo vista="frente" estados={est} /><figcaption>Frente</figcaption></figure>
                <figure className="body-fig"><Cuerpo vista="espalda" estados={est} /><figcaption>Espalda</figcaption></figure>
              </div>
              <div className="fatiga-leyenda">
                {(Object.keys(FATIGA_ESTADOS) as EstadoFatiga[]).map((k) => (
                  <div className="fatiga-item" key={k}>
                    <span className="fatiga-dot" style={{ background: FATIGA_ESTADOS[k].color }} />
                    <div><b>{FATIGA_ESTADOS[k].nombre}</b><div className="d">{FATIGA_ESTADOS[k].desc}</div></div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="empty">Registra entrenamientos para ver tu mapa de fatiga.</div>
          )}
        </div>
        {hay && (
          <div className="card">
            <h2 className="section-title">Recuperación por grupo</h2>
            <div className="fatiga-barras">
              {ordenFatiga.map((m) => {
                const i = est[m],
                  e = FATIGA_ESTADOS[i.estado],
                  rec = FATIGA_DIAS[m];
                const pct = !i.fecha ? 0 : i.estado === "f" ? 6 : i.estado === "r" ? Math.max(10, (i.dias! / rec) * 100) : 100;
                return (
                  <div key={m}>
                    <div className="fatiga-barra-head"><strong>{m}</strong><span className={"fatiga-estado " + i.estado}>{e.nombre}</span></div>
                    <div className="progress-bar"><div style={{ width: pct + "%", background: e.color }} /></div>
                    <div className="muted small-text" style={{ marginTop: 4 }}>{textoDias(i)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <h2 className="section-title">Volumen acumulado</h2>
        <p className="muted small-text" style={{ marginTop: -6 }}>Kilos totales movidos por grupo. Es una referencia de trabajo, no una medida directa de crecimiento.</p>
        <div>
          {Object.keys(acum).length ? (
            Object.entries(acum).sort((a, b) => b[1] - a[1]).map(([m, v]) => (
              <div style={{ marginBottom: 16 }} key={m}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><strong>{m}</strong><span className="muted">{fmt(v)} kg</span></div>
                <div className="progress-bar"><div style={{ width: (v / maxAcum) * 100 + "%" }} /></div>
              </div>
            ))
          ) : (
            <div className="empty">Sin datos musculares.</div>
          )}
        </div>
      </div>
    </section>
  );
}
