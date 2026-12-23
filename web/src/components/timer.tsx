"use client";
// Temporizador de descanso (reloj basado en la hora real). Aparece al marcar una serie.
// En la pantalla de entreno va dentro de la barra de sesión; en el resto, flota abajo.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Ic } from "./icons";
import { useGym } from "./store";
import { vibrar } from "./ui";

type TimerApi = { iniciarDescanso: () => void; ocultar: () => void; anclar: () => () => void };
type Vista = { visible: boolean; corriendo: boolean; seg: number; total: number; alternar: () => void; sumar: (d: number) => void; ocultar: () => void };
const Ctx = createContext<TimerApi | null>(null);
const VistaCtx = createContext<Vista | null>(null);
export const useTimer = () => useContext(Ctx)!;

function sonidoFin() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const C = window.AudioContext || (window as any).webkitAudioContext;
    if (!C) return;
    const ctx = new C(),
      osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.value = 0.12;
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
    setTimeout(() => ctx.close().catch(() => {}), 600);
  } catch {}
}

export function TimerProvider({ children }: { children: ReactNode }) {
  const { ajustes } = useGym();
  const descanso = ajustes.descanso;
  const [visible, setVisible] = useState(false);
  const [anclas, setAnclas] = useState(0);
  const [total, setTotal] = useState(descanso);
  const [seg, setSeg] = useState(descanso);
  const [corriendo, setCorriendo] = useState(false);
  const finEn = useRef<number | null>(null);
  const tOcultar = useRef<ReturnType<typeof setTimeout> | null>(null);
  const descansoRef = useRef(descanso);
  descansoRef.current = descanso;

  // Si cambia el descanso en Herramientas y el reloj está parado, se pone al día
  useEffect(() => {
    if (!finEn.current) {
      setTotal(descanso);
      setSeg(descanso);
    }
  }, [descanso]);

  useEffect(() => {
    if (!corriendo) return;
    const tick = () => {
      if (!finEn.current) return;
      const s = Math.max(0, Math.ceil((finEn.current - Date.now()) / 1000));
      setSeg(s);
      if (s <= 0) {
        finEn.current = null;
        setCorriendo(false);
        vibrar([250, 120, 250]);
        sonidoFin();
        if (tOcultar.current) clearTimeout(tOcultar.current);
        tOcultar.current = setTimeout(() => {
          if (!finEn.current) setVisible(false);
        }, 4000);
      }
    };
    const iv = setInterval(tick, 250);
    tick();
    return () => clearInterval(iv);
  }, [corriendo]);

  const detener = useCallback(() => {
    finEn.current = null;
    setCorriendo(false);
  }, []);
  const iniciarDescanso = useCallback(() => {
    if (tOcultar.current) clearTimeout(tOcultar.current);
    const t = descansoRef.current;
    setTotal(t);
    setSeg(t);
    finEn.current = Date.now() + t * 1000;
    setCorriendo(true);
    setVisible(true);
  }, []);
  const ocultar = useCallback(() => {
    detener();
    setVisible(false);
  }, [detener]);
  const anclar = useCallback(() => {
    setAnclas((n) => n + 1);
    return () => setAnclas((n) => n - 1);
  }, []);
  const api = useMemo(() => ({ iniciarDescanso, ocultar, anclar }), [iniciarDescanso, ocultar, anclar]);

  const alternar = () => {
    if (corriendo) {
      setSeg(Math.max(0, Math.ceil(((finEn.current || Date.now()) - Date.now()) / 1000)));
      return detener();
    }
    const s = seg <= 0 ? total : seg;
    setSeg(s);
    finEn.current = Date.now() + s * 1000;
    if (tOcultar.current) clearTimeout(tOcultar.current);
    setCorriendo(true);
  };
  const sumar = (d: number) => {
    const s = Math.max(0, seg + d);
    if (finEn.current) finEn.current += d * 1000;
    setSeg(s);
    setTotal((t) => Math.max(t, s));
  };
  return (
    <Ctx.Provider value={api}>
      <VistaCtx.Provider value={{ visible, corriendo, seg: Math.max(0, Math.ceil(seg)), total, alternar, sumar, ocultar }}>
        {children}
        {visible && !anclas && <div className="floating-rest visible"><Descanso /></div>}
      </VistaCtx.Provider>
    </Ctx.Provider>
  );
}

function Descanso() {
  const t = useContext(VistaCtx)!;
  return (
    <div className="descanso" role="region" aria-label="Descanso">
      <div className="float-main">
        <div className={"float-time" + (t.seg === 0 ? " finished" : "")} role="timer" aria-live="off">
          {t.seg === 0 ? "¡A por la siguiente!" : String(Math.floor(t.seg / 60)) + ":" + String(t.seg % 60).padStart(2, "0")}
        </div>
        <div className="float-progress" aria-hidden="true">
          <div style={{ width: (t.total > 0 ? Math.min(100, (t.seg / t.total) * 100) : 0) + "%" }} />
        </div>
      </div>
      <span className="sr-only" role="status">{t.seg === 0 ? "Descanso terminado" : ""}</span>
      <div className="float-actions">
        <button className="btn secondary" type="button" aria-label="Quitar 15 segundos" onClick={() => t.sumar(-15)}>−15</button>
        <button className="btn secondary" type="button" aria-label="Añadir 15 segundos" onClick={() => t.sumar(15)}>+15</button>
        <button className="btn secondary" type="button" aria-label={t.corriendo ? "Pausar descanso" : "Reanudar descanso"} onClick={t.alternar}><Ic n={t.corriendo ? "pause" : "play"} /></button>
        <button className="btn secondary" type="button" aria-label="Saltar descanso" onClick={t.ocultar}><Ic n="x" /></button>
      </div>
    </div>
  );
}
/** Sitio propio para el descanso dentro de una pantalla: mientras esté montado, no flota. */
export function DescansoAnclado() {
  const { anclar } = useTimer();
  const t = useContext(VistaCtx)!;
  useEffect(() => anclar(), [anclar]);
  return t.visible ? <Descanso /> : null;
}
