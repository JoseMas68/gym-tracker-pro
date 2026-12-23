"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ConexionIA } from "@/components/conexion-ia";
import { clavePendientes, useGym } from "@/components/store";
import { useUI } from "@/components/ui";
import { authClient, signOut } from "@/lib/auth-client";
import { pl } from "@/lib/gym/core";

type SesionAbierta = { id: string; token: string; userAgent?: string | null; updatedAt: Date | string };
const dispositivo = (ua?: string | null) => {
  if (!ua) return "Dispositivo desconocido";
  const so = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Otro dispositivo";
  const nav = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return so + (nav ? " · " + nav : "");
};

export default function PaginaCuenta() {
  const { usuario, datos, sincronizar } = useGym();
  const ui = useUI();
  const router = useRouter();
  const [nombre, setNombre] = useState(usuario.nombre);
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [sesiones, setSesiones] = useState<SesionAbierta[]>([]);
  const [ocupado, setOcupado] = useState("");
  const [errPass, setErrPass] = useState("");
  /** Desactiva los botones mientras el servidor responde, para no repetir la acción. */
  const con = (id: string, fn: () => Promise<unknown>) => async () => {
    if (ocupado) return;
    setOcupado(id);
    try {
      await fn();
    } catch {
      ui.toast("No hay conexión con el servidor. Inténtalo de nuevo.", "err");
    } finally {
      setOcupado("");
    }
  };
  const [tokenActual, setTokenActual] = useState("");

  const cargarSesiones = async () => {
    const [l, s] = await Promise.all([authClient.listSessions(), authClient.getSession()]);
    setSesiones((l.data as SesionAbierta[] | null) || []);
    setTokenActual(s.data?.session.token || "");
  };
  useEffect(() => {
    cargarSesiones();
  }, []);

  const irALogin = () => {
    router.replace("/login");
    router.refresh();
  };
  const salir = async () => {
    // Lo que no haya llegado al servidor sigue guardado en este dispositivo, pero hay que decirlo.
    if (!(await sincronizar()) && !(await ui.confirmar("Hay cambios sin enviar", "Se quedarán en este dispositivo y se enviarán cuando vuelvas a entrar desde aquí con esta cuenta.", { ok: "Cerrar sesión" }))) return;
    await signOut();
    irALogin();
  };
  async function guardarNombre() {
    const n = nombre.trim();
    if (!n) return ui.toast("El nombre no puede estar vacío", "err");
    const r = await authClient.updateUser({ name: n.slice(0, 60) });
    if (r.error) return ui.toast("No se pudo guardar el nombre", "err");
    ui.toast("Nombre actualizado");
    router.refresh();
  }
  async function cambiarPassword() {
    setErrPass("");
    if (nueva.length < 10) return setErrPass("La contraseña nueva debe tener al menos 10 caracteres.");
    // revokeOtherSessions: quien tuviera la contraseña antigua pierde el acceso en el resto de dispositivos.
    const r = await authClient.changePassword({ currentPassword: actual, newPassword: nueva, revokeOtherSessions: true });
    if (r.error) return setErrPass(r.error.status === 429 ? "Demasiados intentos. Espera unos minutos." : "No se pudo cambiar: revisa la contraseña actual.");
    setActual("");
    setNueva("");
    ui.toast("Contraseña cambiada. Se han cerrado las demás sesiones.");
    cargarSesiones();
  }
  async function cerrarOtras() {
    const r = await authClient.revokeOtherSessions();
    if (r.error) return ui.toast("No se pudieron cerrar las otras sesiones", "err");
    ui.toast("Sesiones cerradas en los demás dispositivos");
    cargarSesiones();
  }
  async function cerrarUna(s: SesionAbierta) {
    const r = await authClient.revokeSession({ token: s.token });
    if (r.error) return ui.toast("No se pudo cerrar esa sesión", "err");
    ui.toast("Sesión cerrada: " + dispositivo(s.userAgent));
    await cargarSesiones();
  }
  async function borrarCuenta() {
    const r = await ui.abrirModal({
      titulo: "Eliminar cuenta",
      mensaje: "Se borrarán tu cuenta, " + pl(datos.length, "registro", "registros") + ", tus medidas, rutinas y ajustes. No se puede deshacer. Si quieres conservarlos, exporta antes una copia en Herramientas.",
      campos: [{ id: "p", label: "Escribe tu contraseña para confirmar", tipo: "password", maxlength: 128 }],
      botones: [{ texto: "Cancelar", valor: "no", clase: "secondary" }, { texto: "Eliminar cuenta", valor: "si", clase: "red" }],
    });
    if (!r || r.boton !== "si") return;
    const res = await authClient.deleteUser({ password: r.valores.p });
    if (res.error) return ui.toast(res.error.status === 429 ? "Demasiados intentos. Espera unos minutos." : "No se pudo eliminar: la contraseña no es correcta", "err");
    try {
      localStorage.removeItem(clavePendientes(usuario.email));
    } catch {}
    irALogin();
  }

  return (
    <section className="page active">
      <h1 className="page-title">Cuenta</h1>
      <div className="grid two">
        <div className="card">
          <h2 className="section-title">Tu cuenta</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Tus entrenamientos se guardan en tu cuenta: los verás igual en el móvil y en el ordenador.</p>
          <div className="field" style={{ marginTop: 14 }}><label htmlFor="correoCuenta">Correo</label><input id="correoCuenta" value={usuario.email} readOnly /></div>
          <div className="field"><label htmlFor="nombreCuenta">Nombre</label><input id="nombreCuenta" value={nombre} maxLength={60} onChange={(e) => setNombre(e.target.value)} autoComplete="name" /></div>
          <p className="small-text muted">{pl(datos.length, "registro guardado", "registros guardados")}.</p>
          <div className="form-actions">
            <button className="btn" type="button" disabled={!!ocupado || nombre.trim() === usuario.nombre} onClick={con("nombre", guardarNombre)}>{ocupado === "nombre" ? "Guardando…" : "Guardar nombre"}</button>
            <button className="btn secondary" type="button" disabled={!!ocupado} onClick={con("salir", salir)}>{ocupado === "salir" ? "Cerrando…" : "Cerrar sesión"}</button>
          </div>
        </div>
        <form className="card" onSubmit={(e) => { e.preventDefault(); void con("pass", cambiarPassword)(); }}>
          <h2 className="section-title">Contraseña</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Al cambiarla se cierra la sesión en el resto de tus dispositivos.</p>
          <div className="field" style={{ marginTop: 14 }}><label htmlFor="passActual">Contraseña actual</label><input id="passActual" type="password" required value={actual} maxLength={128} onChange={(e) => setActual(e.target.value)} autoComplete="current-password" /></div>
          <div className="field"><label htmlFor="passNueva">Contraseña nueva (mínimo 10 caracteres)</label><input id="passNueva" type="password" required minLength={10} maxLength={128} value={nueva} onChange={(e) => setNueva(e.target.value)} autoComplete="new-password" /></div>
          {errPass && <p className="campo-err" role="alert">{errPass}</p>}
          <button className="btn" type="submit" disabled={!!ocupado}>{ocupado === "pass" ? "Cambiando…" : "Cambiar contraseña"}</button>
        </form>
        <div className="card">
          <h2 className="section-title">Sesiones abiertas</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Dispositivos donde tu cuenta está iniciada.</p>
          <div className="ex-manage">
            {sesiones.map((s) => (
              <div className="row" key={s.id}>
                <div className="grow"><b>{dispositivo(s.userAgent)}{s.token === tokenActual ? " (este)" : ""}</b><small>Última actividad: {new Date(s.updatedAt).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}</small></div>
                {s.token !== tokenActual && <button type="button" className="btn small secondary" disabled={!!ocupado} aria-label={"Cerrar la sesión de " + dispositivo(s.userAgent)} onClick={con(s.id, () => cerrarUna(s))}>Cerrar</button>}
              </div>
            ))}
          </div>
          <div className="form-actions"><button className="btn secondary" type="button" onClick={con("otras", cerrarOtras)} disabled={!!ocupado || sesiones.length < 2}>Cerrar las demás sesiones</button></div>
        </div>
        <ConexionIA />
        <div className="card">
          <h2 className="section-title">Eliminar cuenta</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Elimina tu cuenta y todos tus datos de forma definitiva.</p>
          <button className="btn red" type="button" disabled={!!ocupado} onClick={con("borrar", borrarCuenta)}>Eliminar mi cuenta</button>
        </div>
      </div>
    </section>
  );
}
