// Análisis: recomendaciones, fatiga muscular y gestión de ejercicios duplicados.
import { claveEjercicio, musculosDe, type Catalogo } from "./catalogo";
import { type Registro, type SetReg, diasEntre, estimarRM, fmt, grupoDe, hoyISO, musculoDe, norm, pl, sesionesEjercicio } from "./core";
import { esEfectiva, seriesEfectivas } from "./efectivas";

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
  const rmDe = (d: Registro) => Math.max(...d.sets.map((s) => estimarRM(s.peso, s.reps)));
  let comparacion = "";
  if (anterior) {
    const dif = rmDe(ultima) - rmDe(anterior);
    comparacion = Math.abs(dif) < 0.5 ? "Tu fuerza estimada se mantiene respecto a la sesión anterior." : "Tu 1RM estimado ha " + (dif > 0 ? "subido " : "bajado ") + fmt(Math.abs(dif)) + " kg respecto a la sesión anterior.";
  }
  const extra: string[] = [];
  const efectivas = seriesEfectivas(ultima);
  if (nivel !== "basico") {
    if (efectivas < series.length) extra.push("Solo " + efectivas + " de " + pl(series.length, "serie fue efectiva", "series fueron efectivas") + " (RIR 3 o menos). Acércate más al fallo en el resto.");
    const u = ses.slice(-5);
    if (u.length >= 3) {
      const p = (rmDe(u[u.length - 1]) / (rmDe(u[0]) || 1) - 1) * 100;
      extra.push("En tus últimas " + u.length + " sesiones, tu fuerza estimada " + (Math.abs(p) < 0.5 ? "se mantiene." : "ha " + (p > 0 ? "subido" : "bajado") + " un " + fmt(Math.abs(p)) + " %."));
    }
  }
  if (nivel === "experto") extra.push("1RM estimado en la última sesión: " + fmt(rmDe(ultima)) + " kg. Para 5 repeticiones serían unos " + fmt(Math.round((rmDe(ultima) / (1 + 5 / 30)) * 2) / 2) + " kg.");
  if (inten === "hiit") extra.push(todasEnRango ? "Entrenas cerca del fallo: puedes subir el peso un 5-10 %." : "Todavía hay margen de repeticiones antes de subir peso.");
  if (inten === "baja") extra.push("Prefieres más series y menos esfuerzo: mantén la carga y suma series si te recuperas bien.");
  return { objetivo, texto, comparacion, extra };
}

// ---------- Fatiga muscular ----------
// Modelo: cada serie deja una carga en sus músculos (1 en el principal, ½ en los secundarios) que decae con los días.
// FATIGA_DIAS son los días que tarda en recuperarse cada grupo de una sesión normal (6 series efectivas);
// con 12 tarda un 50 % más y con 3, la mitad.
export const FATIGA_DIAS: Record<string, number> = { Pecho: 2, Espalda: 2, Hombros: 2, Bíceps: 2, Tríceps: 2, Cuádriceps: 2.5, Isquiotibiales: 2.5, Glúteos: 2.5, Aductores: 1.5, Abdominales: 1.5, Gemelos: 1 };
export const SESION_NORMAL = 6;
export const UMBRAL_RECUPERADO = 1.5;
const UMBRAL_FATIGADO = 4;
const DIAS_SIN_ESTIMULO = 8;
const tau = (m: string) => FATIGA_DIAS[m] / Math.log(SESION_NORMAL / UMBRAL_RECUPERADO);
/** Una serie cómoda (RIR > 3) también cansa, pero la mitad. */
const cargaSerie = (s: SetReg) => (s.reps <= 0 ? 0 : esEfectiva(s) ? 1 : 0.5);

export type EstadoFatiga = "f" | "r" | "v" | "e";
export const FATIGA_ESTADOS: Record<EstadoFatiga, { nombre: string; desc: string }> = {
  f: { nombre: "Fatigado", desc: "Mucha carga reciente: mejor otro grupo" },
  r: { nombre: "En recuperación", desc: "Aún arrastra parte de la carga" },
  v: { nombre: "Recuperado", desc: "Listo para volver a entrenar" },
  e: { nombre: "Sin estímulo", desc: "Más de una semana sin trabajarlo" },
};
/** `carga`: series pendientes de recuperar. `listoEn`: días que faltan para estar recuperado. */
export type InfoFatiga = { estado: EstadoFatiga; dias: number | null; fecha: string | null; carga: number; listoEn: number };
export function estadoMuscular(cat: Catalogo, datos: Registro[], hoy = hoyISO()): Record<string, InfoFatiga> {
  const res: Record<string, InfoFatiga> = {};
  Object.keys(FATIGA_DIAS).forEach((m) => (res[m] = { estado: "e", dias: null, fecha: null, carga: 0, listoEn: 0 }));
  datos.forEach((d) => {
    const dias = Math.max(0, diasEntre(d.fecha, hoy));
    const carga = d.sets.reduce((a, s) => a + cargaSerie(s), 0);
    if (!carga) return;
    musculosDe(cat, d).forEach(([m, peso]) => {
      const i = res[m];
      if (!i) return;
      i.carga += carga * peso * Math.exp(-dias / tau(m));
      if (!i.fecha || d.fecha > i.fecha) {
        i.fecha = d.fecha;
        i.dias = dias;
      }
    });
  });
  Object.entries(res).forEach(([m, i]) => {
    i.listoEn = i.carga > UMBRAL_RECUPERADO ? tau(m) * Math.log(i.carga / UMBRAL_RECUPERADO) : 0;
    i.estado = i.carga >= UMBRAL_FATIGADO ? "f" : i.carga > UMBRAL_RECUPERADO + 1e-9 ? "r" : i.dias !== null && i.dias < DIAS_SIN_ESTIMULO ? "v" : "e";
  });
  return res;
}
export const textoDias = (i: InfoFatiga): string => (!i.fecha ? "Sin registros" : i.dias === 0 ? "Hoy" : i.dias === 1 ? "Ayer" : "Hace " + i.dias + " días");
export const textoListo = (i: InfoFatiga): string => (i.listoEn <= 0 ? "" : i.listoEn < 1 ? "listo en menos de un día" : "listo en unos " + Math.ceil(i.listoEn) + " días");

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
      // Los sinónimos del catálogo ya cuentan como el mismo ejercicio: no hace falta unirlos.
      if (claveEjercicio(ej[i].nombre) === claveEjercicio(ej[j].nombre) || !parecidos(ej[i].nombre, ej[j].nombre)) continue;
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
/** Registros cuyo músculo guardado no coincide con el de la ficha del ejercicio. */
export function incoherenciasMusculo(cat: Catalogo, datos: Registro[]): Incoherencia[] {
  const m = new Map<string, Incoherencia>();
  datos.forEach((d) => {
    const g = cat.de(d.maquina)?.principal ?? grupoDe(d.maquina);
    if (g === "Otros" || musculoDe(d) === g) return;
    const k = d.maquina + "|" + musculoDe(d) + "|" + g;
    if (!m.has(k)) m.set(k, { maquina: d.maquina, de: musculoDe(d), a: g, n: 0 });
    m.get(k)!.n++;
  });
  return [...m.values()];
}
