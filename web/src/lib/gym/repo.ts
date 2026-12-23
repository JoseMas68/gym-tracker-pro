// Capa de datos (solo servidor). Cada función recibe el userId ya autenticado y NUNCA lo lee de la petición:
// todas las consultas van filtradas por él, de modo que un usuario no puede leer ni tocar datos de otro.
import "server-only";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { diasEntre, hoyISO, limpiarRegistro, nuevoId, type Registro } from "@/lib/gym/core";
import { limpiarEjercicio, type Ejercicio } from "@/lib/gym/catalogo";
import { limpiarMedida, type Medida } from "@/lib/gym/medidas";
import { AJUSTES_DEFECTO, type Ajustes, type EstadoApp } from "@/lib/gym/estado";
import { MAX_BORRADORES, activar, fechaValida, limpiarPlan, moverDia, type Plan } from "@/lib/gym/plan";
import { limpiarRutina, limpiarSesion, rutinasPorDefecto, type Rutina, type Sesion } from "@/lib/gym/rutinas";
import { Prisma } from "@/generated/prisma/client";

const MAX_REGISTROS = 20000;
const json = (v: unknown) => v as Prisma.InputJsonValue;

type FilaWorkout = { id: string; fecha: string; maquina: string; muscle: string; repMin: number; repMax: number; notas: string; sets: unknown; sesionId: string | null; updatedAt: string | null };
function aRegistro(w: FilaWorkout): Registro {
  const r: Registro = { id: w.id, fecha: w.fecha, maquina: w.maquina, muscle: w.muscle, repMin: w.repMin, repMax: w.repMax, notas: w.notas, sets: w.sets as Registro["sets"] };
  if (w.sesionId) r.sesionId = w.sesionId;
  if (w.updatedAt) r.updatedAt = w.updatedAt;
  return r;
}
const aFila = (userId: string, r: Registro) => ({
  userId,
  id: r.id,
  fecha: r.fecha,
  maquina: r.maquina,
  muscle: r.muscle,
  repMin: r.repMin,
  repMax: r.repMax,
  notas: r.notas,
  sets: json(r.sets),
  sesionId: r.sesionId ?? null,
  updatedAt: r.updatedAt ?? null,
});

const mapaTexto = (v: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (v && typeof v === "object" && !Array.isArray(v))
    Object.entries(v as Record<string, unknown>).slice(0, 500).forEach(([k, x]) => {
      const id = String(x ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 20);
      if (id) out[k.slice(0, 80)] = id;
    });
  return out;
};
const mapaBool = (v: unknown): Record<string, boolean> => {
  const out: Record<string, boolean> = {};
  if (v && typeof v === "object" && !Array.isArray(v))
    Object.entries(v as Record<string, unknown>).slice(0, 500).forEach(([k, x]) => {
      if (x) out[k.slice(0, 80)] = true;
    });
  return out;
};

/** Carga todo el estado del usuario. Si es su primera vez, le crea las rutinas por defecto. */
export async function cargarEstado(userId: string): Promise<EstadoApp> {
  const [ws, rs, st, ms, es, planes] = await Promise.all([
    prisma.workout.findMany({ where: { userId }, orderBy: [{ fecha: "asc" }, { createdAt: "asc" }] }),
    prisma.routine.findMany({ where: { userId }, orderBy: { orden: "asc" } }),
    prisma.userState.findUnique({ where: { userId } }),
    prisma.bodyMeasurement.findMany({ where: { userId }, orderBy: { fecha: "asc" } }),
    prisma.exercise.findMany({ where: { userId }, orderBy: { nombre: "asc" } }),
    cargarPlanes(userId),
  ]);
  let rutinas = rs.map((r) => limpiarRutina({ id: r.id, nombre: r.nombre, ejercicios: r.ejercicios })).filter(Boolean) as Rutina[];
  if (!rutinas.length) {
    rutinas = rutinasPorDefecto();
    // Tras el alta la pantalla puede cargarse dos veces a la vez: la segunda no debe chocar con la primera.
    await prisma.routine.createMany({ data: filasRutina(userId, rutinas), skipDuplicates: true });
  }
  const ajustes: Ajustes = st
    ? {
        rutinaActiva: st.rutinaActiva || "",
        descanso: st.descanso,
        tema: (["oscuro", "claro", "auto"].includes(st.tema) ? st.tema : "oscuro") as Ajustes["tema"],
        videosPropios: mapaTexto(st.videosPropios),
        videosOcultos: mapaBool(st.videosOcultos),
        fusionIgnoradas: Array.isArray(st.fusionIgnoradas) ? (st.fusionIgnoradas as unknown[]).map(String) : [],
        aiLevel: st.aiLevel as Ajustes["aiLevel"],
        trainingIntensity: st.trainingIntensity as Ajustes["trainingIntensity"],
        periodizar: st.periodizar,
      }
    : { ...AJUSTES_DEFECTO };
  return {
    datos: ws.map(aRegistro),
    rutinas,
    sesion: st ? limpiarSesion(st.sesion) : null,
    ajustes,
    medidas: ms.map(limpiarMedida).filter(Boolean) as Medida[],
    propios: es.map(limpiarEjercicio).filter(Boolean) as Ejercicio[],
    planes,
  };
}

/** Aplica un diff del historial: altas/modificaciones y bajas. */
export async function guardarCambiosHistorial(userId: string, upserts: unknown[], borrados: unknown): Promise<{ ok: true }> {
  const limpios = (Array.isArray(upserts) ? upserts : []).slice(0, MAX_REGISTROS).map(limpiarRegistro).filter(Boolean) as Registro[];
  const ids = z.array(z.string().max(80)).max(MAX_REGISTROS).parse(borrados ?? []);
  if (!limpios.length && !ids.length) return { ok: true };
  const total = await prisma.workout.count({ where: { userId } });
  if (total + limpios.length > MAX_REGISTROS * 2) throw new Error("Demasiados registros");
  const idsUp = limpios.map((r) => r.id);
  await prisma.$transaction([
    prisma.workout.deleteMany({ where: { userId, id: { in: [...ids, ...idsUp] } } }),
    prisma.workout.createMany({ data: limpios.map((r) => aFila(userId, r)) }),
  ]);
  return { ok: true };
}

const filasRutina = (userId: string, rutinas: Rutina[]) => rutinas.map((r, i) => ({ userId, id: r.id, nombre: r.nombre, orden: i, ejercicios: json(r.ejercicios) }));
async function escribirRutinas(userId: string, rutinas: Rutina[]) {
  await prisma.$transaction([
    prisma.routine.deleteMany({ where: { userId } }),
    prisma.routine.createMany({ data: filasRutina(userId, rutinas) }),
  ]);
}
export async function guardarRutinas(userId: string, rutinas: unknown): Promise<{ ok: true }> {
  const vistos = new Set<string>();
  const limpias = (Array.isArray(rutinas) ? rutinas : []).slice(0, 50).map(limpiarRutina).filter((r): r is Rutina => !!r && !vistos.has(r.id) && !!vistos.add(r.id));
  await escribirRutinas(userId, limpias);
  return { ok: true };
}

export async function guardarSesion(userId: string, sesion: unknown): Promise<{ ok: true }> {
  const limpia: Sesion | null = limpiarSesion(sesion);
  if (limpia && JSON.stringify(limpia).length > 200_000) throw new Error("Sesión demasiado grande");
  // Prisma distingue JSON null de NULL de columna: aquí queremos NULL de columna.
  const sesionDb = limpia ? json(limpia) : Prisma.DbNull;
  await prisma.userState.upsert({ where: { userId }, create: { userId, sesion: sesionDb }, update: { sesion: sesionDb } });
  return { ok: true };
}

const idsBorrados = z.array(z.string().max(80)).max(5000);
const unicos = <T,>(xs: T[], clave: (x: T) => string): T[] => [...new Map(xs.map((x) => [clave(x), x])).values()];

/** Altas, cambios y bajas de peso y medidas (la fecha identifica la entrada). */
export async function guardarMedidas(userId: string, upserts: unknown[], borradas: unknown): Promise<{ ok: true }> {
  const limpias = unicos((Array.isArray(upserts) ? upserts : []).slice(0, 5000).map(limpiarMedida).filter(Boolean) as Medida[], (m) => m.fecha);
  const fechas = [...idsBorrados.parse(borradas ?? []), ...limpias.map((m) => m.fecha)];
  if (!fechas.length) return { ok: true };
  await prisma.$transaction([
    prisma.bodyMeasurement.deleteMany({ where: { userId, fecha: { in: fechas } } }),
    prisma.bodyMeasurement.createMany({ data: limpias.map((m) => ({ ...m, userId })) }),
  ]);
  return { ok: true };
}
/** Altas, cambios y bajas de fichas de ejercicio propias. */
export async function guardarEjercicios(userId: string, upserts: unknown[], borrados: unknown): Promise<{ ok: true }> {
  const limpios = unicos((Array.isArray(upserts) ? upserts : []).slice(0, 1000).map(limpiarEjercicio).filter(Boolean) as Ejercicio[], (e) => e.id);
  const ids = [...idsBorrados.parse(borrados ?? []), ...limpios.map((e) => e.id)];
  if (!ids.length) return { ok: true };
  await prisma.$transaction([
    prisma.exercise.deleteMany({ where: { userId, id: { in: ids } } }),
    prisma.exercise.createMany({ data: limpios.map((e) => ({ ...e, userId })) }),
  ]);
  return { ok: true };
}

const ajustesSchema = z
  .object({
    rutinaActiva: z.string().max(60),
    descanso: z.number().int().min(5).max(3600),
    tema: z.enum(["oscuro", "claro", "auto"]),
    videosPropios: z.unknown().transform(mapaTexto),
    videosOcultos: z.unknown().transform(mapaBool),
    fusionIgnoradas: z.array(z.string().max(200)).max(500),
    aiLevel: z.enum(["basico", "avanzado", "experto"]),
    trainingIntensity: z.enum(["hiit", "moderada", "baja"]),
    periodizar: z.boolean(),
  })
  .partial();

export async function guardarAjustes(userId: string, parcial: unknown): Promise<{ ok: true }> {
  const a = ajustesSchema.parse(parcial);
  const data = {
    ...(a.rutinaActiva !== undefined && { rutinaActiva: a.rutinaActiva }),
    ...(a.descanso !== undefined && { descanso: a.descanso }),
    ...(a.tema !== undefined && { tema: a.tema }),
    ...(a.videosPropios !== undefined && { videosPropios: json(a.videosPropios) }),
    ...(a.videosOcultos !== undefined && { videosOcultos: json(a.videosOcultos) }),
    ...(a.fusionIgnoradas !== undefined && { fusionIgnoradas: json(a.fusionIgnoradas) }),
    ...(a.aiLevel !== undefined && { aiLevel: a.aiLevel }),
    ...(a.trainingIntensity !== undefined && { trainingIntensity: a.trainingIntensity }),
    ...(a.periodizar !== undefined && { periodizar: a.periodizar }),
  };
  await prisma.userState.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return { ok: true };
}

// ---------- Plan ----------
type Tx = Prisma.TransactionClient;
const leerPlanes = async (db: Tx, userId: string): Promise<Plan[]> =>
  (await db.plan.findMany({ where: { userId }, orderBy: { createdAt: "desc" } })).map(limpiarPlan).filter((p): p is Plan => !!p);
/** Un cambio de plan a la vez por usuario: así dos dispositivos, o la app y la IA, no se pisan. */
const conPlanes = <T,>(userId: string, fn: (db: Tx) => Promise<T>): Promise<T> =>
  prisma.$transaction(async (db) => {
    await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"plan:" + userId}))`;
    return fn(db);
  });
const filaPlan = (userId: string, p: Plan) => ({ ...p, userId, dias: json(p.dias) });

export const cargarPlanes = (userId: string): Promise<Plan[]> => leerPlanes(prisma, userId);

/** El día lo pone el dispositivo (su zona horaria), pero solo se admite si cuadra con el del servidor. */
function diaDeHoy(hoy: unknown): string {
  if (!fechaValida(hoy) || Math.abs(diasEntre(hoyISO(), hoy)) > 1) throw new Error("Fecha no válida");
  return hoy;
}
const escribirCalendario = async (db: Tx, userId: string, p: Plan | null) => {
  await db.plan.deleteMany({ where: { userId, estado: "activo" } });
  if (p) await db.plan.create({ data: filaPlan(userId, p) });
};
/** Pasa un borrador al calendario. Solo se llama desde la app, nunca desde el MCP. */
export async function activarPlan(userId: string, id: unknown, hoy: unknown): Promise<Plan[]> {
  const dia = diaDeHoy(hoy);
  return conPlanes(userId, async (db) => {
    const planes = await leerPlanes(db, userId);
    const propuesta = planes.find((p) => p.id === id && p.estado === "borrador");
    const nuevo = propuesta && activar(planes.find((p) => p.estado === "activo") ?? null, propuesta, dia);
    if (!nuevo) throw new Error("Ese plan ya no se puede activar");
    await db.plan.deleteMany({ where: { userId, id: propuesta.id } });
    await escribirCalendario(db, userId, nuevo);
    return leerPlanes(db, userId);
  });
}
export async function borrarPlan(userId: string, id: unknown): Promise<Plan[]> {
  await prisma.plan.deleteMany({ where: { userId, id: z.string().max(60).parse(id) } });
  return cargarPlanes(userId);
}
/** Mueve (o quita, con `a` null) un entreno del calendario. */
export async function moverDiaPlan(userId: string, de: unknown, a: unknown): Promise<Plan[]> {
  if (!fechaValida(de) || (a !== null && !fechaValida(a))) throw new Error("Fecha no válida");
  return conPlanes(userId, async (db) => {
    const cal = (await leerPlanes(db, userId)).find((p) => p.estado === "activo");
    if (cal?.dias.some((d) => d.fecha === de)) await escribirCalendario(db, userId, moverDia(cal, de, a));
    return leerPlanes(db, userId);
  });
}
/** Guarda una propuesta de la IA. Siempre como borrador, sea lo que sea lo que llegue. */
export async function crearBorrador(userId: string, x: object, sustituye?: string): Promise<Plan> {
  const p = limpiarPlan({ ...x, id: nuevoId("plan"), estado: "borrador" });
  if (!p) throw new Error("La propuesta no tiene ningún entreno válido");
  return conPlanes(userId, async (db) => {
    if (sustituye) await db.plan.deleteMany({ where: { userId, id: sustituye, estado: "borrador" } });
    if ((await db.plan.count({ where: { userId, estado: "borrador" } })) >= MAX_BORRADORES)
      throw new Error("Ya hay " + MAX_BORRADORES + " borradores sin revisar. Sustituye uno o pide que se descarten en la app.");
    await db.plan.create({ data: filaPlan(userId, p) });
    return p;
  });
}

// ---------- Asistentes de IA conectados ----------
export type Conexion = { clientId: string; nombre: string; desde: string | null; puedeProponer: boolean };
export async function listarConexiones(userId: string): Promise<Conexion[]> {
  const cs = await prisma.oauthConsent.findMany({ where: { userId }, include: { client: { select: { name: true } } }, orderBy: { createdAt: "desc" } });
  return unicos(cs, (c) => c.clientId).map((c) => ({
    clientId: c.clientId,
    nombre: (c.client.name || "Aplicación sin nombre").slice(0, 60),
    desde: c.createdAt?.toISOString() ?? null,
    puedeProponer: c.scopes.includes("gym:proponer"),
  }));
}
/** Permisos vigentes de una aplicación. Se consulta en cada petición: el acceso firmado por sí solo no basta. */
export async function permisosVigentes(userId: string, clientId: string): Promise<string[]> {
  const cs = await prisma.oauthConsent.findMany({ where: { userId, clientId, client: { NOT: { disabled: true } } }, select: { scopes: true } });
  return cs.flatMap((c) => c.scopes);
}
export async function desconectar(userId: string, clientId: unknown): Promise<{ ok: true }> {
  const where = { userId, clientId: z.string().min(1).max(2000).parse(clientId) };
  await prisma.$transaction([prisma.oauthConsent.deleteMany({ where }), prisma.oauthAccessToken.deleteMany({ where }), prisma.oauthRefreshToken.deleteMany({ where })]);
  return { ok: true };
}
