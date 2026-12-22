"use client";
// Temporizador de descanso (reloj basado en la hora real). Aparece al marcar una serie.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Ic } from "./icons";
import { useGym } from "./store";
import { useUI, vibrar } from "./ui";

type TimerApi = { iniciarDescanso: () => void; ocultar: () => void };
const Ctx = createContext<TimerApi | null>(null);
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
  const { ajustes, setAjustes } = useGym();
  const ui = useUI();
  const descanso = ajustes.descanso;
  const [visible, setVisible] = useState(false);
  const [expandido, setExpandido] = useState(false);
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
        ui.toast("¡Descanso terminado! A por la siguiente serie");
        if (tOcultar.current) clearTimeout(tOcultar.current);
        tOcultar.current = setTimeout(() => {
          if (!finEn.current) setVisible(false);
        }, 4000);
      }
    };
    const iv = setInterval(tick, 250);
    tick();
    return () => clearInterval(iv);
  }, [corriendo, ui]);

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
    setExpandido(false);
  }, [detener]);
  const api = useMemo(() => ({ iniciarDescanso, ocultar }), [iniciarDescanso, ocultar]);

  const preset = (v: number) => {
    detener();
    setSeg(v);
    setTotal(v);
    setAjustes({ descanso: v });
  };
  const safe = Math.max(0, Math.ceil(seg));
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className={"floating-rest" + (visible ? " visible" : "") + (visible && expandido ? " expanded" : "")} role="region" aria-label="Temporizador de descanso">
        <div className="float-main">
          <div className="float-label">Descanso</div>
          <div className={"float-time" + (corriendo ? " running" : "") + (safe === 0 ? " finished" : "")} role="timer" aria-live="off">
            {String(Math.floor(safe / 60)).padStart(2, "0")}:{String(safe % 60).padStart(2, "0")}
          </div>
          <div className="float-progress" aria-hidden="true">
            <div style={{ width: (total > 0 ? Math.max(0, Math.min(100, (safe / total) * 100)) : 0) + "%" }} />
          </div>
        </div>
        <div className="float-actions">
          <button className="btn green" type="button" aria-label="Iniciar descanso" onClick={() => { if (corriendo) return; const s = seg <= 0 ? total : seg; setSeg(s); finEn.current = Date.now() + s * 1000; setCorriendo(true); }}>
            <Ic n="play" />
          </button>
          <button className="btn secondary" type="button" aria-label="Pausar descanso" onClick={() => { if (finEn.current) setSeg(Math.max(0, Math.ceil((finEn.current - Date.now()) / 1000))); detener(); }}>
            <Ic n="pause" />
          </button>
          <button className="btn secondary" type="button" aria-label="Reiniciar descanso" onClick={() => { detener(); setSeg(descanso); setTotal(descanso); }}>
            <Ic n="reset" />
          </button>
          <button className="btn secondary" type="button" aria-label="Ocultar temporizador" onClick={ocultar}>
            <Ic n="x" />
          </button>
          <button type="button" className="float-toggle" aria-label="Elegir duración del descanso" aria-expanded={expandido} onClick={() => setExpandido((x) => !x)}>
            <Ic n="chev-u" />
          </button>
        </div>
        <div className="float-settings" aria-label="Seleccionar duración del descanso">
          {[60, 90, 120, 180].map((v) => (
            <button key={v} className={"btn secondary timerPreset" + (total === v ? " active" : "")} type="button" onClick={() => preset(v)}>
              {v} s
            </button>
          ))}
        </div>
      </div>
    </Ctx.Provider>
  );
}
