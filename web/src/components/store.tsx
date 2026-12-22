"use client";
// Estado de la app en el cliente. Cada cambio se aplica al momento en pantalla (optimista)
// y se envía a la BD mediante acciones de servidor, en orden.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { guardarAjustes, guardarCambiosHistorial, guardarRutinas, guardarSesion } from "@/actions/gym";
import type { Registro } from "@/lib/gym/core";
import type { Ajustes, EstadoApp } from "@/lib/gym/estado";
import { crearSesion, rutinasPorDefecto, type Rutina, type Sesion } from "@/lib/gym/rutinas";
import { useUI } from "./ui";

type SesionLocal = Sesion & { t?: number };
type Store = EstadoApp & {
  usuario: { nombre: string; email: string };
  claro: boolean;
  rutinaActiva: Rutina | null;
  setDatos: (next: Registro[]) => void;
  setRutinas: (next: Rutina[]) => void;
  setSesion: (next: Sesion | null, opt?: { ya?: boolean }) => void;
  setAjustes: (p: Partial<Ajustes>) => void;
  elegirRutina: (id: string) => void;
  empezarEntrenoDe: (r: Rutina) => void;
  snapshot: () => EstadoApp;
  ofrecerDeshacer: (msg: string, snap: EstadoApp, tiempo?: number) => void;
  // estado de paso entre pantallas
  editarId: string | null;
  setEditarId: (id: string | null) => void;
  ejProgreso: string;
  setEjProgreso: (n: string) => void;
};
const Ctx = createContext<Store | null>(null);
export function useGym(): Store {
  const c = useContext(Ctx);
  if (!c) throw new Error("useGym fuera de GymProvider");
  return c;
}

const claveSesion = (email: string) => "gymSesion:" + email;

export function GymProvider({ inicial, usuario, children }: { inicial: EstadoApp; usuario: { nombre: string; email: string }; children: ReactNode }) {
  const ui = useUI();
  const [estado, setEstado] = useState<EstadoApp>(inicial);
  const ref = useRef<EstadoApp>(inicial);
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  const avisado = useRef(0);
  const tSesion = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [editarId, setEditarId] = useState<string | null>(null);
  const [ejProgreso, setEjProgreso] = useState("");
  const [sistemaClaro, setSistemaClaro] = useState(false);

  const commit = useCallback((next: EstadoApp) => {
    ref.current = next;
    setEstado(next);
  }, []);
  const persistir = useCallback(
    (fn: () => Promise<unknown>) => {
      cola.current = cola.current.then(fn).catch((e) => {
        console.error("No se pudo guardar", e);
        if (Date.now() - avisado.current > 5000) {
          avisado.current = Date.now();
          ui.toast("No se pudo guardar en el servidor. Comprueba la conexión; el cambio puede perderse al recargar.", "err", { tiempo: 7000 });
        }
      });
    },
    [ui],
  );

  const setDatos = useCallback(
    (next: Registro[]) => {
      const prev = ref.current.datos;
      const antes = new Map(prev.map((r) => [r.id, r]));
      const ahora = new Set(next.map((r) => r.id));
      const upserts = next.filter((r) => {
        const a = antes.get(r.id);
        return a !== r && (!a || JSON.stringify(a) !== JSON.stringify(r));
      });
      const borrados = prev.filter((r) => !ahora.has(r.id)).map((r) => r.id);
      commit({ ...ref.current, datos: next });
      if (upserts.length || borrados.length) persistir(() => guardarCambiosHistorial(upserts, borrados));
    },
    [commit, persistir],
  );
  const setRutinas = useCallback(
    (next: Rutina[]) => {
      const rutinas = next.length ? next : rutinasPorDefecto();
      commit({ ...ref.current, rutinas });
      persistir(() => guardarRutinas(rutinas));
    },
    [commit, persistir],
  );
  const setAjustes = useCallback(
    (p: Partial<Ajustes>) => {
      commit({ ...ref.current, ajustes: { ...ref.current.ajustes, ...p } });
      persistir(() => guardarAjustes(p));
    },
    [commit, persistir],
  );
  const setSesion = useCallback(
    (next: Sesion | null, opt: { ya?: boolean } = {}) => {
      const s: SesionLocal | null = next ? { ...next, t: Date.now() } : null;
      commit({ ...ref.current, sesion: s });
      // Copia en el dispositivo: si falla la red en el gimnasio, el entreno en curso no se pierde.
      try {
        if (s) localStorage.setItem(claveSesion(usuario.email), JSON.stringify(s));
        else localStorage.removeItem(claveSesion(usuario.email));
      } catch {}
      if (tSesion.current) clearTimeout(tSesion.current);
      const enviar = () => {
        tSesion.current = null;
        const actual = ref.current.sesion;
        persistir(() => guardarSesion(actual));
      };
      if (opt.ya || !s) enviar();
      else tSesion.current = setTimeout(enviar, 700);
    },
    [commit, persistir, usuario.email],
  );

  // Al arrancar: si la copia local del mismo entreno es más reciente que la del servidor, gana la local.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(claveSesion(usuario.email));
      const srv = inicial.sesion as SesionLocal | null;
      if (!raw) return;
      const loc = JSON.parse(raw) as SesionLocal;
      if (srv && loc && loc.id === srv.id && (loc.t || 0) > (srv.t || 0)) setSesion(loc, { ya: true });
      else if (!srv) localStorage.removeItem(claveSesion(usuario.email));
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tema
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    setSistemaClaro(mq.matches);
    const f = () => setSistemaClaro(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  const tema = estado.ajustes.tema;
  const claro = tema === "claro" || (tema === "auto" && sistemaClaro);
  useEffect(() => {
    document.body.classList.toggle("light", claro);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", claro ? "#f1f4fa" : "#0f1420");
  }, [claro]);

  // Pantalla encendida durante el entreno
  const haySesion = !!estado.sesion;
  useEffect(() => {
    if (!haySesion || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let vivo = true;
    const pedir = async () => {
      if (document.visibilityState !== "visible" || lock) return;
      try {
        const l = await navigator.wakeLock.request("screen");
        if (!vivo) return void l.release();
        lock = l;
        l.addEventListener("release", () => (lock = null));
      } catch {}
    };
    pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => {
      vivo = false;
      document.removeEventListener("visibilitychange", pedir);
      lock?.release().catch(() => {});
    };
  }, [haySesion]);

  const rutinaActiva = useMemo(() => estado.rutinas.find((r) => r.id === estado.ajustes.rutinaActiva) || estado.rutinas[0] || null, [estado.rutinas, estado.ajustes.rutinaActiva]);

  const snapshot = useCallback(() => ref.current, []);
  const restaurar = useCallback(
    (s: EstadoApp) => {
      setDatos(s.datos);
      if (s.rutinas !== ref.current.rutinas) setRutinas(s.rutinas);
      if (s.sesion !== ref.current.sesion) setSesion(s.sesion, { ya: true });
      const a = ref.current.ajustes;
      if (s.ajustes.videosPropios !== a.videosPropios || s.ajustes.videosOcultos !== a.videosOcultos || s.ajustes.rutinaActiva !== a.rutinaActiva)
        setAjustes({ videosPropios: s.ajustes.videosPropios, videosOcultos: s.ajustes.videosOcultos, rutinaActiva: s.ajustes.rutinaActiva });
    },
    [setDatos, setRutinas, setSesion, setAjustes],
  );
  const ofrecerDeshacer = useCallback(
    (msg: string, snap: EstadoApp, tiempo?: number) => {
      ui.toast(msg, "ok", {
        accion: "Deshacer",
        tiempo: tiempo || 7000,
        onClick: () => {
          restaurar(snap);
          ui.toast("Cambio deshecho");
        },
      });
    },
    [ui, restaurar],
  );
  const elegirRutina = useCallback((id: string) => setAjustes({ rutinaActiva: id }), [setAjustes]);
  const empezarEntrenoDe = useCallback(
    (r: Rutina) => {
      setSesion(crearSesion(ref.current.datos, r), { ya: true });
      ui.toast("Entreno iniciado: " + r.nombre);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [setSesion, ui],
  );

  const valor: Store = { ...estado, usuario, claro, rutinaActiva, setDatos, setRutinas, setSesion, setAjustes, elegirRutina, empezarEntrenoDe, snapshot, ofrecerDeshacer, editarId, setEditarId, ejProgreso, setEjProgreso };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
