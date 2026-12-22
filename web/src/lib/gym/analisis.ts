// Análisis: recomendaciones, fatiga muscular y gestión de ejercicios duplicados.
import { type Registro, diasEntre, estimarRM, fmt, grupoDe, hoyISO, musculoDe, norm, sesionesEjercicio, volumen } from "./core";

export type Recomendacion = { objetivo: string; texto: string; comparacion: string; extra: string[] };
export function recomendacion(datos: Registro[], nombre: string, nivel: string, inten: string): Recomendacion | null {
  const ses = sesionesEjercicio(datos, nombre);
  if (!ses.length) return null;
  const ultima = ses[ses.length - 1],
    anterior = ses.length > 1 ? ses[ses.length - 2] : null;
  const series = ultima.sets,
    maxReps = ultima.repMax || 12;
  const todasEnRango = series.length > 0 && series.every((s) => s.reps >= maxReps);
  const rirConocido = series.filter((s) => s.rir !== null && s.rir !== undefined);
  const controlado = rirConocido.length === 0 || rirConocido.every((s) => (s.rir as number) >= 2);
  const pesoMedio = series.reduce((a, s) => a + s.peso, 0) / series.length;
  let texto: string, objetivo: string;
  if (todasEnRango && controlado) {
    const sug = Math.round(pesoMedio * 1.025 * 2) / 2;
    texto = "Has llegado al máximo de repeticiones en todas las series. Si la técnica y la recuperación son buenas, prueba un pequeño aumento de carga.";
    objetivo = "Prueba con unos " + fmt(sug) + " kg";
  } else {
    texto = "Consolida la carga actual e intenta sumar alguna repetición manteniendo una buena técnica.";
    objetivo = "Mantén unos " + fmt(pesoMedio) + " kg";
  }
  let comparacion = "";
  if (anterior) {
    const dif = volumen(ultima) - volumen(anterior);
    comparacion = dif > 0 ? "Tu volumen ha subido respecto a la sesión anterior." : dif < 0 ? "Tu volumen ha bajado respecto a la sesión anterior." : "Tu volumen se mantiene respecto a la sesión anterior.";
  }
  const extra: string[] = [];
  if (nivel !== "basico" && ses.length >= 2) {
    const u = ses.slice(-5);
    let t = 0;
    for (let i = 1; i < u.length; i++) t += (volumen(u[i]) - volumen(u[i - 1])) / (volumen(u[i - 1]) || 1);
    extra.push("Tendencia de volumen en tus últimas " + u.length + " sesiones: " + (t / (u.length - 1) >= 0 ? "+" : "") + Math.round((t / (u.length - 1)) * 100) + " % por sesión.");
  }
  if (nivel === "experto") {
    const rm = Math.max(...ultima.sets.map((s) => estimarRM(s.peso, s.reps)));
    extra.push("1RM estimado en la última sesión: " + fmt(rm) + " kg.");
  }
  if (inten === "hiit") extra.push(todasEnRango ? "Para alta intensidad, sube un 5-10 % el peso." : "Todavía hay margen de repeticiones antes de subir peso.");
  if (inten === "baja") extra.push("Con intensidad baja: mantén la carga y suma series si te recuperas bien.");
  return { objetivo, texto, comparacion, extra };
}

// ---------- Fatiga muscular ----------
export const FATIGA_DIAS: Record<string, number> = { Pecho: 2, Espalda: 2, Hombros: 2, Bíceps: 2, Tríceps: 2, Cuádriceps: 2.5, Isquiotibiales: 2.5, Glúteos: 2.5, Aductores: 1.5, Abdominales: 1.5, Gemelos: 1 };
export type EstadoFatiga = "f" | "r" | "v" | "e";
export const FATIGA_ESTADOS: Record<EstadoFatiga, { nombre: string; color: string; desc: string }> = {
  f: { nombre: "Fatigado", color: "#ff647c", desc: "Entrenado hoy" },
  r: { nombre: "En recuperación", color: "#ffba63", desc: "Aún no ha terminado de recuperarse" },
  v: { nombre: "Recuperado", color: "#31d69a", desc: "Listo para volver a entrenar" },
  e: { nombre: "Sin estímulo", color: "#5aa9ff", desc: "Sin entrenar desde hace tiempo" },
};
export type InfoFatiga = { estado: EstadoFatiga; dias: number | null; fecha: string | null };
export function estadoMuscular(datos: Registro[]): Record<string, InfoFatiga> {
  const ultima: Record<string, string> = {};
  datos.forEach((d) => {
    const m = musculoDe(d);
    if (!m || m === "Otros") return;
    if (!ultima[m] || d.fecha > ultima[m]) ultima[m] = d.fecha;
  });
  const res: Record<string, InfoFatiga> = {},
    hoy = hoyISO();
  Object.keys(FATIGA_DIAS).forEach((m) => {
    const f = ultima[m];
    if (!f) {
      res[m] = { estado: "e", dias: null, fecha: null };
      return;
    }
    const dias = Math.max(0, diasEntre(f, hoy)),
      rec = FATIGA_DIAS[m];
    res[m] = { estado: dias <= 0 ? "f" : dias < rec ? "r" : dias < rec * 3 ? "v" : "e", dias, fecha: f };
  });
  return res;
}
export const textoDias = (i: InfoFatiga): string => (!i.fecha ? "Sin registros" : i.dias === 0 ? "Hoy" : i.dias === 1 ? "Ayer" : "Hace " + i.dias + " días");

// Figura de cuerpo: piezas dibujadas para el lado izquierdo y reflejadas para el derecho
const rr = (x: number, y: number, w: number, h: number, r: number) =>'M'+(x+r)+' '+y+'H'+(x+w-r)+'Q'+(x+w)+' '+y+' '+(x+w)+' '+(y+r)+'V'+(y+h-r)+'Q'+(x+w)+' '+(y+h)+' '+(x+w-r)+' '+(y+h)+'H'+(x+r)+'Q'+x+' '+(y+h)+' '+x+' '+(y+h-r)+'V'+(y+r)+'Q'+x+' '+y+' '+(x+r)+' '+y+'Z';
const DELTOIDE='M62 70Q74 62 86 68Q88 86 80 100Q68 102 58 94Q55 80 62 70Z';
const BRAZO_SUP='M57 98Q70 102 77 108L73 148Q64 154 53 148Q50 122 57 98Z';
export const CUERPO_BASE_CENTRO =[
 '<ellipse cx="100" cy="28" rx="15" ry="19"/>',
 '<path d="M92 44h16v16q-8 6-16 0z"/>',
 '<path d="M70 64Q85 58 100 58Q115 58 130 64Q142 74 138 110L132 170Q130 184 132 198L68 198Q70 184 68 170L62 110Q58 74 70 64Z"/>'
].join('');
export const CUERPO_BASE_LADO =
 '<path d="M64 70Q50 76 48 104L45 150Q43 176 41 198Q39 210 46 212Q54 213 56 203Q60 176 66 150L74 108Q76 82 64 70Z"/>'+
 '<path d="M71 194L100 194L98 258Q96 296 92 332L91 388Q90 394 80 394Q72 394 73 386L74 334Q70 298 72 262Z"/>';
export const PIEZAS_CUERPO: Record<"frente" | "espalda", [string, string][]> = {
 frente:[
  ['Hombros',DELTOIDE],
  ['Pecho','M88 70Q96 68 99 76L99 108Q90 114 79 106Q74 90 88 70Z'],
  ['Bíceps',BRAZO_SUP],
  ['Abdominales',rr(89,114,10,15,3)],['Abdominales',rr(89,132,10,15,3)],['Abdominales',rr(89,150,10,15,3)],['Abdominales',rr(90,168,9,14,3)],
  ['Abdominales','M78 112Q86 116 86 134L86 176Q80 178 75 168Q71 142 78 112Z'],
  ['Cuádriceps','M73 198Q86 193 97 200L96 262Q92 286 84 290Q74 282 72 262Q70 226 73 198Z'],
  ['Aductores','M93 204L100 204L99 260Q97 276 91 272Q89 236 93 204Z'],
  ['Gemelos','M76 298Q84 294 92 298L90 360Q84 366 78 360Q74 330 76 298Z']
 ],
 espalda:[
  ['Espalda','M100 58Q86 62 70 72Q76 90 100 96Z'],
  ['Espalda','M99 98Q80 96 70 108Q66 132 78 158Q90 166 99 162Z'],
  ['Espalda','M99 164L99 188Q88 190 80 182Q82 172 90 166Z'],
  ['Hombros',DELTOIDE],
  ['Tríceps',BRAZO_SUP],
  ['Glúteos','M72 190Q86 186 99 194L99 228Q86 238 73 228Q67 208 72 190Z'],
  ['Isquiotibiales','M73 232Q86 238 97 232L96 284Q90 298 80 294Q72 272 73 232Z'],
  ['Gemelos','M76 300Q86 296 93 300L90 358Q84 370 78 360Q72 330 76 300Z']
 ]
};

// ---------- Gestión de ejercicios: duplicados e incoherencias ----------
const SINONIMOS = [["romanian deadlift", "peso muerto rumano"], ["lat pulldown", "jalon al pecho"], ["pec deck", "peck deck"]];
function claveSimple(n: string): string {
  return norm(n).split(" ").map((w) => (w.length > 3 ? w.replace(/(es|s)$/, "") : w)).join(" ");
}
function lev(a: string, b: string): number {
  const m = a.length,
    n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
export function parecidos(a: string, b: string): boolean {
  const na = norm(a),
    nb = norm(b);
  if (na === nb) return true;
  // «aductor» y «abductor» son ejercicios distintos aunque se escriban casi igual
  if ((na.includes("abductor") && nb.includes("aductor")) || (na.includes("aductor") && nb.includes("abductor"))) return false;
  if (SINONIMOS.some((s) => s.includes(na) && s.includes(nb))) return true;
  if (claveSimple(a) === claveSimple(b)) return true;
  return Math.min(na.length, nb.length) >= 7 && lev(na, nb) <= 2;
}
export type ResumenEjercicio = { nombre: string; n: number; ultima: string; muscle: string };
export function resumenEjercicios(datos: Registro[]): ResumenEjercicio[] {
  const m = new Map<string, { nombre: string; n: number; ultima: string; musc: Record<string, number> }>();
  datos.forEach((d) => {
    if (!m.has(d.maquina)) m.set(d.maquina, { nombre: d.maquina, n: 0, ultima: "", musc: {} });
    const x = m.get(d.maquina)!;
    x.n++;
    if (d.fecha > x.ultima) x.ultima = d.fecha;
    const mu = musculoDe(d);
    x.musc[mu] = (x.musc[mu] || 0) + 1;
  });
  return [...m.values()]
    .map((x) => ({ nombre: x.nombre, n: x.n, ultima: x.ultima, muscle: Object.entries(x.musc).sort((a, b) => b[1] - a[1])[0][0] }))
    .sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre, "es"));
}
export type ParSugerido = { a: string; b: string; na: number; nb: number };
export const claveSug = (p: { a: string; b: string }): string => [p.a, p.b].sort().join("||");
export function calcularSugerencias(datos: Registro[], ignoradas: string[]): ParSugerido[] {
  const ej = resumenEjercicios(datos),
    ign = new Set(ignoradas),
    out: ParSugerido[] = [];
  for (let i = 0; i < ej.length; i++)
    for (let j = i + 1; j < ej.length; j++) {
      if (!parecidos(ej[i].nombre, ej[j].nombre)) continue;
      const p = { a: ej[i].nombre, b: ej[j].nombre, na: ej[i].n, nb: ej[j].n };
      if (!ign.has(claveSug(p))) out.push(p);
    }
  return out;
}
export function musculoMasUsado(datos: Registro[], nombre: string): string | null {
  const c: Record<string, number> = {};
  datos.filter((d) => d.maquina === nombre).forEach((d) => {
    const m = musculoDe(d);
    c[m] = (c[m] || 0) + 1;
  });
  const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  return e ? e[0] : null;
}
/** Músculo que debe quedar al unir `origen` en `destino`. */
export function musculoDeFusion(datos: Registro[], origen: string, destino: string): string {
  return musculoMasUsado(datos, destino) || (grupoDe(destino) !== "Otros" ? grupoDe(destino) : musculoMasUsado(datos, origen)) || "Otros";
}
export type Incoherencia = { maquina: string; de: string; a: string; n: number };
export function incoherenciasMusculo(datos: Registro[]): Incoherencia[] {
  const m = new Map<string, Incoherencia>();
  datos.forEach((d) => {
    const g = grupoDe(d.maquina);
    if (g === "Otros" || musculoDe(d) === g) return;
    const k = d.maquina + "|" + musculoDe(d) + "|" + g;
    if (!m.has(k)) m.set(k, { maquina: d.maquina, de: musculoDe(d), a: g, n: 0 });
    m.get(k)!.n++;
  });
  return [...m.values()];
}
