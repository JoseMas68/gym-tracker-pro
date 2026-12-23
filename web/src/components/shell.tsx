"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { EstadoApp } from "@/lib/gym/estado";
import { Ic } from "./icons";
import { GymProvider, useGym } from "./store";
import { TimerProvider } from "./timer";
import { UIHost, UIProvider } from "./ui";

const PAGINAS: { ruta: string; titulo: string; icono: string }[] = [
  { ruta: "/", titulo: "Inicio", icono: "home" },
  { ruta: "/entrenamiento", titulo: "Entrenamiento", icono: "dumbbell" },
  { ruta: "/plan", titulo: "Plan", icono: "calendar" },
  { ruta: "/rutina", titulo: "Rutina", icono: "list" },
  { ruta: "/progreso", titulo: "Progreso", icono: "trend" },
  { ruta: "/musculos", titulo: "Músculos", icono: "pulse" },
  { ruta: "/cuerpo", titulo: "Cuerpo", icono: "scale" },
  { ruta: "/historial", titulo: "Historial", icono: "clock" },
  { ruta: "/herramientas", titulo: "Herramientas", icono: "sliders" },
];
const TITULOS: Record<string, string> = { ...Object.fromEntries(PAGINAS.map((p) => [p.ruta, p.titulo])), "/mas": "Más", "/cuenta": "Cuenta", "/ejercicios": "Ejercicios" };
const TAB_DE: Record<string, string> = { "/plan": "/mas", "/rutina": "/mas", "/musculos": "/mas", "/herramientas": "/mas", "/cuenta": "/mas", "/cuerpo": "/mas", "/ejercicios": "/mas" };

export function AppShell({ inicial, usuario, children }: { inicial: EstadoApp; usuario: { nombre: string; email: string }; children: ReactNode }) {
  return (
    <UIProvider>
      <GymProvider inicial={inicial} usuario={usuario}>
        <TimerProvider>
          <Marco>{children}</Marco>
          <UIHost />
        </TimerProvider>
      </GymProvider>
    </UIProvider>
  );
}

function Marco({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const { usuario } = useGym();
  const tab = TAB_DE[ruta] || ruta;
  const activa = ruta === "/ejercicios" ? "/herramientas" : ruta;

  // Que la barra de sesión se pegue justo debajo de la barra superior
  useEffect(() => {
    const fijar = () => {
      const tb = document.querySelector<HTMLElement>(".topbar");
      const h = tb && getComputedStyle(tb).display !== "none" ? tb.offsetHeight : 0;
      document.documentElement.style.setProperty("--sticky-top", h + "px");
    };
    fijar();
    window.addEventListener("resize", fijar);
    return () => window.removeEventListener("resize", fijar);
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [ruta]);
  // Las pantallas se pintan solo en el navegador: fechas y formatos dependen de su zona horaria.
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);

  const Tab = ({ r, icono, txt, centro }: { r: string; icono: string; txt: string; centro?: boolean }) => (
    <Link href={r} className={"tab" + (centro ? " center" : "") + (tab === r ? " active" : "")} aria-current={tab === r ? "page" : undefined} style={{ textDecoration: "none" }}>
      {centro ? <span className="fab"><Ic n={icono} /></span> : <Ic n={icono} />}
      <span className="lbl">{txt}</span>
    </Link>
  );
  return (
    <>
      <div className="app">
        <header className="top">
          <div className="brand">
            <div className="brand-mark"><Ic n="dumbbell" /></div>
            <div className="logo">Gym Tracker Pro</div>
          </div>
          <div className="top-acciones">
            <EstadoGuardado />
            <BotonTema />
            <Link href="/cuenta" className="pill" aria-current={ruta === "/cuenta" ? "page" : undefined}><Ic n="user" />{usuario.nombre || usuario.email}</Link>
          </div>
        </header>
        <div className="topbar">
          <div className="left">
            <div className="brand-mark"><Ic n="dumbbell" /></div>
            <h1>{TITULOS[ruta] || "Gym Tracker"}</h1>
          </div>
          <div className="top-acciones"><EstadoGuardado /><BotonTema /></div>
        </div>
        <nav id="menuPrincipal" aria-label="Menú principal">
          {PAGINAS.map((p) => (
            <Link key={p.ruta} href={p.ruta} className={"nav-btn" + (activa === p.ruta ? " active" : "")} aria-current={activa === p.ruta ? "page" : undefined} style={{ textDecoration: "none" }}>
              <Ic n={p.icono} />
              {p.titulo}
            </Link>
          ))}
        </nav>
        {montado ? children : <Esqueleto />}
      </div>
      <nav className="tabbar" aria-label="Navegación principal">
        <Tab r="/" icono="home" txt="Inicio" />
        <Tab r="/progreso" icono="trend" txt="Progreso" />
        <Tab r="/entrenamiento" icono="dumbbell" txt="Entreno" centro />
        <Tab r="/historial" icono="clock" txt="Historial" />
        <Tab r="/mas" icono="more" txt="Más" />
      </nav>
    </>
  );
}

function Esqueleto() {
  return (
    <div className="esqueleto" role="status" aria-label="Cargando tus datos">
      <div className="card" /><div className="card" /><div className="card" />
    </div>
  );
}
/** Dice si lo último que has hecho ya está en el servidor. Si no, deja reintentarlo. */
function EstadoGuardado() {
  const { guardado, sincronizar } = useGym();
  // Un guardado normal dura un instante: solo se enseña si tarda.
  const [tarda, setTarda] = useState(false);
  useEffect(() => {
    if (guardado !== "guardando") return setTarda(false);
    const t = setTimeout(() => setTarda(true), 600);
    return () => clearTimeout(t);
  }, [guardado]);
  if (guardado === "pendiente")
    return (
      <button type="button" className="guardado pendiente" onClick={() => void sincronizar()} title="Los cambios están a salvo en este dispositivo y se enviarán solos en cuanto haya conexión.">
        <Ic n="refresh" />Sin enviar<span className="largo"> · Reintentar</span>
      </button>
    );
  return <span className="guardado" role="status">{tarda ? "Guardando…" : ""}</span>;
}
function BotonTema() {
  const { claro, setAjustes } = useGym();
  return (
    <button type="button" className="icon-btn" aria-label={claro ? "Usar tema oscuro" : "Usar tema claro"} onClick={() => setAjustes({ tema: claro ? "oscuro" : "claro" })}>
      <Ic n={claro ? "moon" : "sun"} />
    </button>
  );
}
