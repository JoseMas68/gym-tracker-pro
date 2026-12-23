// Petición de permiso que trae un asistente de IA en la URL (firmada por Better Auth).
export type Consulta = Record<string, string | string[] | undefined>;
export function aConsulta(q: Consulta): string {
  const p = new URLSearchParams();
  Object.entries(q).forEach(([k, v]) => (Array.isArray(v) ? v : [v]).forEach((x) => x !== undefined && p.append(k, x)));
  const s = p.toString();
  return s && "?" + s;
}
export const esPeticionIA = (consulta: string): boolean => {
  const p = new URLSearchParams(consulta);
  return p.has("sig") && p.has("client_id");
};
