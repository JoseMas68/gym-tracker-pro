"use client";
import Link from "next/link";
import { useState } from "react";
import { useGym } from "@/components/store";
import { CUERPO_BASE_CENTRO, CUERPO_BASE_LADO, FATIGA_ESTADOS, PIEZAS_CUERPO, UMBRAL_RECUPERADO, estadoMuscular, textoDias, textoListo, type EstadoFatiga, type InfoFatiga } from "@/lib/gym/analisis";
import { MUSCULOS, fmt, fmtFecha, hoyISO, lunesDe, pl, sumarDias } from "@/lib/gym/core";
import { OBJETIVO_SERIES, resumenSeries } from "@/lib/gym/efectivas";

function Cuerpo({ vista, estados }: { vista: "frente" | "espalda"; estados: Record<string, InfoFatiga> }) {
  const piezas = PIEZAS_CUERPO[vista].map(([m, d], i) => {
    const inf = estados[m];
    return (
      <path className={"fm fm-" + inf.estado} key={i} d={d}>
        <title>{m + " · " + FATIGA_ESTADOS[inf.estado].nombre + " · " + textoDias(inf)}</title>
      </path>
    );
  });
  // La silueta base es SVG estático del propio código (sin datos de usuario).
  return (
    <svg className="body" viewBox="0 0 200 400" role="img" aria-label={"Mapa de fatiga, vista " + (vista === "frente" ? "frontal" : "trasera") + ". El detalle por músculo está en la lista."}>
      <g className="base" dangerouslySetInnerHTML={{ __html: CUERPO_BASE_CENTRO + CUERPO_BASE_LADO + '<g transform="translate(200 0) scale(-1 1)">' + CUERPO_BASE_LADO + "</g>" }} />
      <g>{piezas}</g>
      <g transform="translate(200 0) scale(-1 1)">{piezas}</g>
    </svg>
  );
}

export default function PaginaMusculos() {
  const { datos, cat } = useGym();
  const [offset, setOffset] = useState(0);
  const lunes = sumarDias(lunesDe(hoyISO()), 7 * offset),
    fin = sumarDias(lunes, 6);
  const r = resumenSeries(cat, datos, lunes, fin);
  const orden = MUSCULOS.filter((m) => (m !== "Cardio" && m !== "Otros") || r.porMusculo[m]);
  const max = Math.max(24, ...Object.values(r.porMusculo));
  const est = estadoMuscular(cat, datos);
  const porCarga = Object.entries(est).sort((a, b) => b[1].carga - a[1].carga);
  const maxCarga = Math.max(8, ...porCarga.map(([, i]) => i.carga));
  const { min, max: tope } = OBJETIVO_SERIES;

  return (
    <section className="page active">
      <h1 className="page-title">Músculos</h1>
      <div className="card">
        <h2 className="section-title">Series efectivas por músculo</h2>
        <p className="muted small-text intro">Solo cuentan las series con RIR 3 o menos. El músculo principal suma 1 y cada secundario ½. La franja marca el objetivo: de {min} a {tope} por semana.</p>
        <div className="chip-row" role="group" aria-label="Semana">
          <button type="button" className={"chip" + (offset === 0 ? " active" : "")} aria-pressed={offset === 0} onClick={() => setOffset(0)}>Esta semana</button>
          <button type="button" className={"chip" + (offset === -1 ? " active" : "")} aria-pressed={offset === -1} onClick={() => setOffset(-1)}>Semana pasada</button>
        </div>
        <p className="small-text">{fmtFecha(lunes)} – {fmtFecha(fin)} · <b>{r.efectivas} efectivas</b> de {pl(r.hechas, "serie", "series")}{r.sinRir > 0 && ". " + (r.sinRir === 1 ? "1 no tiene RIR y se cuenta" : r.sinRir + " no tienen RIR y se cuentan") + " como efectiva" + (r.sinRir === 1 ? "" : "s")}</p>
        {orden.map((m) => {
          const n = r.porMusculo[m] || 0;
          const [cls, txt] = n > tope ? ["mucho", "por encima"] : n >= min ? ["bien", "en objetivo"] : n ? ["poco", "faltan " + fmt(min - n)] : ["nada", "sin trabajar"];
          return (
            <div className="wk-row" key={m}>
              <div className="l"><span>{m}</span><span><b>{fmt(n)}</b> · {txt}</span></div>
              <div className="wk-track" aria-hidden="true">
                <div className={"bar " + cls} style={{ width: (n / max) * 100 + "%" }} />
                <div className="zone" style={{ left: (min / max) * 100 + "%", width: ((tope - min) / max) * 100 + "%" }} />
              </div>
            </div>
          );
        })}
        <p className="small-text muted">¿Un ejercicio no reparte bien sus músculos? <Link href="/ejercicios">Corrígelo en Ejercicios</Link>.</p>
      </div>
      <div className="card">
        <h2 className="section-title">Mapa de fatiga</h2>
        <p className="muted small-text intro">Estimación a partir de cuántas series hiciste, si el músculo era principal o secundario, y los días que han pasado. No mide sueño, dolor ni alimentación: si algo te duele, manda tu cuerpo.</p>
        {datos.length ? (
          <div className="fatiga-wrap">
            <div>
              <div className="bodies">
                <figure className="body-fig"><Cuerpo vista="frente" estados={est} /><figcaption>Frente</figcaption></figure>
                <figure className="body-fig"><Cuerpo vista="espalda" estados={est} /><figcaption>Espalda</figcaption></figure>
              </div>
              <div className="fatiga-leyenda">
                {(Object.keys(FATIGA_ESTADOS) as EstadoFatiga[]).map((k) => (
                  <div className="fatiga-item" key={k}>
                    <span className={"fatiga-dot fm-" + k} />
                    <div><b>{FATIGA_ESTADOS[k].nombre}</b><div className="d">{FATIGA_ESTADOS[k].desc}</div></div>
                  </div>
                ))}
              </div>
            </div>
            <div className="fatiga-barras">
              <p className="small-text muted">Carga pendiente de recuperar, en series. A la izquierda de la marca, el músculo está listo.</p>
              {porCarga.map(([m, i]) => (
                <div key={m}>
                  <div className="fatiga-barra-head"><strong>{m}</strong><span className={"fatiga-estado " + i.estado}>{FATIGA_ESTADOS[i.estado].nombre}</span></div>
                  <div className="progress-bar" aria-hidden="true">
                    <div className={"fm-" + i.estado} style={{ width: (i.carga / maxCarga) * 100 + "%" }} />
                    <i style={{ left: (UMBRAL_RECUPERADO / maxCarga) * 100 + "%" }} />
                  </div>
                  <small className="muted">{textoDias(i)}{i.carga >= 0.1 ? " · " + fmt(i.carga) + " pendientes" : ""}{textoListo(i) && " · " + textoListo(i)}</small>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="empty">Registra tu primer entreno para ver el mapa.</div>
        )}
      </div>
    </section>
  );
}
