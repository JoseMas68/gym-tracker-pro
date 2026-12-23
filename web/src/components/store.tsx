"use client";
// Estado de la app en el cliente. Cada cambio se aplica al momento en pantalla (optimista)
// y pasa a una cola (lib/gym/pendientes.ts) que se guarda en el dispositivo y se envía a la BD con
// acciones de servidor. Si el envío falla se reintenta: nada se pierde por quedarse sin cobertura.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { activarPlan, borrarPlan, cargarPlanes, guardarAjustes, guardarCambiosHistorial, guardarEjercicios, guardarMedidas, guardarRutinas, guardarSesion, moverDiaPlan } from "@/actions/gym";
import { crearCatalogo, type Catalogo, type Ejercicio } from "@/lib/gym/catalogo";
import { hoyISO, type Registro } from "@/lib/gym/core";
import type { Medida } from "@/lib/gym/medidas";
import { aplicarPendientes, confirmar, contarPendientes, diferencias, leerPendientes, partir, sinPendientes, type Pendientes, type SesionLocal, revertir } from "@/lib/gym/pendientes";
import type { Ajustes, EstadoApp } from "@/lib/gym/estado";
import { rutinaDeDia, type DiaPlan, type Plan } from "@/lib/gym/plan";
import { crearSesion, rutinasPorDefecto, type Rutina, type Sesion } from "@/lib/gym/rutinas";
import { useUI } from "./ui";

export type Guardado = "guardado" | "guardando" | "pendiente";
type Store = EstadoApp & {
  usuario: { nombre: string; email: string };
  claro: boolean;
  cat: Catalogo;
  guardado: Guardado;
  /** Envía ya lo que falte. Devuelve si ha quedado todo confirmado. */
  sincronizar: () => Promise<boolean>;
  setMedidas: (next: Medida[]) => void;
  setPropios: (next: Ejercicio[]) => void;
  rutinaActiva: Rutina | null;
  setDatos: (next: Registro[]) => void;
  setRutinas: (next: Rutina[]) => void;
  setSesion: (next: Sesion | null, opt?: { ya?: boolean }) => void;
  setAjustes: (p: Partial<Ajustes>) => void;
  elegirRutina: (id: string) => void;
  empezarEntrenoDe: (r: Rutina) => void;
  empezarDia: (d: DiaPlan) => void;
  /** Cambios en el plan: necesitan conexión. Devuelven si se han guardado. */
  plan: { activar: (id: string) => Promise<boolean>; descartar: (id: string) => Promise<boolean>; mover: (de: string, a: string | null) => Promise<boolean> };
  snapshot: () => EstadoApp;
  ofrecerDeshacer: (msg: string, snap: EstadoApp, tiempo?: number) => void;
  // estado de paso entre pantallas
  ejProgreso: string;
  setEjProgreso: (n: string) => void;
};
const Ctx = createContext<Store | null>(null);
export function useGym(): Store {
  const c = useContext(Ctx);
  if (!c) throw new Error("useGym fuera de GymProvider");
  return c;
}

export const clavePendientes = (email: string) => "gymPendientes:" + email;
const REINTENTOS = [3000, 10_000, 30_000, 60_000];

export function GymProvider({ inicial, usuario, children }: { inicial: EstadoApp; usuario: { nombre: string; email: string }; children: ReactNode }) {
  const ui = useUI();
  const [estado, setEstado] = useState<EstadoApp>(inicial);
  const ref = useRef<EstadoApp>(inicial);
  const pend = useRef<Pendientes>(sinPendientes());
  const enCurso = useRef<Promise<boolean> | null>(null);
  const tEnvio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fallos = useRef(0);
  const [guardado, setGuardado] = useState<Guardado>("guardado");
  const [ejProgreso, setEjProgreso] = useState("");
  const [sistemaClaro, setSistemaClaro] = useState(false);
  const clave = clavePendientes(usuario.email);

  const commit = useCallback((next: EstadoApp) => {
    ref.current = next;
    setEstado(next);
  }, []);
  const anotar = useCallback(() => {
    try {
      if (contarPendientes(pend.current)) localStorage.setItem(clave, JSON.stringify(pend.current));
      else localStorage.removeItem(clave);
    } catch {} // sin espacio o en modo privado: la cola sigue en memoria
  }, [clave]);

  /** Envía la cola. Cada parte va por separado para que un fallo en una no retenga a las demás. */
  const enviar = useCallback((): Promise<boolean> => {
    if (enCurso.current) return enCurso.current;
    if (tEnvio.current) clearTimeout(tEnvio.current);
    tEnvio.current = null;
    if (!contarPendientes(pend.current)) return Promise.resolve(true);
    setGuardado("guardando");
    const trabajo = async () => {
      const p = pend.current;
      let ok = true;
      const parte = async (accion: () => Promise<unknown>, hecho: () => void) => {
        try {
          await accion();
          hecho();
          anotar();
        } catch (e) {
          ok = false;
          console.warn("No se pudo guardar; se reintentará", e);
        }
      };
      if (Object.keys(p.datos).length) {
        const { altas, bajas } = partir(p.datos);
        await parte(() => guardarCambiosHistorial(altas, bajas), () => (pend.current = { ...pend.current, datos: confirmar(pend.current.datos, p.datos) }));
      }
      if (Object.keys(p.medidas).length) {
        const { altas, bajas } = partir(p.medidas);
        await parte(() => guardarMedidas(altas, bajas), () => (pend.current = { ...pend.current, medidas: confirmar(pend.current.medidas, p.medidas) }));
      }
      if (Object.keys(p.propios).length) {
        const { altas, bajas } = partir(p.propios);
        await parte(() => guardarEjercicios(altas, bajas), () => (pend.current = { ...pend.current, propios: confirmar(pend.current.propios, p.propios) }));
      }
      if (p.rutinas) await parte(() => guardarRutinas(p.rutinas!), () => { if (pend.current.rutinas === p.rutinas) pend.current = { ...pend.current, rutinas: undefined }; });
      if (p.ajustes) await parte(() => guardarAjustes(p.ajustes!), () => { if (pend.current.ajustes === p.ajustes) pend.current = { ...pend.current, ajustes: undefined }; });
      // El entreno en curso va el último: no se borra del servidor hasta haber intentado guardar sus registros.
      if (p.sesion && (ok || p.sesion.v)) await parte(() => guardarSesion(p.sesion!.v), () => { if (pend.current.sesion === p.sesion) pend.current = { ...pend.current, sesion: undefined }; });
      return ok;
    };
    enCurso.current = trabajo().then((ok) => {
      enCurso.current = null;
      const quedan = contarPendientes(pend.current) > 0;
      fallos.current = ok ? 0 : fallos.current + 1;
      setGuardado(!ok ? "pendiente" : quedan ? "guardando" : "guardado");
      if (quedan && !tEnvio.current) tEnvio.current = setTimeout(() => void enviar(), ok ? 0 : REINTENTOS[Math.min(fallos.current, REINTENTOS.length) - 1]);
      return ok && !quedan;
    });
    return enCurso.current;
  }, [anotar]);
  const encolar = useCallback(
    (p: Partial<Pendientes>, espera = 0) => {
      pend.current = { ...pend.current, ...p };
      anotar();
      if (enCurso.current) return; // al terminar el envío en marcha se manda lo que quede
      // Con el servidor sin responder se respeta la espera del reintento; si no, se envía ya.
      if (fallos.current && tEnvio.current) return;
      if (tEnvio.current) clearTimeout(tEnvio.current);
      tEnvio.current = setTimeout(() => void enviar(), espera);
    },
    [anotar, enviar],
  );
  const sincronizar = useCallback(async () => {
    await enCurso.current;
    return enviar();
  }, [enviar]);

  const setDatos = useCallback(
    (next: Registro[]) => {
      const c = diferencias(ref.current.datos, next, (r) => r.id);
      commit({ ...ref.current, datos: next });
      if (Object.keys(c).length) encolar({ datos: { ...pend.current.datos, ...c } });
    },
    [commit, encolar],
  );
  const setMedidas = useCallback(
    (next: Medida[]) => {
      const c = diferencias(ref.current.medidas, next, (m) => m.fecha);
      commit({ ...ref.current, medidas: next });
      if (Object.keys(c).length) encolar({ medidas: { ...pend.current.medidas, ...c } });
    },
    [commit, encolar],
  );
  const setPropios = useCallback(
    (next: Ejercicio[]) => {
      const c = diferencias(ref.current.propios, next, (e) => e.id);
      commit({ ...ref.current, propios: next });
      if (Object.keys(c).length) encolar({ propios: { ...pend.current.propios, ...c } });
    },
    [commit, encolar],
  );
  const setRutinas = useCallback(
    (next: Rutina[]) => {
      const rutinas = next.length ? next : rutinasPorDefecto();
      commit({ ...ref.current, rutinas });
      encolar({ rutinas });
    },
    [commit, encolar],
  );
  const setAjustes = useCallback(
    (p: Partial<Ajustes>) => {
      commit({ ...ref.current, ajustes: { ...ref.current.ajustes, ...p } });
      encolar({ ajustes: { ...pend.current.ajustes, ...p } });
    },
    [commit, encolar],
  );
  const setSesion = useCallback(
    (next: Sesion | null, opt: { ya?: boolean } = {}) => {
      const s: SesionLocal | null = next ? { ...next, t: Date.now() } : null;
      commit({ ...ref.current, sesion: s });
      encolar({ sesion: { v: s } }, opt.ya || !s ? 0 : 700);
    },
    [commit, encolar],
  );

  // Al arrancar: lo que quedó sin confirmar en este dispositivo se pone encima y se envía.
  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(clave);
    } catch {}
    const p = leerPendientes(raw);
    if (contarPendientes(p)) {
      pend.current = p;
      commit(aplicarPendientes(ref.current, p));
      void enviar();
    }
    const reintentar = () => {
      if (document.visibilityState === "visible" && contarPendientes(pend.current)) void enviar();
    };
    window.addEventListener("online", reintentar);
    document.addEventListener("visibilitychange", reintentar);
    return () => {
      window.removeEventListener("online", reintentar);
      document.removeEventListener("visibilitychange", reintentar);
    };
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

  const cat = useMemo(() => crearCatalogo(estado.propios), [estado.propios]);
  const snapshot = useCallback(() => ref.current, []);
  const restaurar = useCallback(
    (antes: EstadoApp, tras: EstadoApp) => {
      const x = ref.current,
        s = revertir(x, antes, tras);
      if (s.datos !== x.datos) setDatos(s.datos);
      if (antes.medidas !== tras.medidas) setMedidas(s.medidas);
      if (s.propios !== x.propios) setPropios(s.propios);
      if (s.rutinas !== x.rutinas) setRutinas(s.rutinas);
      if (s.sesion !== x.sesion) setSesion(s.sesion, { ya: true });
      if (antes.ajustes !== tras.ajustes) setAjustes(s.ajustes);
    },
    [setDatos, setMedidas, setPropios, setRutinas, setSesion, setAjustes],
  );
  /** Se llama justo después del cambio, con la foto de antes. */
  const ofrecerDeshacer = useCallback(
    (msg: string, snap: EstadoApp, tiempo?: number) => {
      const tras = ref.current;
      ui.toast(msg, "ok", {
        accion: "Deshacer",
        tiempo: tiempo || 7000,
        onClick: () => {
          restaurar(snap, tras);
          ui.toast("Cambio deshecho");
        },
      });
    },
    [ui, restaurar],
  );
  const elegirRutina = useCallback((id: string) => setAjustes({ rutinaActiva: id }), [setAjustes]);
  const empezarEntrenoDe = useCallback(
    (r: Rutina) => {
      setSesion(crearSesion(ref.current.datos, r, ref.current.ajustes.periodizar), { ya: true });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [setSesion, ui],
  );

  const empezarDia = useCallback(
    (d: DiaPlan) => {
      setSesion(crearSesion(ref.current.datos, rutinaDeDia(d), false, d.descarga ? "descarga" : "carga"), { ya: true });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [setSesion],
  );
  // El plan lo puede cambiar también la IA, así que manda siempre lo que devuelve el servidor.
  const plan = useMemo(() => {
    const con = async (accion: () => Promise<Plan[]>) => {
      try {
        const planes = await accion();
        commit({ ...ref.current, planes });
        return true;
      } catch {
        ui.toast("No se pudo cambiar el plan. Revisa la conexión e inténtalo de nuevo.", "err");
        return false;
      }
    };
    return {
      activar: (id: string) => con(() => activarPlan(id, hoyISO())),
      descartar: (id: string) => con(() => borrarPlan(id)),
      mover: (de: string, a: string | null) => con(() => moverDiaPlan(de, a)),
    };
  }, [commit, ui]);
  // Al volver a la app (por ejemplo, desde el asistente) se miran las propuestas nuevas.
  useEffect(() => {
    let vez = 0;
    const mirar = async () => {
      if (document.visibilityState !== "visible") return;
      const esta = ++vez;
      try {
        const planes = await cargarPlanes();
        if (esta === vez && JSON.stringify(planes) !== JSON.stringify(ref.current.planes)) commit({ ...ref.current, planes });
      } catch {} // sin conexión se queda lo que había
    };
    document.addEventListener("visibilitychange", mirar);
    return () => document.removeEventListener("visibilitychange", mirar);
  }, [commit]);

  const valor: Store = { ...estado, usuario, claro, cat, guardado, sincronizar, setMedidas, setPropios, rutinaActiva, setDatos, setRutinas, setSesion, setAjustes, elegirRutina, empezarEntrenoDe, empezarDia, plan, snapshot, ofrecerDeshacer, ejProgreso, setEjProgreso };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
