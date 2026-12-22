"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useGym } from "@/components/store";
import { useUI } from "@/components/ui";
import { authClient, signOut } from "@/lib/auth-client";
import type { Ajustes } from "@/lib/gym/estado";

type SesionAbierta = { id: string; token: string; userAgent?: string | null; updatedAt: Date | string };
const dispositivo = (ua?: string | null) => {
  if (!ua) return "Dispositivo desconocido";
  const so = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Otro";
  const nav = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "navegador";
  return so + " · " + nav;
};

export default function PaginaCuenta() {
  const { usuario, ajustes, setAjustes, datos } = useGym();
  const ui = useUI();
  const router = useRouter();
  const [nivel, setNivel] = useState(ajustes.aiLevel);
  const [inten, setInten] = useState(ajustes.trainingIntensity);
  const [nombre, setNombre] = useState(usuario.nombre);
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [sesiones, setSesiones] = useState<SesionAbierta[]>([]);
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
  async function cambiarPassword(e: React.FormEvent) {
    e.preventDefault();
    if (nueva.length < 10) return ui.toast("La contraseña nueva debe tener al menos 10 caracteres", "err");
    // revokeOtherSessions: quien tuviera la contraseña antigua pierde el acceso en el resto de dispositivos.
    const r = await authClient.changePassword({ currentPassword: actual, newPassword: nueva, revokeOtherSessions: true });
    if (r.error) return ui.toast(r.error.status === 429 ? "Demasiados intentos. Espera unos minutos." : "No se pudo cambiar: revisa la contraseña actual", "err");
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
  async function borrarCuenta() {
    const r = await ui.abrirModal({
      titulo: "Eliminar cuenta",
      mensaje: "Se borrarán tu cuenta y tus " + datos.length + " registros, rutinas y ajustes. No se puede deshacer. Si quieres conservarlos, exporta antes una copia en Herramientas.",
      campos: [{ id: "p", label: "Escribe tu contraseña para confirmar", tipo: "password", maxlength: 128 }],
      botones: [{ texto: "Cancelar", valor: "no", clase: "secondary" }, { texto: "Eliminar cuenta", valor: "si", clase: "red" }],
    });
    if (!r || r.boton !== "si") return;
    const res = await authClient.deleteUser({ password: r.valores.p });
    if (res.error) return ui.toast(res.error.status === 429 ? "Demasiados intentos. Espera unos minutos." : "No se pudo eliminar: la contraseña no es correcta", "err");
    try {
      localStorage.removeItem("gymSesion:" + usuario.email);
    } catch {}
    irALogin();
  }

  return (
    <section className="page active">
      <h2 className="page-title">Cuenta</h2>
      <div className="grid two">
        <div className="card">
          <h2 className="section-title">Tu cuenta</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Tus entrenamientos se guardan en tu cuenta: los verás igual en el móvil y en el ordenador.</p>
          <div className="field" style={{ marginTop: 14 }}><label>Correo</label><code className="blk">{usuario.email}</code></div>
          <div className="field"><label htmlFor="nombreCuenta">Nombre</label><input id="nombreCuenta" value={nombre} maxLength={60} onChange={(e) => setNombre(e.target.value)} autoComplete="name" /></div>
          <p className="small-text muted">{datos.length} registros guardados.</p>
          <div className="form-actions">
            <button className="btn green" type="button" onClick={guardarNombre}>Guardar nombre</button>
            <button className="btn secondary" type="button" onClick={salir}>Cerrar sesión</button>
          </div>
        </div>
        <form className="card" onSubmit={cambiarPassword}>
          <h2 className="section-title">Contraseña</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Al cambiarla se cierra la sesión en el resto de tus dispositivos.</p>
          <div className="field" style={{ marginTop: 14 }}><label htmlFor="passActual">Contraseña actual</label><input id="passActual" type="password" required value={actual} maxLength={128} onChange={(e) => setActual(e.target.value)} autoComplete="current-password" /></div>
          <div className="field"><label htmlFor="passNueva">Contraseña nueva (mínimo 10 caracteres)</label><input id="passNueva" type="password" required minLength={10} maxLength={128} value={nueva} onChange={(e) => setNueva(e.target.value)} autoComplete="new-password" /></div>
          <button className="btn green" type="submit">Cambiar contraseña</button>
        </form>
        <div className="card">
          <h2 className="section-title">Sesiones abiertas</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Dispositivos donde tu cuenta está iniciada.</p>
          <div className="ex-manage">
            {sesiones.map((s) => (
              <div className="row" key={s.id}>
                <div className="grow"><b>{dispositivo(s.userAgent)}{s.token === tokenActual ? " (este)" : ""}</b><small>Última actividad: {new Date(s.updatedAt).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}</small></div>
              </div>
            ))}
          </div>
          <div className="form-actions"><button className="btn secondary" type="button" onClick={cerrarOtras} disabled={sesiones.length < 2}>Cerrar las demás sesiones</button></div>
        </div>
        <div className="card">
          <h2 className="section-title">Recomendaciones</h2>
          <div className="field">
            <label htmlFor="aiLevel">Nivel de análisis</label>
            <select id="aiLevel" value={nivel} onChange={(e) => setNivel(e.target.value as Ajustes["aiLevel"])}>
              <option value="basico">Básico (recomendaciones simples)</option>
              <option value="avanzado">Avanzado (análisis profundo)</option>
              <option value="experto">Experto (predicciones de RM)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="trainingIntensity">Intensidad de entrenamiento preferida</label>
            <select id="trainingIntensity" value={inten} onChange={(e) => setInten(e.target.value as Ajustes["trainingIntensity"])}>
              <option value="hiit">HIIT (alta intensidad)</option>
              <option value="moderada">Moderada (equilibrio)</option>
              <option value="baja">Baja (volumen)</option>
            </select>
          </div>
          <button className="btn green" type="button" onClick={() => { setAjustes({ aiLevel: nivel, trainingIntensity: inten }); ui.toast("Preferencias guardadas"); }}>Guardar preferencias</button>
        </div>
        <div className="card">
          <h2 className="section-title">Zona de peligro</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Elimina tu cuenta y todos tus datos de forma definitiva.</p>
          <button className="btn red" type="button" onClick={borrarCuenta}>Eliminar mi cuenta</button>
        </div>
      </div>
    </section>
  );
}
