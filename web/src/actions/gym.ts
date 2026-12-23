"use server";
// Acciones de servidor: única puerta de entrada desde el navegador.
// Cada una valida la sesión y delega en la capa de datos con el userId de esa sesión.
import { requireUserId } from "@/lib/auth";
import type { Ajustes, EstadoApp } from "@/lib/gym/estado";
import * as repo from "@/lib/gym/repo";

export async function cargarEstado(): Promise<EstadoApp> {
  return repo.cargarEstado(await requireUserId());
}
export async function guardarCambiosHistorial(upserts: unknown[], borrados: string[]) {
  return repo.guardarCambiosHistorial(await requireUserId(), upserts, borrados);
}
export async function guardarRutinas(rutinas: unknown[]) {
  return repo.guardarRutinas(await requireUserId(), rutinas);
}
export async function guardarSesion(sesion: unknown) {
  return repo.guardarSesion(await requireUserId(), sesion);
}
export async function guardarAjustes(parcial: Partial<Ajustes>) {
  return repo.guardarAjustes(await requireUserId(), parcial);
}
export async function guardarMedidas(upserts: unknown[], borradas: string[]) {
  return repo.guardarMedidas(await requireUserId(), upserts, borradas);
}
export async function guardarEjercicios(upserts: unknown[], borrados: string[]) {
  return repo.guardarEjercicios(await requireUserId(), upserts, borrados);
}
export async function cargarPlanes() {
  return repo.cargarPlanes(await requireUserId());
}
export async function activarPlan(id: string, hoy: string) {
  return repo.activarPlan(await requireUserId(), id, hoy);
}
export async function borrarPlan(id: string) {
  return repo.borrarPlan(await requireUserId(), id);
}
export async function moverDiaPlan(de: string, a: string | null) {
  return repo.moverDiaPlan(await requireUserId(), de, a);
}
export async function listarConexiones() {
  return repo.listarConexiones(await requireUserId());
}
export async function desconectar(clientId: string) {
  return repo.desconectar(await requireUserId(), clientId);
}
