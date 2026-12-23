"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Ic } from "@/components/icons";
import { useGym } from "@/components/store";
import { useUI } from "@/components/ui";
import { diasEntre, fmt, fmtFecha, hace, hoyISO, lunesDe, obtenerPR, ordenarDesc, pl, prsRecientes, sumarDias, type Record_ } from "@/lib/gym/core";
import { resumenSeries } from "@/lib/gym/efectivas";
import { serieMedida } from "@/lib/gym/medidas";
import { cumplimiento } from "@/lib/gym/plan";
import { rutinaSugerida, semanaActual, seriesHechas } from "@/lib/gym/rutinas";
import { agruparSesiones } from "@/lib/gym/sesiones";

/** En semana de descarga bajar es lo previsto: no se pinta como algo malo. */
function Comparado({ actual, anterior, descarga }: { actual: number; anterior: number; descarga: boolean }) {
  const dif = actual - anterior;
  if (!anterior) return <div className="d">{actual ? "Sin datos de la semana pasada" : "Aún nada esta semana"}</div>;
  if (!dif) return <div className="d">Igual que la semana pasada</div>;
  return <div className={"d" + (dif > 0 ? " up" : descarga ? "" : " down")}>{fmt(Math.abs(dif))} {dif > 0 ? "más" : "menos"} que la semana pasada{descarga && dif < 0 ? " (toca descarga)" : ""}</div>;
}

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export default function Inicio() {
  const { datos, sesion, rutinas, rutinaActiva, ajustes, cat, medidas, planes, elegirRutina, empezarEntrenoDe, empezarDia, setEjProgreso } = useGym();
  const ui = useUI();
  const router = useRouter();
  const [dia, setDia] = useState<string | null>(null);
  const hoy = hoyISO(),
    lunes = lunesDe(hoy);
  const lunesAnt = sumarDias(lunes, -7),
    mismoDiaAnt = sumarDias(lunesAnt, diasEntre(lunes, hoy)); // misma porción de semana: comparación justa
  const sesiones = agruparSesiones(datos);
  const sem = resumenSeries(cat, datos, lunes, hoy),
    semAnt = resumenSeries(cat, datos, lunesAnt, mismoDiaAnt);
  const diasEntrenados = (a: string, b: string) => new Set(datos.filter((d) => d.fecha >= a && d.fecha <= b).map((d) => d.fecha)).size;
  const recientes = prsRecientes(datos);
  const descarga = ajustes.periodizar && semanaActual().tipo === "descarga";
  const pesos = serieMedida(medidas, "peso");
  const peso = pesos[pesos.length - 1];
  const pesoAntes = peso && pesos.filter((p) => diasEntre(p.fecha, peso.fecha) >= 21).pop();

  // Constancia: 6 semanas y racha
  const porDia = new Map<string, number>();
  datos.forEach((r) => porDia.set(r.fecha, (porDia.get(r.fecha) || 0) + r.sets.length));
  const max = Math.max(1, ...porDia.values());
  const inicio = sumarDias(lunes, -35);
  const haySem = (lun: string) => Array.from({ length: 7 }, (_, i) => sumarDias(lun, i)).some((f) => porDia.has(f));
  let cursor = haySem(lunes) ? lunes : sumarDias(lunes, -7);
  let racha = 0;
  while (racha < 260 && haySem(cursor)) {
    racha++;
    cursor = sumarDias(cursor, -7);
  }
  const diasSeisSem = diasEntrenados(inicio, hoy);
  const detalle = dia && sesiones.filter((s) => s.fecha === dia);

  const empezar = (id: string) => {
    const r = rutinas.find((x) => x.id === id);
    if (!r || !r.ejercicios.length) return ui.toast("Esa rutina está vacía. Añádele ejercicios en Rutina.", "err");
    elegirRutina(r.id);
    empezarEntrenoDe(r);
    router.push("/entrenamiento");
  };

  // El plan activo manda sobre la rotación de rutinas mientras le queden días.
  const cal = planes.find((p) => p.estado === "activo" && p.hasta >= hoy);
  const estados = cal ? cumplimiento(cal, sesiones, hoy) : {};
  const diaHoy = cal?.dias.find((d) => d.fecha === hoy),
    proximo = cal?.dias.find((d) => d.fecha > hoy && estados[d.fecha] === "pendiente");
  const borradores = planes.filter((p) => p.estado === "borrador");
  const despues = proximo ? "Lo siguiente: " + proximo.nombre + ", " + fmtFecha(proximo.fecha) + "." : "Es el último entreno del plan.";

  let hero;
  if (sesion) {
    const hechas = sesion.ejercicios.reduce((a, e) => a + seriesHechas(e), 0),
      total = sesion.ejercicios.reduce((a, e) => a + e.filas.length, 0);
    hero = (
      <div className="card hero live">
        <div><h2>{sesion.nombre}, en curso</h2><p>{hechas} de {pl(total, "serie hecha", "series hechas")}</p></div>
        <Link href="/entrenamiento" className="btn"><Ic n="play" />Continuar</Link>
      </div>
    );
  } else if (cal && diaHoy && estados[hoy] !== "hecho") {
    hero = (
      <div className="card hero">
        <div><h2>Hoy toca {diaHoy.nombre}</h2><p>{pl(diaHoy.ejercicios.length, "ejercicio", "ejercicios")}{diaHoy.descarga ? " · semana de descarga" : ""} · <Link href="/plan">Ver el plan</Link></p></div>
        <button type="button" className="btn" onClick={() => { empezarDia(diaHoy); router.push("/entrenamiento"); }}><Ic n="play" />Empezar entreno</button>
      </div>
    );
  } else if (cal) {
    hero = (
      <div className="card hero">
        <div><h2>{diaHoy ? "Hoy ya has cumplido" : "Hoy toca descanso"}</h2><p>{despues}</p></div>
        <Link href="/plan" className="btn secondary"><Ic n="calendar" />Ver el plan</Link>
      </div>
    );
  } else if (!datos.length) {
    hero = (
      <div className="card hero">
        <div>
          <h2>Tu primer entreno</h2>
          <p>Elige una rutina y ve marcando series: la app recordará los pesos por ti. ¿Vienes de la versión anterior? <Link href="/herramientas">Importa tu copia</Link>.</p>
        </div>
        <Link href="/entrenamiento" className="btn"><Ic n="play" />Elegir rutina</Link>
      </div>
    );
  } else {
    const ultimo = ordenarDesc(datos)[0],
      entrenadoHoy = diasEntre(ultimo.fecha, hoy) <= 0;
    const r = rutinaSugerida(datos, rutinas, rutinaActiva);
    hero = (
      <div className="card hero">
        <div>
          <h2>{entrenadoHoy ? "Hoy ya has entrenado" : r ? "Hoy toca " + r.nombre : "Elige rutina para hoy"}</h2>
          <p>{entrenadoHoy ? (r ? "Lo siguiente será " + r.nombre + "." : "Buen trabajo.") : "Último entreno " + hace(ultimo.fecha) + (r ? " · " + pl(r.ejercicios.length, "ejercicio", "ejercicios") : "")}</p>
        </div>
        {r && <button type="button" className={"btn" + (entrenadoHoy ? " secondary" : "")} onClick={() => empezar(r.id)}><Ic n="play" />{entrenadoHoy ? "Entrenar otra vez" : "Empezar entreno"}</button>}
      </div>
    );
  }

  const FilaPR = ({ p, txt }: { p: Record_; txt: string }) => (
    <Link href="/progreso" onClick={() => setEjProgreso(p.nombre)}>
      <div className="ico"><Ic n="trophy" /></div>
      <div className="txt"><b>{p.nombre}</b><small>{txt}</small></div>
      <div className="arrow"><Ic n="chev-r" /></div>
    </Link>
  );
  const top = [...obtenerPR(datos)].sort((a, b) => b.mejorPeso - a.mejorPeso).slice(0, 3);

  return (
    <section className="page active">
      <h1 className="page-title sr-only">Inicio</h1>
      {hero}
      {borradores.length > 0 && (
        <Link href="/plan" className="card aviso-plan"><Ic n="calendar" /><span><b>{borradores.length === 1 ? "Tienes una propuesta por revisar" : "Tienes " + borradores.length + " propuestas por revisar"}</b><small>{borradores.map((p) => p.nombre).join(" · ")}</small></span><Ic n="chev-r" /></Link>
      )}
      {datos.length > 0 && (
        <div className="kpis">
          <Link href="/musculos" className="kpi"><div className="k">Series efectivas esta semana</div><div className="v">{sem.efectivas}</div><Comparado actual={sem.efectivas} anterior={semAnt.efectivas} descarga={descarga} /></Link>
          <Link href="/historial" className="kpi"><div className="k">Días entrenados esta semana</div><div className="v">{diasEntrenados(lunes, hoy)}</div><div className="d">{racha > 1 ? racha + " semanas seguidas entrenando" : "La constancia empieza hoy"}</div></Link>
          <Link href="/cuerpo" className="kpi">
            <div className="k">Peso corporal</div>
            {peso ? (
              <><div className="v">{fmt(peso.valor)}<small>&nbsp;kg</small></div><div className="d">{pesoAntes && Math.abs(peso.valor - pesoAntes.valor) >= 0.1 ? (peso.valor > pesoAntes.valor ? "+" : "−") + fmt(Math.abs(peso.valor - pesoAntes.valor)) + " kg desde el " + fmtFecha(pesoAntes.fecha) : "Anotado " + hace(peso.fecha)}</div></>
            ) : (
              <><div className="v apuntar">Anótalo</div><div className="d">Da contexto a tu fuerza</div></>
            )}
          </Link>
        </div>
      )}
      <div className="grid two inicio-dos">
      <div className="card heat-card">
        <div className="heat-head">
          <h2 className="section-title">Constancia</h2>
          <span className="muted small-text">{pl(diasSeisSem, "día entrenado", "días entrenados")} en 6 semanas</span>
        </div>
        <div className="heat-days" aria-hidden="true"><span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span></div>
        <div className="heat">
          {Array.from({ length: 42 }, (_, i) => {
            const f = sumarDias(inicio, i),
              n = porDia.get(f) || 0;
            const cls = (n === 0 ? "" : n > max * 0.6 ? "l3" : n > max * 0.25 ? "l2" : "l1") + (f > hoy ? " fut" : "") + (f === hoy ? " today" : "");
            return n ? (
              <button type="button" key={f} className={cls} aria-pressed={dia === f} aria-label={DIAS[i % 7] + " " + fmtFecha(f) + ": " + pl(n, "serie", "series")} onClick={() => setDia(dia === f ? null : f)} />
            ) : (
              <i key={f} className={cls} />
            );
          })}
        </div>
        <p className="heat-detalle" role="status">
          {detalle ? <><b>{fmtFecha(dia!)}</b>: {detalle.map((s) => s.nombre + ", " + pl(s.series, "serie", "series")).join(" · ")}</> : porDia.size ? "Toca un día para ver qué hiciste." : "Cada día que entrenes se marcará aquí."}
        </p>
      </div>
        <div className="card">
          <h2 className="section-title">Últimos entrenos</h2>
          {sesiones.length ? (
            <div className="exlist">
              {sesiones.slice(0, 4).map((s) => (
                <Link href="/historial" key={s.id}>
                  <div className="ico"><Ic n="dumbbell" /></div>
                  <div className="txt"><b>{s.nombre}</b><small>{fmtFecha(s.fecha)} · {pl(s.items.length, "ejercicio", "ejercicios")} · {pl(s.efectivas, "serie efectiva", "series efectivas")}</small></div>
                  <div className="arrow"><Ic n="chev-r" /></div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty">Todavía no hay ninguno.</div>
          )}
        </div>
      </div>
        <div className="card">
          <h2 className="section-title">{recientes.length || !top.length ? "Récords del último mes" : "Tus mejores marcas"}</h2>
          {recientes.length ? (
            <div className="exlist dos">{recientes.slice(0, 4).map((p) => <FilaPR key={p.nombre} p={p} txt={"1RM estimado " + fmt(p.mejorRM) + " kg · " + hace(p.fechaRM!)} />)}</div>
          ) : top.length ? (
            <div className="exlist dos">{top.map((p) => <FilaPR key={p.nombre} p={p} txt={fmt(p.mejorPeso) + " kg · 1RM estimado " + fmt(p.mejorRM) + " kg"} />)}</div>
          ) : (
            <div className="empty">A partir de la segunda sesión de un ejercicio verás aquí tus récords.</div>
          )}
        </div>
    </section>
  );
}
