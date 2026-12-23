"use client";
import Link from "next/link";
import { useState } from "react";
import { Grafica, configLinea } from "@/components/grafica";
import { Ic } from "@/components/icons";
import { useGym } from "@/components/store";
import { ejercicios, fmt, fmtFecha, hace, hoyISO, num, sesionesEjercicio } from "@/lib/gym/core";
import { CAMPOS_MEDIDA, fuerzaRelativa, limpiarMedida, ordenarMedidas, serieMedida, type CampoMedida, type FuerzaRelativa, type Medida } from "@/lib/gym/medidas";

const veces = (n: number) => n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const vacio = () => Object.fromEntries(CAMPOS_MEDIDA.map((c) => [c.id, ""])) as Record<CampoMedida, string>;
const textos = (m?: Medida) => Object.fromEntries(CAMPOS_MEDIDA.map((c) => [c.id, m?.[c.id] == null ? "" : String(m[c.id])])) as Record<CampoMedida, string>;

function Formulario() {
  const { medidas, setMedidas, snapshot, ofrecerDeshacer } = useGym();
  const [fecha, setFecha] = useState(hoyISO);
  const [v, setV] = useState(() => textos(medidas.find((m) => m.fecha === hoyISO())));
  const [err, setErr] = useState<Partial<Record<CampoMedida | "general", string>>>({});
  const existe = medidas.some((m) => m.fecha === fecha);
  const ultimo = (c: CampoMedida) => serieMedida(medidas.filter((m) => m.fecha < fecha), c).pop();
  const cambiarFecha = (f: string) => {
    setFecha(f);
    setErr({});
    const m = medidas.find((x) => x.fecha === f);
    setV(m ? textos(m) : vacio());
  };
  function guardar(e: React.FormEvent) {
    e.preventDefault();
    const er: typeof err = {};
    CAMPOS_MEDIDA.forEach((c) => {
      const t = v[c.id].trim();
      if (!t) return;
      const n = num(t, NaN);
      if (!Number.isFinite(n) || n < c.min || n > c.max) er[c.id] = "Entre " + c.min + " y " + c.max + " " + c.unidad + ".";
    });
    const nueva = limpiarMedida({ fecha, ...v, updatedAt: new Date().toISOString() });
    if (!Object.keys(er).length && !nueva) er.general = "Rellena al menos un dato.";
    setErr(er);
    if (Object.keys(er).length || !nueva) return;
    const snap = snapshot();
    setMedidas(ordenarMedidas([...medidas.filter((m) => m.fecha !== fecha), nueva]));
    ofrecerDeshacer(existe ? "Medidas del " + fmtFecha(fecha) + " actualizadas" : "Medidas guardadas", snap);
  }
  const Campo = (c: (typeof CAMPOS_MEDIDA)[number]) => {
    const u = ultimo(c.id);
    return (
      <div className="field" key={c.id}>
        <label htmlFor={"med_" + c.id}>{c.nombre} ({c.unidad})</label>
        <input id={"med_" + c.id} type="text" inputMode="decimal" autoComplete="off" placeholder={u ? fmt(u.valor) : ""} value={v[c.id]} aria-invalid={!!err[c.id]} onChange={(e) => setV({ ...v, [c.id]: e.target.value })} />
        {err[c.id] && <p className="campo-err" role="alert">{err[c.id]}</p>}
      </div>
    );
  };
  const [peso, grasa, ...resto] = CAMPOS_MEDIDA;
  return (
    <form className="card" onSubmit={guardar} noValidate>
      <h2 className="section-title">{existe ? "Editar medidas" : "Anotar medidas"}</h2>
      <div className="grid tres">
        <div className="field"><label htmlFor="med_fecha">Fecha</label><input id="med_fecha" type="date" max={hoyISO()} value={fecha} onChange={(e) => e.target.value && cambiarFecha(e.target.value)} /></div>
        {Campo(peso)}
        {Campo(grasa)}
      </div>
      <details className="semana" open={resto.some((c) => v[c.id]) || undefined}>
        <summary>Contornos</summary>
        <p>Mide siempre en el mismo punto, en reposo y a la misma hora. Una vez al mes es suficiente.</p>
        <div className="grid tres">{resto.map(Campo)}</div>
      </details>
      {err.general && <p className="campo-err" role="alert">{err.general}</p>}
      <button className="btn" type="submit"><Ic n="save" />Guardar</button>
    </form>
  );
}

export default function PaginaCuerpo() {
  const { datos, cat, medidas, setMedidas, snapshot, ofrecerDeshacer } = useGym();
  const [campo, setCampo] = useState<CampoMedida>("peso");
  const hoy = hoyISO();
  const conDatos = CAMPOS_MEDIDA.filter((c) => serieMedida(medidas, c.id).length);
  const def = conDatos.find((c) => c.id === campo) || conDatos[0];
  const serie = def ? serieMedida(medidas, def.id) : [];
  const ult = serie[serie.length - 1];
  const dif = serie.length > 1 ? ult.valor - serie[0].valor : 0;
  const hayPeso = serieMedida(medidas, "peso").length > 0;
  const relativas = hayPeso
    ? (ejercicios(datos)
        .map((n) => ({ n, sesiones: sesionesEjercicio(datos, n).length }))
        .sort((a, b) => b.sesiones - a.sesiones)
        .map(({ n }) => fuerzaRelativa(cat, datos, medidas, n, hoy))
        .filter(Boolean) as FuerzaRelativa[]).slice(0, 8)
    : [];
  const borrar = (m: Medida) => {
    const snap = snapshot();
    setMedidas(medidas.filter((x) => x.fecha !== m.fecha));
    ofrecerDeshacer("Medidas del " + fmtFecha(m.fecha) + " borradas", snap);
  };

  return (
    <section className="page active">
      <h1 className="page-title">Cuerpo</h1>
      <Formulario />
      <div className="card">
        <h2 className="section-title">Evolución</h2>
        {def ? (
          <>
            <div className="chip-row" role="group" aria-label="Medida">
              {conDatos.map((c) => <button type="button" key={c.id} className={"chip" + (c.id === def.id ? " active" : "")} aria-pressed={c.id === def.id} onClick={() => setCampo(c.id)}>{c.corto}</button>)}
            </div>
            <p className="grafica-resumen"><b>{fmt(ult.valor)} {def.unidad}</b> · {hace(ult.fecha)}{Math.abs(dif) >= 0.1 && " · " + (dif > 0 ? "+" : "−") + fmt(Math.abs(dif)) + " " + def.unidad + " desde el " + fmtFecha(serie[0].fecha)}</p>
            <div className="chart-wrap">
              <Grafica titulo={"Evolución de " + def.nombre.toLowerCase()} deps={[medidas, def.id]} vacio="Sin datos." construir={(c, ctx) => configLinea(c, ctx, serie.map((x) => fmtFecha(x.fecha)), serie.map((x) => x.valor), c.primary, def.unidad)} />
            </div>
          </>
        ) : (
          <div className="empty">Anota tu peso arriba. Con dos entradas ya verás la tendencia.</div>
        )}
      </div>
      <div className="card">
        <h2 className="section-title">Tu fuerza en relación con tu peso</h2>
        <p className="muted small-text intro">Mejor 1RM estimado de las últimas 6 semanas dividido entre lo que pesabas ese día. Si adelgazas y este número sube, estás ganando fuerza aunque la barra no lo parezca.</p>
        {relativas.length ? (
          <ul className="prog">
            {relativas.map((f) => {
              const d = f.antes === null ? 0 : f.veces - f.antes;
              return (
                <li key={f.nombre}>
                  <b>{f.nombre}</b>
                  <span className={"delta " + (d > 0.01 ? "up" : d < -0.01 ? "down" : "eq")}>{f.antes === null ? "Sin periodo anterior" : Math.abs(d) <= 0.01 ? "Igual" : (d > 0 ? "+" : "−") + veces(Math.abs(d))}</span>
                  <span className="prog-series">{veces(f.veces)} × tu peso</span>
                  <small>1RM estimado {fmt(f.rm)} kg{cat.de(f.nombre)?.corporal ? ", contando tu cuerpo" : ""}</small>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="empty">{hayPeso ? "Aún no hay entrenos recientes con los que calcularla." : "Hace falta tu peso corporal para calcularla."}{hayPeso && <> <Link href="/entrenamiento">Empezar entreno</Link></>}</div>
        )}
      </div>
      {medidas.length > 0 && (
        <div className="card">
          <h2 className="section-title">Entradas</h2>
          <ul className="entradas">
            {[...medidas].reverse().slice(0, 30).map((m) => (
              <li key={m.fecha}>
                <div className="grow"><b>{fmtFecha(m.fecha)}</b><small>{CAMPOS_MEDIDA.filter((c) => m[c.id] !== null).map((c) => c.corto + " " + fmt(m[c.id]) + " " + c.unidad).join(" · ")}</small></div>
                <button type="button" className="ico-btn" aria-label={"Borrar medidas del " + fmtFecha(m.fecha)} onClick={() => borrar(m)}><Ic n="trash" /></button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
