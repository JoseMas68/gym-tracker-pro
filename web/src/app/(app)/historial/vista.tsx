"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Ic } from "@/components/icons";
import { useGym } from "@/components/store";
import { estimarRM, fmt, fmtFecha, musculoDe, norm, ordenarDesc, sesionesEjercicio, volumen, type Registro } from "@/lib/gym/core";

const mejorRM = (d: Registro) => Math.max(...d.sets.map((s) => estimarRM(s.peso, s.reps)));

export default function PaginaHistorial() {
  const { datos, setDatos, setEditarId, snapshot, ofrecerDeshacer } = useGym();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [musculo, setMusculo] = useState("");
  const [fecha, setFecha] = useState("");
  const desc = ordenarDesc(datos);
  const musculos = [...new Set(datos.map(musculoDe))].sort((a, b) => a.localeCompare(b, "es"));
  const filtroM = musculos.includes(musculo) ? musculo : "";
  const filtrados = desc.filter((d) => norm(d.maquina).includes(norm(q)) && (!filtroM || musculoDe(d) === filtroM) && (!fecha || d.fecha === fecha));

  const mapa: Record<string, { fecha: string; items: Registro[]; notas: string }> = {};
  desc.forEach((d) => {
    const k = d.sesionId || d.fecha;
    if (!mapa[k]) mapa[k] = { fecha: d.fecha, items: [], notas: d.notas || "" };
    mapa[k].items.push(d);
  });
  const grupos = Object.entries(mapa).sort((a, b) => b[1].fecha.localeCompare(a[1].fecha)).slice(0, 12);

  const eliminar = (d: Registro) => {
    const snap = snapshot();
    setDatos(datos.filter((x) => x.id !== d.id));
    ofrecerDeshacer("Entrenamiento eliminado: " + d.maquina + " (" + fmtFecha(d.fecha) + ")", snap);
  };
  const editar = (d: Registro) => {
    setEditarId(d.id);
    router.push("/entrenamiento");
  };

  return (
    <section className="page active">
      <h2 className="page-title">Historial</h2>
      <div className="card">
        <div className="filters">
          <input type="search" placeholder="Buscar ejercicio…" aria-label="Buscar ejercicio" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="Filtrar por músculo" value={filtroM} onChange={(e) => setMusculo(e.target.value)}>
            <option value="">Todos los músculos</option>
            {musculos.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <input type="date" aria-label="Filtrar por fecha" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <h3 className="section-title">Sesiones recientes</h3>
        <div>
          {grupos.length ? (
            grupos.map(([k, g]) => {
              const vol = g.items.reduce((a, d) => a + volumen(d), 0),
                series = g.items.reduce((a, d) => a + d.sets.length, 0);
              return (
                <div className="sess-card" key={k}>
                  <h3>{g.items.length > 1 ? (g.notas && g.notas !== "Registro importado del programa original" ? g.notas : "Sesión") : g.items[0].maquina}</h3>
                  <div className="sub">{g.fecha} · {g.items.length} ejercicios · {series} series · {fmt(vol)} kg</div>
                  {g.items.map((d) => {
                    const ant = sesionesEjercicio(datos, d.maquina).filter((x) => x.fecha < d.fecha).pop();
                    const dif = ant ? mejorRM(d) - mejorRM(ant) : 0;
                    return (
                      <div className="cmp" key={d.id}>
                        <span>{d.maquina} · {d.sets.length} × {fmt(volumen(d))} kg</span>
                        {ant ? (
                          <span className={"delta " + (dif > 0.5 ? "up" : dif < -0.5 ? "down" : "eq")}>{(dif > 0.5 ? "▲ +" : dif < -0.5 ? "▼ −" : "=") + (Math.abs(dif) > 0.5 ? fmt(Math.abs(dif)) + " kg 1RM" : "")}</span>
                        ) : (
                          <span className="delta eq">primera vez</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })
          ) : (
            <div className="empty">Aún no hay sesiones guardadas.</div>
          )}
        </div>
      </div>
      <div className="card">
        <h3 className="section-title">Todos los registros</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Fecha</th><th>Ejercicio</th><th>Músculo</th><th>Series</th><th>Volumen</th><th></th></tr></thead>
            <tbody>
              {filtrados.length ? (
                filtrados.map((d) => (
                  <tr key={d.id}>
                    <td data-label="Fecha">{d.fecha}</td>
                    <td data-label="Ejercicio"><strong>{d.maquina}</strong></td>
                    <td data-label="Músculo">{musculoDe(d)}</td>
                    <td data-label="Series">{d.sets.length} series<br /><span className="muted">{d.sets.map((s) => s.reps).join(" / ")} reps</span></td>
                    <td data-label="Volumen">{fmt(volumen(d))} kg</td>
                    <td data-label="Acciones" className="cell-actions">
                      <button type="button" className="btn small secondary" onClick={() => editar(d)}><Ic n="edit" />Editar</button>
                      <button type="button" className="btn small red" onClick={() => eliminar(d)}><Ic n="trash" />Borrar</button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={6} className="empty">No se encontraron entrenamientos.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
