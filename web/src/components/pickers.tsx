"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ejercicioBase, norm } from "@/lib/gym/catalogo";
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

/** Selector de ejercicios con búsqueda. valor: '' | nombre | 'OTRA'. Con `otra` ofrece crear uno nuevo. */
export function EjercicioPicker({ id, valor, grupos, onChange, otra = true }: { id: string; valor: string; grupos: { titulo: string; items: string[] }[]; onChange: (v: string) => void; otra?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const cerrar = useCallback(() => setAbierto(false), []);
  const ref = useCerrarFuera(abierto, cerrar);
  const boton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const palabras = norm(q).split(" ").filter(Boolean);
  const encaja = (n: string, titulo: string) => {
    const b = ejercicioBase(n);
    const texto = norm([n, titulo, b?.nombre, ...(b?.alias ?? []), b?.principal].join(" "));
    return palabras.every((p) => texto.includes(p));
  };
  const visibles = grupos.map((g) => ({ ...g, items: g.items.filter((n) => encaja(n, g.titulo)) })).filter((g) => g.items.length);
  const lista = [...visibles.flatMap((g) => g.items), ...(otra ? ["OTRA"] : [])];
  useEffect(() => {
    if (abierto) panel.current?.querySelector('[data-cursor="true"]')?.scrollIntoView({ block: "nearest" });
  }, [abierto, cursor]);
  const abrir = () => {
    setQ("");
    setCursor(Math.max(0, grupos.flatMap((g) => g.items).indexOf(valor)));
    setAbierto(true);
  };
  const elegir = (v: string) => {
    setAbierto(false);
    onChange(v);
    boton.current?.focus({ preventScroll: true });
  };
  const teclas = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => (lista.length ? (c + (e.key === "ArrowDown" ? 1 : -1) + lista.length) % lista.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (lista[cursor]) elegir(lista[cursor]);
    } else if (e.key === "Escape") {
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      cerrar();
      boton.current?.focus();
    } else if (e.key === "Tab") cerrar();
  };
  let i = -1;
  const Opcion = ({ v, txt }: { v: string; txt: string }) => {
    const k = ++i;
    return (
      <div role="option" id={id + "-op" + k} className="ep-item" aria-selected={v === valor} data-cursor={k === cursor} onClick={() => elegir(v)}>
        <span className="ep-txt">{txt}</span>
        {v === valor && <Ic n="check" />}
      </div>
    );
  };
  return (
    <div className="ejercicio-picker" ref={ref}>
      <button type="button" className="ep-sel" id={id} ref={boton} aria-haspopup="listbox" aria-expanded={abierto} onClick={() => (abierto ? cerrar() : abrir())}>
        <span className="ep-ico"><Ic n="dumbbell" /></span>
        <span className={"ep-txt" + (valor ? "" : " ep-vacio")}>{valor === "OTRA" ? "Ejercicio nuevo" : valor || "Elige un ejercicio"}</span>
        <span className="ep-flecha"><Ic n="chev-d" /></span>
      </button>
      {abierto && (
        <div className="ep-panel">
          <input type="search" autoFocus className="ep-buscar" placeholder="Buscar por nombre o músculo" aria-label="Buscar ejercicio" role="combobox" aria-expanded="true" aria-controls={id + "-lista"} aria-activedescendant={lista.length ? id + "-op" + cursor : undefined} value={q} onKeyDown={teclas} onChange={(e) => { setQ(e.target.value); setCursor(0); }} />
          <div className="ep-lista" role="listbox" id={id + "-lista"} aria-label="Ejercicios" ref={panel}>
            {visibles.map((g) => (
              <div className="ep-grupo" role="group" aria-label={g.titulo} key={g.titulo}>
                <div className="ep-grupo-titulo" aria-hidden="true">{g.titulo}</div>
                {g.items.map((it) => <div key={it} role="presentation">{Opcion({ v: it, txt: it })}</div>)}
              </div>
            ))}
            {!visibles.length && <div className="empty">Ningún ejercicio coincide con «{q}».</div>}
            {otra && Opcion({ v: "OTRA", txt: "Añadir un ejercicio nuevo" })}
          </div>
        </div>
      )}
    </div>
  );
}

/** Las listas cortas usan el selector del sistema: en el móvil es más rápido y ya es accesible. */
export function RutinaPicker({ id, rutinas, activa, onChange }: { id: string; rutinas: Rutina[]; activa: Rutina | null; onChange: (id: string) => void }) {
  return (
    <select id={id} value={activa?.id || ""} onChange={(e) => onChange(e.target.value)}>
      {rutinas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
    </select>
  );
}
