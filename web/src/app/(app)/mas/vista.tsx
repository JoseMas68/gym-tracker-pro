"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Ic } from "@/components/icons";

const ENLACES = [
  { r: "/plan", i: "calendar", t: "Plan", d: "Calendario y propuestas de tu asistente de IA" },
  { r: "/rutina", i: "list", t: "Rutina", d: "Planifica tus días de entrenamiento" },
  { r: "/musculos", i: "pulse", t: "Músculos", d: "Series efectivas por semana y mapa de fatiga" },
  { r: "/cuerpo", i: "scale", t: "Cuerpo", d: "Peso, medidas y fuerza relativa" },
  { r: "/ejercicios", i: "dumbbell", t: "Ejercicios", d: "Catálogo, músculos y duplicados" },
  { r: "/herramientas", i: "sliders", t: "Herramientas", d: "Copia de seguridad, descanso y apariencia" },
  { r: "/cuenta", i: "user", t: "Cuenta", d: "Nombre, contraseña, sesiones y asistentes conectados" },
];
export default function PaginaMas() {
  // Este menú solo existe en el móvil: con pantalla ancha todo está ya en la barra de arriba.
  const router = useRouter();
  useEffect(() => {
    if (window.matchMedia("(min-width: 821px)").matches) router.replace("/");
  }, [router]);
  return (
    <section className="page active">
      <h1 className="page-title">Más</h1>
      <div className="card">
        <div className="exlist hub">
          {ENLACES.map((e) => (
            <Link href={e.r} key={e.r}>
              <div className="ico"><Ic n={e.i} /></div>
              <div className="txt"><b>{e.t}</b><small>{e.d}</small></div>
              <div className="arrow"><Ic n="chev-r" /></div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
