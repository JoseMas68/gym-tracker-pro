"use client";
import Link from "next/link";
import { Ic } from "@/components/icons";

const ENLACES = [
  { r: "/rutina", i: "list", t: "Rutina", d: "Planifica tus días de entrenamiento" },
  { r: "/musculos", i: "pulse", t: "Músculos", d: "Series por semana y mapa de fatiga" },
  { r: "/herramientas", i: "sliders", t: "Herramientas", d: "Copia de seguridad, descanso, apariencia, ejercicios" },
  { r: "/cuenta", i: "cloud", t: "Cuenta", d: "Tu sesión y preferencias de recomendaciones" },
];
export default function PaginaMas() {
  return (
    <section className="page active">
      <h2 className="page-title">Más</h2>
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
