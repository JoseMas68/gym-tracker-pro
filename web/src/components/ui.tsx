"use client";
// Avisos (toasts) y diálogos, con la misma API que la app original: abrirModal devuelve una promesa.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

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
      // Un solo «Deshacer» a la vista: varios apilados tapan la pantalla y no se sabe cuál es cuál.
      setToasts((t) => [...t.filter((x) => !(opt.accion && x.opt.accion)), { id, msg, err, opt, out: false }].slice(-2));
    },
    [],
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
        const r = await abrirModal({ titulo, mensaje, botones: [{ texto: opts.cancelar || "Cancelar", valor: "no", clase: "secondary" }, { texto: opts.ok || "Aceptar", valor: "si", clase: opts.peligro ? "red" : "" }] });
        return !!(r && r.boton === "si");
      },
      async pedirTexto(titulo, etiqueta, valor, mensaje) {
        const r = await abrirModal({ titulo, mensaje, campos: [{ id: "t", label: etiqueta, valor: valor || "", maxlength: 60 }], botones: [{ texto: "Cancelar", valor: "no", clase: "secondary" }, { texto: "Guardar", valor: "si" }] });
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
          <Toast key={t.id} t={t} cerrar={h.cerrarToast} />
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

/** El tiempo de lectura depende del texto y se para mientras lo tocas, le pasas el ratón o tiene el foco. */
function Toast({ t, cerrar }: { t: ToastItem; cerrar: (id: number) => void }) {
  const [quieto, setQuieto] = useState(false);
  const queda = useRef(t.opt.tiempo || (t.err ? 5500 : 3000) + t.msg.length * 25);
  useEffect(() => {
    if (quieto || t.out) return;
    const desde = Date.now();
    const id = setTimeout(() => cerrar(t.id), queda.current);
    return () => {
      clearTimeout(id);
      queda.current = Math.max(1500, queda.current - (Date.now() - desde));
    };
  }, [quieto, t.id, t.out, cerrar]);
  return (
    <div className={"toast" + (t.err ? " err" : "") + (t.out ? " out" : "")} role={t.err ? "alert" : "status"} onPointerEnter={() => setQuieto(true)} onPointerLeave={() => setQuieto(false)} onFocus={() => setQuieto(true)} onBlur={() => setQuieto(false)}>
      <span className="msg">{t.msg}</span>
      {t.opt.accion && (
        <button type="button" onClick={() => { cerrar(t.id); t.opt.onClick?.(); }}>
          {t.opt.accion}
        </button>
      )}
    </div>
  );
}

const ENFOCABLES = 'a[href],button:not([disabled]):not([tabindex="-1"]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),iframe,summary,[tabindex="0"]';
/** Marco de diálogo: foco atrapado dentro, fondo inerte, Escape para cerrar y foco de vuelta al salir.
 *  El foco inicial va a `[data-foco]`; si no hay, al primer campo; si no, a la propia ventana. */
export function Dialogo({ titulo, cerrar, ancho, children }: { titulo: string; cerrar: () => void; ancho?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const cerrarRef = useRef(cerrar);
  useEffect(() => {
    cerrarRef.current = cerrar;
  });
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    const m = ref.current!;
    const fondo = [...document.querySelectorAll<HTMLElement>(".app,.tabbar,.floating-rest")].filter((x) => !x.inert);
    fondo.forEach((x) => (x.inert = true));
    const campos = m.querySelectorAll<HTMLElement>("input,select");
    // Con pantalla táctil, enfocar un campo abre el teclado y tapa medio diálogo: solo si es el único.
    const tactil = window.matchMedia("(pointer: coarse)").matches;
    const ini = m.querySelector<HTMLElement>("[data-foco]") || (campos.length && (!tactil || campos.length === 1) ? campos[0] : m);
    ini.focus({ preventScroll: true });
    if (ini instanceof HTMLInputElement) ini.select?.();
    const onKey = (e: KeyboardEvent) => {
      // Solo responde el diálogo de encima
      const abiertos = document.querySelectorAll(".modal");
      if (abiertos[abiertos.length - 1] !== m) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        cerrarRef.current();
      } else if (e.key === "Tab") {
        const f = [...m.querySelectorAll<HTMLElement>(ENFOCABLES)].filter((x) => x.offsetParent !== null);
        if (!f.length) return e.preventDefault();
        const dentro = m.contains(document.activeElement);
        if (e.shiftKey && (!dentro || document.activeElement === f[0] || document.activeElement === m)) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && (!dentro || document.activeElement === f[f.length - 1])) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      fondo.forEach((x) => (x.inert = false));
      previo?.focus?.({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && cerrar()}>
      <div className={"modal" + (ancho ? " ancho" : "")} role="dialog" aria-modal="true" aria-label={titulo} ref={ref} tabIndex={-1}>
        <h2>{titulo}</h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}

function Modal({ cfg, cerrar }: { cfg: ModalCfg; cerrar: (r: ModalRes) => void }) {
  const campos = cfg.campos || [];
  const botones = cfg.botones || [{ texto: "Aceptar", valor: "ok" }];
  const [valores, setValores] = useState<Record<string, string>>(() => Object.fromEntries(campos.map((c) => [c.id, c.valor === undefined ? "" : String(c.valor)])));
  const principal = [...botones].reverse().find((b) => !(b.clase || "").includes("secondary"));
  // Si la acción destruye algo, el foco empieza en la opción segura.
  const conFoco = campos.length ? null : principal?.clase === "red" ? botones.find((b) => b.clase !== "red") : principal || botones[botones.length - 1];
  return (
    <Dialogo titulo={cfg.titulo || "Aviso"} cerrar={() => cerrar(null)}>
      <form onSubmit={(e) => { e.preventDefault(); if (principal) cerrar({ boton: principal.valor, valores }); }}>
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
            <button key={b.valor} type={b === principal && campos.length ? "submit" : "button"} data-foco={b === conFoco ? "" : undefined} className={"btn " + (b.clase || "")} onClick={b === principal && campos.length ? undefined : () => cerrar({ boton: b.valor, valores })}>
              {b.texto}
            </button>
          ))}
        </div>
      </form>
    </Dialogo>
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
