"use client";
// Gráficas con Chart.js; los colores salen del tema activo.
import Chart from "chart.js/auto";
import type { ChartConfiguration } from "chart.js";
import { useEffect, useRef } from "react";
import { fmt } from "@/lib/gym/core";
import { useGym } from "./store";

Chart.defaults.font.family = "Inter,system-ui,sans-serif";

export type Colores = { muted: string; grid: string; primary: string; green: string; panel: string; text: string; panel2: string };
function coloresTema(): Colores {
  const cs = getComputedStyle(document.body),
    g = (n: string) => cs.getPropertyValue(n).trim();
  return { muted: g("--muted"), grid: g("--border"), primary: g("--primary"), green: g("--green"), panel: g("--panel"), text: g("--text"), panel2: g("--panel2") };
}
export function conAlfa(hex: string, a: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function opcionesEjes(c: Colores, extra: Record<string, unknown> = {}): any {
  return {
    plugins: { legend: { display: false }, tooltip: { backgroundColor: c.panel2, borderColor: c.grid, borderWidth: 1, titleColor: c.text, bodyColor: c.text, padding: 10, displayColors: false } },
    scales: {
      x: { grid: { display: false }, border: { display: false }, ticks: { color: c.muted, font: { size: 12 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 6 } },
      y: { beginAtZero: true, grid: { color: conAlfa(c.grid, 0.5) }, border: { display: false }, ticks: { color: c.muted, font: { size: 12 }, maxTicksLimit: 4 } },
    },
    ...extra,
  };
}
export function configLinea(c: Colores, ctx: CanvasRenderingContext2D, labels: string[], valores: number[], color: string, etiqueta: string, desdeCero = false): ChartConfiguration {
  const grad = ctx.createLinearGradient(0, 0, 0, 280);
  grad.addColorStop(0, conAlfa(color, 0.35));
  grad.addColorStop(1, conAlfa(color, 0));
  const opts = opcionesEjes(c);
  // Eje ajustado al rango: de 55 a 65 kg es mucho progreso y desde cero parecería una línea plana.
  opts.scales.y.beginAtZero = desdeCero;
  opts.scales.y.grace = "15%";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  opts.plugins.tooltip.callbacks = { label: (i: any) => fmt(i.parsed.y) + " " + etiqueta };
  return {
    type: "line",
    data: { labels, datasets: [{ data: valores, borderColor: color, borderWidth: 3, backgroundColor: grad, tension: 0.2, fill: true, pointRadius: valores.length > 40 ? 0 : 3.5, pointHoverRadius: 5, pointBackgroundColor: color, pointHitRadius: 16 }] },
    options: opts,
  };
}

/** `construir` devuelve la configuración, o null si no hay datos (se muestra `vacio`). `deps` decide cuándo se repinta. */
export function Grafica({ construir, deps, vacio, titulo }: { titulo: string;  construir: (c: Colores, ctx: CanvasRenderingContext2D) => ChartConfiguration | null; deps: unknown[]; vacio: string }) {
  const { claro } = useGym();
  const canvas = useRef<HTMLCanvasElement>(null);
  const aviso = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const cfg = construir(coloresTema(), cv.getContext("2d")!);
    cv.style.display = cfg ? "" : "none";
    if (aviso.current) aviso.current.hidden = !!cfg;
    if (!cfg) return;
    const ch = new Chart(cv, { ...cfg, options: { responsive: true, maintainAspectRatio: false, animation: { duration: 350 }, ...cfg.options } });
    return () => ch.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claro, ...deps]);
  return (
    <>
      <canvas ref={canvas} role="img" aria-label={titulo} />
      <div className="empty chart-empty" ref={aviso} hidden>{vacio}</div>
    </>
  );
}
