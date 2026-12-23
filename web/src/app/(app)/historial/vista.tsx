"use client";
import { useState } from "react";
import { FormRegistro } from "@/components/form-registro";
import { Ic } from "@/components/icons";
import { useGym } from "@/components/store";
import { Dialogo } from "@/components/ui";
import { MUSCULOS, ejercicioBase, musculosDe, norm } from "@/lib/gym/catalogo";
import { estimarRM, fmt, fmtFecha, pl, resumenSets, sesionesEjercicio, type Registro } from "@/lib/gym/core";
import { agruparSesiones } from "@/lib/gym/sesiones";

const POR_PAGINA = 10;
const mejorRM = (d: Registro) => Math.max(...d.sets.map((s) => estimarRM(s.peso, s.reps)));

function Cambio({ d, datos }: { d: Registro; datos: Registro[] }) {
  const ant = sesionesEjercicio(datos, d.maquina).filter((x) => x.fecha < d.fecha).pop();
  if (!ant) return <span className="delta eq">Primera vez</span>;
  const dif = mejorRM(d) - mejorRM(ant);
  if (Math.abs(dif) <= 0.5) return <span className="delta eq">Igual que la anterior</span>;
  return <span className={"delta " + (dif > 0 ? "up" : "down")}>{(dif > 0 ? "+" : "−") + fmt(Math.abs(dif))} kg de 1RM</span>;
}

export default function PaginaHistorial() {
  const { datos, setDatos, cat, snapshot, ofrecerDeshacer } = useGym();
  const [q, setQ] = useState("");
  const [musculo, setMusculo] = useState("");
  const [fecha, setFecha] = useState("");
  const [ver, setVer] = useState(POR_PAGINA);
  const [editando, setEditando] = useState<Registro | null>(null);
  const filtrando = !!(q.trim() || musculo || fecha);
  const nq = norm(q);
  const filtrados = datos.filter((d) => {
    if (fecha && d.fecha !== fecha) return false;
    if (musculo && !musculosDe(cat, d).some(([m]) => m === musculo)) return false;
    if (!nq) return true;
    const b = ejercicioBase(d.maquina);
    return [d.maquina, d.notas, b?.nombre, ...(b?.alias ?? [])].some((t) => norm(t).includes(nq));
  });
  const sesiones = agruparSesiones(filtrados);
  const presentes = new Set(datos.flatMap((d) => musculosDe(cat, d).map(([m]) => m)));
  const filtro = (fn: () => void) => {
    fn();
    setVer(POR_PAGINA);
  };
  const eliminar = (d: Registro) => {
    const snap = snapshot();
    setDatos(datos.filter((x) => x.id !== d.id));
    ofrecerDeshacer("Borrado: " + d.maquina + ", " + fmtFecha(d.fecha), snap);
  };

  return (
    <section className="page active">
      <h1 className="page-title">Historial</h1>
      <div className="filters">
        <input type="search" placeholder="Buscar ejercicio o rutina" aria-label="Buscar ejercicio o rutina" value={q} onChange={(e) => filtro(() => setQ(e.target.value))} />
        <select aria-label="Filtrar por músculo" value={musculo} onChange={(e) => filtro(() => setMusculo(e.target.value))}>
          <option value="">Músculo: todos</option>
          {MUSCULOS.filter((m) => presentes.has(m)).map((m) => <option key={m}>{m}</option>)}
        </select>
        <input type="date" aria-label="Filtrar por fecha" value={fecha} onChange={(e) => filtro(() => setFecha(e.target.value))} />
      </div>
      <div className="filtro-res" role="status">
        <span>{pl(sesiones.length, "sesión", "sesiones")} · {pl(filtrados.length, "ejercicio", "ejercicios")}</span>
        {filtrando && <button type="button" className="btn small ghost" onClick={() => filtro(() => { setQ(""); setMusculo(""); setFecha(""); })}>Quitar filtros</button>}
      </div>
      {sesiones.slice(0, ver).map((s) => (
        <article className="card sess" key={s.id}>
          <header>
            <h2>{s.nombre}</h2>
            <p>{fmtFecha(s.fecha)} · {pl(s.efectivas, "serie efectiva", "series efectivas")} de {s.series} · {fmt(s.volumen)} kg</p>
          </header>
          <ul>
            {s.items.map((d) => (
              <li key={d.id}>
                <div className="grow">
                  <b>{d.maquina}</b>
                  <small>{resumenSets(d.sets)}</small>
                  {!d.sesionId && d.notas && <small>{d.notas}</small>}
                  <Cambio d={d} datos={datos} />
                </div>
                <button type="button" className="ico-btn" aria-label={"Editar " + d.maquina + " del " + fmtFecha(d.fecha)} onClick={() => setEditando(d)}><Ic n="edit" /></button>
                <button type="button" className="ico-btn" aria-label={"Borrar " + d.maquina + " del " + fmtFecha(d.fecha)} onClick={() => eliminar(d)}><Ic n="trash" /></button>
              </li>
            ))}
          </ul>
        </article>
      ))}
      {!sesiones.length && <div className="card empty">{filtrando ? "Nada coincide con esos filtros." : "Aún no hay entrenos guardados. Cuando termines el primero, aparecerá aquí."}</div>}
      {sesiones.length > ver && <button type="button" className="btn secondary block" onClick={() => setVer(ver + POR_PAGINA)}>Ver más ({sesiones.length - ver} por mostrar)</button>}
      {editando && (
        <Dialogo titulo="Editar ejercicio" ancho cerrar={() => setEditando(null)}>
          <FormRegistro editar={editando} alGuardar={() => setEditando(null)} />
          <button type="button" className="btn secondary block" style={{ marginTop: 10 }} onClick={() => setEditando(null)}>Cancelar</button>
        </Dialogo>
      )}
    </section>
  );
}
