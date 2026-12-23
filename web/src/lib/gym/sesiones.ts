// Agrupa el historial en sesiones: los registros de un mismo entreno, o los sueltos de un mismo día.
import { ordenarDesc, volumen, type Registro } from "./core";
import { seriesEfectivas } from "./efectivas";

export type SesionHecha = { id: string; fecha: string; nombre: string; items: Registro[]; series: number; efectivas: number; volumen: number };
const ultimoCambio = (s: SesionHecha) => s.items.reduce((m, d) => ((d.updatedAt || "") > m ? d.updatedAt! : m), "");
export function agruparSesiones(datos: Registro[]): SesionHecha[] {
  const m = new Map<string, Registro[]>();
  ordenarDesc(datos).forEach((d) => {
    const k = d.sesionId || "dia_" + d.fecha;
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(d);
  });
  return [...m]
    .map(([id, items]) => ({
      id,
      fecha: items[0].fecha,
      // En un entreno de rutina las notas guardan el nombre de la rutina; en los sueltos son notas del usuario.
      nombre: items[0].sesionId ? items[0].notas || "Entreno" : items.length > 1 ? "Ejercicios sueltos" : items[0].maquina,
      items,
      series: items.reduce((a, d) => a + d.sets.length, 0),
      efectivas: items.reduce((a, d) => a + seriesEfectivas(d), 0),
      volumen: items.reduce((a, d) => a + volumen(d), 0),
    }))
    // Dos entrenos del mismo día: primero el último que se guardó.
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || ultimoCambio(b).localeCompare(ultimoCambio(a)));
}
