"use client";
import { useEffect, useRef, useState } from "react";
import type { Rutina } from "@/lib/gym/rutinas";
import { Ic } from "./icons";

function useCerrarFuera(abierto: boolean, cerrar: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const click = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) cerrar();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    document.addEventListener("click", click);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("click", click);
      document.removeEventListener("keydown", key);
    };
  }, [abierto, cerrar]);
  return ref;
}

/** Selector de ejercicios agrupado. valor: '' | nombre | 'OTRA' */
export function EjercicioPicker({ valor, grupos, onChange }: { valor: string; grupos: { titulo: string; items: string[] }[]; onChange: (v: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useCerrarFuera(abierto, () => setAbierto(false));
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (abierto) panel.current?.querySelector('.ep-item[aria-current="true"]')?.scrollIntoView({ block: "center" });
  }, [abierto]);
  const elegir = (v: string) => {
    setAbierto(false);
    onChange(v);
  };
  const vacio = !valor;
  return (
    <div className="ejercicio-picker" ref={ref}>
      <button type="button" className="ep-sel" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
        <span className="ep-ico"><Ic n="dumbbell" /></span>
        <span className={"ep-txt" + (vacio ? " ep-vacio" : "")}>{valor === "OTRA" ? "Otro ejercicio…" : valor || "Seleccionar ejercicio"}</span>
        <span className="ep-flecha"><Ic n="chev-d" /></span>
      </button>
      <div className="ep-panel" hidden={!abierto} ref={panel}>
        {grupos.map((g) => (
          <div className="ep-grupo" key={g.titulo}>
            <div className="ep-grupo-titulo">{g.titulo}</div>
            {g.items.map((it) => (
              <button type="button" className="ep-item" key={it} aria-current={it === valor} onClick={() => elegir(it)}>
                <span className="ep-txt">{it}</span>
                {it === valor && <Ic n="check" />}
              </button>
            ))}
          </div>
        ))}
        <div className="ep-grupo">
          <button type="button" className="ep-item" onClick={() => elegir("OTRA")}><span className="ep-txt">Otro ejercicio…</span></button>
        </div>
      </div>
    </div>
  );
}

export function RutinaPicker({ rutinas, activa, onChange }: { rutinas: Rutina[]; activa: Rutina | null; onChange: (id: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useCerrarFuera(abierto, () => setAbierto(false));
  return (
    <div className="rutina-picker" ref={ref}>
      <button type="button" className="rp-sel" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
        <span className="rp-ico"><Ic n="list" /></span>
        <span className={"rp-txt" + (activa ? "" : " rp-vacio")}>{activa ? activa.nombre : "Seleccionar entrenamiento"}</span>
        <span className="rp-flecha"><Ic n="chev-d" /></span>
      </button>
      <div className="rp-panel" hidden={!abierto}>
        {rutinas.length ? (
          rutinas.map((r) => (
            <button type="button" className="rp-item" key={r.id} aria-current={r.id === activa?.id} onClick={() => { onChange(r.id); setAbierto(false); }}>
              {r.nombre}
              <span className="rp-check">{r.id === activa?.id && <Ic n="check" />}</span>
            </button>
          ))
        ) : (
          <div className="empty">No hay rutinas.</div>
        )}
      </div>
    </div>
  );
}
