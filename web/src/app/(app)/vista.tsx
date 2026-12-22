"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Grafica, configLinea } from "@/components/grafica";
import { Ic } from "@/components/icons";
import { useGym } from "@/components/store";
import { useUI } from "@/components/ui";
import { diasEntre, fechasUnicas, fmt, fmtFecha, hace, hoyISO, lunesDe, musculoDe, obtenerPR, ordenarDesc, prsRecientes, sumarDias, volumen, type Record_, type Registro } from "@/lib/gym/core";
import { rutinaSugerida, seriesHechas } from "@/lib/gym/rutinas";

const entre = (datos: Registro[], desde: string, hasta: string) => datos.filter((d) => d.fecha >= desde && d.fecha <= hasta);

function Tendencia({ actual, anterior }: { actual: number; anterior: number }) {
  const title = "Comparado con los mismos días de la semana pasada";
  if (!anterior) return <div className="d" title={title}>{actual ? "Sin datos la semana pasada" : "Sin datos"}</div>;
  const pct = Math.round(((actual - anterior) / anterior) * 100);
  if (pct === 0) return <div className="d" title={title}>= que la semana pasada</div>;
  return <div className={"d " + (pct > 0 ? "up" : "down")} title={title}>{(pct > 0 ? "▲ +" : "▼ ") + pct + " % vs sem. pasada"}</div>;
}

export default function Inicio() {
  const { datos, sesion, rutinas, rutinaActiva, elegirRutina, empezarEntrenoDe, setEjProgreso } = useGym();
  const ui = useUI();
  const router = useRouter();
  const hoy = hoyISO(),
    lunes = lunesDe(hoy),
    dow = diasEntre(lunes, hoy);
  const lunesAnt = sumarDias(lunes, -7),
    mismoDiaAnt = sumarDias(lunesAnt, dow); // misma porción de semana: comparación justa
  const sem = entre(datos, lunes, "9999-12-31"),
    semAnt = entre(datos, lunesAnt, mismoDiaAnt);
  const vol = (a: Registro[]) => a.reduce((s, d) => s + volumen(d), 0),
    ser = (a: Registro[]) => a.reduce((s, d) => s + d.sets.length, 0);
  const recientes = prsRecientes(datos);

  // Constancia: 6 semanas y racha
  const vols: Record<string, number> = {};
  datos.forEach((r) => (vols[r.fecha] = (vols[r.fecha] || 0) + volumen(r)));
  const max = Math.max(1, ...Object.values(vols));
  const inicio = sumarDias(lunes, -35);
  const haySem = (lun: string) => {
    for (let i = 0; i < 7; i++) if (vols[sumarDias(lun, i)] !== undefined) return true;
    return false;
  };
  let cursor = lunes;
  if (!haySem(cursor)) cursor = sumarDias(cursor, -7);
  let racha = 0;
  while (racha < 260 && haySem(cursor)) {
    racha++;
    cursor = sumarDias(cursor, -7);
  }

  const empezar = (id: string) => {
    const r = rutinas.find((x) => x.id === id);
    if (!r || !r.ejercicios.length) return ui.toast("Esa rutina está vacía", "err");
    elegirRutina(r.id);
    empezarEntrenoDe(r);
    router.push("/entrenamiento");
  };

  let hero;
  if (sesion) {
    const hechas = sesion.ejercicios.reduce((a, e) => a + seriesHechas(e), 0),
      total = sesion.ejercicios.reduce((a, e) => a + e.filas.length, 0);
    hero = (
      <div className="card hero live">
        <div><div className="kicker">Entreno en curso</div><h2>{sesion.nombre}</h2><p>{hechas} de {total} series hechas</p></div>
        <Link href="/entrenamiento" className="btn"><Ic n="play" />Continuar</Link>
      </div>
    );
  } else if (!datos.length) {
    hero = (
      <div className="card hero">
        <div><div className="kicker">Bienvenido</div><h2>Registra tu primer entreno</h2><p>Si vienes de la versión anterior, importa tu copia en Herramientas.</p></div>
        <Link href="/entrenamiento" className="btn"><Ic n="play" />Empezar</Link>
      </div>
    );
  } else {
    const ultimo = ordenarDesc(datos)[0],
      entrenadoHoy = diasEntre(ultimo.fecha, hoy) <= 0;
    const r = rutinaSugerida(datos, rutinas, rutinaActiva);
    hero = (
      <div className="card hero">
        <div>
          <div className="kicker">{entrenadoHoy ? "Hoy" : "Hoy toca"}</div>
          <h2>{entrenadoHoy ? "Ya has entrenado hoy" : r ? r.nombre : "Tu rutina"}</h2>
          <p>{entrenadoHoy ? "Buen trabajo. Descansa y come bien." : "Último entreno " + hace(ultimo.fecha) + (r ? " · " + r.ejercicios.length + " ejercicios" : "")}</p>
        </div>
        {r && <button type="button" className="btn" onClick={() => empezar(r.id)}><Ic n="play" />{entrenadoHoy ? "Entrenar otra vez" : "Empezar entreno"}</button>}
      </div>
    );
  }

  const FilaPR = ({ p, txt }: { p: Record_; txt: string }) => (
    <a href="/progreso" onClick={(e) => { e.preventDefault(); setEjProgreso(p.nombre); router.push("/progreso"); }}>
      <div className="ico"><Ic n="trophy" /></div>
      <div className="txt"><b>{p.nombre}</b><small>{txt}</small></div>
      <div className="arrow"><Ic n="chev-r" /></div>
    </a>
  );
  const top = [...obtenerPR(datos)].sort((a, b) => b.mejorPeso - a.mejorPeso).slice(0, 3);
  const ultimos = ordenarDesc(datos).slice(0, 5);

  return (
    <section className="page active">
      {hero}
      <div className="kpis">
        <div className="kpi"><div className="k">Volumen esta semana</div><div className="v"><span>{fmt(vol(sem))}</span> <small>kg</small></div><Tendencia actual={vol(sem)} anterior={vol(semAnt)} /></div>
        <div className="kpi"><div className="k">Series esta semana</div><div className="v"><span>{ser(sem)}</span></div><Tendencia actual={ser(sem)} anterior={ser(semAnt)} /></div>
        <div className="kpi"><div className="k">Entrenamientos</div><div className="v"><span>{datos.length}</span></div><div className="d">Ejercicios registrados</div></div>
        <div className="kpi"><div className="k">Récords · 30 días</div><div className="v"><span>{recientes.length}</span></div><div className="d">Mejores marcas recientes</div></div>
      </div>
      <div className="card heat-card">
        <div className="heat-head">
          <h3 className="section-title">Constancia · últimas 6 semanas</h3>
          <span className={"chip" + (racha ? " on" : "")}>{racha ? (<><Ic n="flame" />{racha + (racha > 1 ? " semanas seguidas" : " semana")}</>) : "Sin racha activa"}</span>
        </div>
        <div className="heat-days"><span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span></div>
        <div className="heat">
          {Array.from({ length: 42 }, (_, i) => {
            const f = sumarDias(inicio, i),
              v = vols[f] || 0;
            const nivel = v === 0 ? "" : v > max * 0.6 ? "l3" : v > max * 0.25 ? "l2" : "l1";
            return <i key={f} className={nivel + (f > hoy ? " fut" : "") + (f === hoy ? " today" : "")} title={f + (v ? " · " + fmt(v) + " kg" : "")} />;
          })}
        </div>
        <div className="legend">Menos <b style={{ background: "var(--heat1)" }} /><b style={{ background: "var(--heat2)" }} /><b style={{ background: "var(--heat3)" }} /> Más</div>
      </div>
      <div className="grid two">
        <div className="card">
          <h3 className="section-title">Últimos entrenamientos</h3>
          {ultimos.length ? (
            <div className="exlist">
              {ultimos.map((d) => (
                <Link href="/historial" key={d.id}>
                  <div className="ico"><Ic n="dumbbell" /></div>
                  <div className="txt"><b>{d.maquina}</b><small>{fmtFecha(d.fecha)} · {d.sets.length} series · {fmt(volumen(d))} kg</small></div>
                  <div className="arrow"><Ic n="chev-r" /></div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty">Todavía no hay entrenamientos.</div>
          )}
        </div>
        <div className="card">
          <h3 className="section-title">Récords recientes</h3>
          <div className="muted">
            {recientes.length ? (
              <div className="exlist">{recientes.slice(0, 4).map((p) => <FilaPR key={p.nombre} p={p} txt={"1RM est. " + fmt(p.mejorRM) + " kg · " + hace(p.fechaRM!)} />)}</div>
            ) : top.length ? (
              <>
                <p className="small-text muted" style={{ margin: "0 0 10px" }}>Sin récords nuevos en 30 días. Tus marcas más altas:</p>
                <div className="exlist">{top.map((p) => <FilaPR key={p.nombre} p={p} txt={fmt(p.mejorPeso) + " kg · 1RM est. " + fmt(p.mejorRM) + " kg"} />)}</div>
              </>
            ) : (
              <div className="empty">Registra tu primer entrenamiento para comenzar.</div>
            )}
          </div>
        </div>
        <div className="card">
          <h3 className="section-title">Evolución de volumen</h3>
          <div className="chart-wrap">
            <Grafica
              deps={[datos]}
              vacio="Aún no hay datos para la gráfica."
              construir={(c, ctx) => {
                if (!datos.length) return null;
                const f = fechasUnicas(datos);
                return configLinea(c, ctx, f.map(fmtFecha), f.map((x) => datos.filter((d) => d.fecha === x).reduce((a, d) => a + volumen(d), 0)), c.green, "kg");
              }}
            />
          </div>
        </div>
        <div className="card">
          <h3 className="section-title">Distribución muscular</h3>
          <div className="chart-wrap">
            <Grafica
              deps={[datos]}
              vacio="Aún no hay datos para la gráfica."
              construir={(c) => {
                if (!datos.length) return null;
                const m: Record<string, number> = {};
                datos.forEach((d) => (m[musculoDe(d)] = (m[musculoDe(d)] || 0) + volumen(d)));
                return {
                  type: "doughnut",
                  data: { labels: Object.keys(m), datasets: [{ data: Object.values(m), backgroundColor: ["#8875ff", "#31d69a", "#ffba63", "#ff647c", "#4cb8f0", "#bd86ef", "#d6df71", "#e88caa", "#7bd0c1", "#9aa8c0"], borderColor: c.panel, borderWidth: 2 }] },
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  options: { cutout: "62%", plugins: { legend: { position: "bottom", labels: { color: c.muted, boxWidth: 10, boxHeight: 10, usePointStyle: true, pointStyle: "circle", font: { size: 12 } } }, tooltip: { callbacks: { label: (i: any) => " " + i.label + ": " + fmt(i.parsed) + " kg" } } } } as any,
                };
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
