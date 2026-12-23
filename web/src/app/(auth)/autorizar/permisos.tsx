"use client";
import { useState } from "react";
import { Ic } from "@/components/icons";
import { authClient } from "@/lib/auth-client";

export function Permisos({ nombre, destino, correo, proponer }: { nombre: string; destino: string; correo: string; proponer: boolean }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  async function responder(accept: boolean) {
    if (enviando) return;
    setEnviando(true);
    setError("");
    // Si va bien, Better Auth lleva solo de vuelta al asistente.
    const r = await authClient.oauth2.consent({ accept }).catch(() => null);
    if (!r || r.error) {
      setError("No se pudo completar. Vuelve a tu asistente y conéctalo de nuevo.");
      setEnviando(false);
    }
  }
  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <div className="brand">
          <div className="brand-mark"><Ic n="dumbbell" /></div>
          <div className="logo">Gym Tracker Pro</div>
        </div>
        <h1 className="section-title">¿Conectar {nombre}?</h1>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <p className="ayuda">Tu cuenta: {correo}{destino && <><br />La respuesta se enviará a <b>{destino}</b>. Sigue solo si la reconoces y la conexión la has empezado tú.</>}</p>
        <ul className="permisos">
          <li><b>Podrá consultar</b> tus entrenos, récords, fatiga, peso, medidas, rutinas y plan.</li>
          {proponer && <li><b>Podrá proponer</b> planes y rutinas. No cambian nada hasta que tú los actives.</li>}
          <li><b>No podrá</b> borrar ni cambiar tus entrenos, ni tocar tu cuenta.</li>
        </ul>
        <p className="ayuda">Lo que consulte pasará por el proveedor de ese asistente. Puedes desconectarlo cuando quieras en Cuenta.</p>
        <div className="form-actions">
          <button type="button" className="btn secondary" disabled={enviando} onClick={() => responder(false)}>Cancelar</button>
          <button type="button" className="btn" disabled={enviando} onClick={() => responder(true)}>{enviando ? "Un momento…" : "Permitir"}</button>
        </div>
      </div>
    </div>
  );
}
