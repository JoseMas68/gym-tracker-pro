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
  { ruta: "/rutina", titulo: "Rutina", icono: "list" },
  { ruta: "/progreso", titulo: "Progreso", icono: "trend" },
  { ruta: "/musculos", titulo: "Músculos", icono: "pulse" },
  { ruta: "/historial", titulo: "Historial", icono: "clock" },
  { ruta: "/herramientas", titulo: "Herramientas", icono: "sliders" },
  { ruta: "/cuenta", titulo: "Cuenta", icono: "cloud" },
];
const TITULOS: Record<string, string> = { ...Object.fromEntries(PAGINAS.map((p) => [p.ruta, p.titulo])), "/mas": "Más" };
const TAB_DE: Record<string, string> = { "/rutina": "/mas", "/musculos": "/mas", "/herramientas": "/mas", "/cuenta": "/mas" };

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
  const { claro, setAjustes, usuario } = useGym();
  const tab = TAB_DE[ruta] || ruta;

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
    <Link href={r} className={"tab" + (centro ? " center" : "") + (tab === r ? " active" : "")} aria-label={centro ? txt : undefined} style={{ textDecoration: "none" }}>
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
            <div>
              <div className="logo">GYM TRACKER <span>PRO</span></div>
              <div className="subtitle">Tu evolución. Tu fuerza. Tu progreso.</div>
            </div>
          </div>
          <span className="pill">● {usuario.nombre || usuario.email}</span>
        </header>
        <div className="topbar">
          <div className="left">
            <div className="brand-mark"><Ic n="dumbbell" /></div>
            <h1>{TITULOS[ruta] || "Gym Tracker"}</h1>
          </div>
          <button type="button" className="icon-btn" aria-label="Cambiar entre tema claro y oscuro" onClick={() => setAjustes({ tema: claro ? "oscuro" : "claro" })}>
            <Ic n={claro ? "moon" : "sun"} />
          </button>
        </div>
        <nav id="menuPrincipal" aria-label="Menú principal">
          {PAGINAS.map((p) => (
            <Link key={p.ruta} href={p.ruta} className={"nav-btn" + (ruta === p.ruta ? " active" : "")} style={{ textDecoration: "none" }}>
              <Ic n={p.icono} />
              {p.titulo}
            </Link>
          ))}
        </nav>
        {montado ? children : null}
        <footer>GYM TRACKER PRO · v5.0</footer>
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
