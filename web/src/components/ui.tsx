"use client";
// Avisos (toasts) y diálogos, con la misma API que la app original: abrirModal devuelve una promesa.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type ToastOpt = { accion?: string; tiempo?: number; onClick?: () => void };
type ToastItem = { id: number; msg: string; err: boolean; opt: ToastOpt; out: boolean };
export type Campo = { id: string; label: string; tipo?: string; valor?: string | number; placeholder?: string; min?: number; max?: number; step?: number; maxlength?: number; lista?: string[] };
export type Boton = { texto: string; valor: string; clase?: string };
export type ModalCfg = { titulo?: string; mensaje?: string; contenido?: ReactNode; campos?: Campo[]; botones?: Boton[] };
export type ModalRes = { boton: string; valores: Record<string, string> } | null;
type ModalItem = { id: number; cfg: ModalCfg; resolve: (r: ModalRes) => void };

type UI = {
  toast: (msg: string, tipo?: "ok" | "err", opt?: ToastOpt) => void;
  abrirModal: (cfg: ModalCfg) => Promise<ModalRes>;
  confirmar: (titulo: string, mensaje: string, opts?: { ok?: string; cancelar?: string; peligro?: boolean }) => Promise<boolean>;
  pedirTexto: (titulo: string, etiqueta: string, valor?: string, mensaje?: string) => Promise<string | null>;
};
const UICtx = createContext<UI | null>(null);
const HostCtx = createContext<{ toasts: ToastItem[]; modales: ModalItem[]; cerrarToast: (id: number) => void; cerrarModal: (id: number, r: ModalRes) => void } | null>(null);

export function useUI(): UI {
  const c = useContext(UICtx);
  if (!c) throw new Error("useUI fuera de UIProvider");
  return c;
}

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [modales, setModales] = useState<ModalItem[]>([]);
  const seq = useRef(1);

  const cerrarToast = useCallback((id: number) => {
    setToasts((t) => t.map((x) => (x.id === id ? { ...x, out: true } : x)));
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 320);
  }, []);
  const toast = useCallback<UI["toast"]>(
    (msg, tipo, opt = {}) => {
      const id = seq.current++;
      const err = tipo === "err";
      setToasts((t) => [...t, { id, msg, err, opt, out: false }].slice(-3));
      setTimeout(() => cerrarToast(id), opt.tiempo || (err ? 4200 : 2600));
    },
    [cerrarToast],
  );
  const abrirModal = useCallback<UI["abrirModal"]>((cfg) => new Promise((resolve) => setModales((m) => [...m, { id: seq.current++, cfg, resolve }])), []);
  const cerrarModal = useCallback((id: number, r: ModalRes) => {
    setModales((m) => {
      const it = m.find((x) => x.id === id);
      if (it) it.resolve(r);
      return m.filter((x) => x.id !== id);
    });
  }, []);

  const ui = useMemo<UI>(
    () => ({
      toast,
      abrirModal,
      async confirmar(titulo, mensaje, opts = {}) {
        const r = await abrirModal({ titulo, mensaje, botones: [{ texto: opts.cancelar || "Cancelar", valor: "no", clase: "secondary" }, { texto: opts.ok || "Aceptar", valor: "si", clase: opts.peligro ? "red" : "green" }] });
        return !!(r && r.boton === "si");
      },
      async pedirTexto(titulo, etiqueta, valor, mensaje) {
        const r = await abrirModal({ titulo, mensaje, campos: [{ id: "t", label: etiqueta, valor: valor || "", maxlength: 60 }], botones: [{ texto: "Cancelar", valor: "no", clase: "secondary" }, { texto: "Guardar", valor: "si", clase: "green" }] });
        if (!r || r.boton !== "si") return null;
        return r.valores.t.trim() || null;
      },
    }),
    [toast, abrirModal],
  );
  const host = useMemo(() => ({ toasts, modales, cerrarToast, cerrarModal }), [toasts, modales, cerrarToast, cerrarModal]);
  return (
    <UICtx.Provider value={ui}>
      <HostCtx.Provider value={host}>{children}</HostCtx.Provider>
    </UICtx.Provider>
  );
}

/** Pinta avisos y diálogos. Va dentro de los demás proveedores para que el contenido de un diálogo pueda usarlos. */
export function UIHost() {
  const h = useContext(HostCtx)!;
  return (
    <>
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {h.toasts.map((t) => (
          <div key={t.id} className={"toast" + (t.err ? " err" : "") + (t.out ? " out" : "")} role={t.err ? "alert" : "status"}>
            <span className="msg">{t.msg}</span>
            {t.opt.accion && (
              <button type="button" onClick={() => { h.cerrarToast(t.id); t.opt.onClick?.(); }}>
                {t.opt.accion}
              </button>
            )}
          </div>
        ))}
      </div>
      <div>
        {h.modales.map((m) => (
          <Modal key={m.id} cfg={m.cfg} cerrar={(r) => h.cerrarModal(m.id, r)} />
        ))}
      </div>
    </>
  );
}

function Modal({ cfg, cerrar }: { cfg: ModalCfg; cerrar: (r: ModalRes) => void }) {
  const campos = cfg.campos || [];
  const botones = cfg.botones || [{ texto: "Aceptar", valor: "ok", clase: "green" }];
  const [valores, setValores] = useState<Record<string, string>>(() => Object.fromEntries(campos.map((c) => [c.id, c.valor === undefined ? "" : String(c.valor)])));
  const ref = useRef<HTMLDivElement>(null);
  const valoresRef = useRef(valores);
  valoresRef.current = valores;

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    const m = ref.current;
    const primero = m?.querySelector<HTMLInputElement>("input,select");
    if (primero) {
      primero.focus({ preventScroll: true });
      primero.select?.();
    } else m?.querySelector<HTMLButtonElement>(".actions button:last-child")?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        cerrar(null);
        return;
      }
      if (e.key === "Enter" && (e.target as HTMLElement)?.tagName === "INPUT" && campos.length) {
        const prim = [...botones].reverse().find((b) => !(b.clase || "").includes("secondary"));
        if (prim) {
          e.preventDefault();
          cerrar({ boton: prim.valor, valores: valoresRef.current });
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      try {
        previo?.focus({ preventScroll: true });
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && cerrar(null)}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={cfg.titulo || "Diálogo"} ref={ref}>
        {cfg.titulo && <h3>{cfg.titulo}</h3>}
        {cfg.mensaje && <p>{cfg.mensaje}</p>}
        {cfg.contenido && <div>{cfg.contenido}</div>}
        {campos.map((c) => (
          <div className="field" key={c.id}>
            <label htmlFor={"mf_" + c.id}>{c.label}</label>
            {c.lista && (
              <datalist id={"mf_dl_" + c.id}>
                {c.lista.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
            )}
            <input
              id={"mf_" + c.id}
              type={c.tipo || "text"}
              placeholder={c.placeholder}
              min={c.min}
              max={c.max}
              step={c.step}
              maxLength={c.maxlength || 80}
              inputMode={c.tipo === "number" ? "decimal" : undefined}
              list={c.lista ? "mf_dl_" + c.id : undefined}
              value={valores[c.id]}
              onChange={(e) => setValores((v) => ({ ...v, [c.id]: e.target.value }))}
            />
          </div>
        ))}
        <div className="actions">
          {botones.map((b) => (
            <button key={b.valor} type="button" className={"btn " + (b.clase || "")} onClick={() => cerrar({ boton: b.valor, valores })}>
              {b.texto}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Descarga de un archivo generado en el navegador */
export function descargar(contenido: string, nombre: string, tipo: string) {
  const blob = new Blob([contenido], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1500);
}
export function vibrar(p: number | number[]) {
  if (typeof navigator !== "undefined" && navigator.vibrate)
    try {
      navigator.vibrate(p);
    } catch {}
}
