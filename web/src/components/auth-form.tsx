"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn, signUp } from "@/lib/auth-client";
import { Ic } from "./icons";

const ERRORES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "El correo o la contraseña no son correctos.",
  USER_ALREADY_EXISTS: "Ya existe una cuenta con ese correo.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ya existe una cuenta con ese correo.",
  PASSWORD_TOO_SHORT: "La contraseña debe tener al menos 10 caracteres.",
  EMAIL_PASSWORD_SIGN_UP_DISABLED: "El registro de cuentas nuevas está cerrado.",
  INVALID_EMAIL: "El correo no es válido.",
  TOO_MANY_REQUESTS: "Demasiados intentos. Espera un minuto y vuelve a probar.",
};

export function AuthForm({ modo, registroAbierto, consulta = "", aviso }: { modo: "login" | "signup"; registroAbierto: boolean; consulta?: string; aviso?: string }) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [ver, setVer] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const alta = modo === "signup";

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setError("");
    setEnviando(true);
    const res = alta ? await signUp.email({ name: nombre.trim() || email.split("@")[0], email: email.trim(), password }) : await signIn.email({ email: email.trim(), password });
    if (res.error) {
      setError((res.error.status === 429 ? ERRORES.TOO_MANY_REQUESTS : ERRORES[res.error.code || ""]) || res.error.message || "No se pudo completar. Inténtalo de nuevo.");
      setEnviando(false);
      return;
    }
    // Si se entra para conectar un asistente de IA, Better Auth lleva solo a la pantalla de permisos.
    if (res.data && "redirect" in res.data && res.data.redirect && "url" in res.data && res.data.url) return;
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="auth-wrap">
      <form className="card auth-card" onSubmit={enviar}>
        <div className="brand">
          <div className="brand-mark"><Ic n="dumbbell" /></div>
          <div className="logo">Gym Tracker Pro</div>
        </div>
        <h1 className="section-title">{alta ? "Crear cuenta" : "Iniciar sesión"}</h1>
        {aviso && <p className="ayuda">{aviso}</p>}
        {error && <div className="auth-error" role="alert">{error}</div>}
        {alta && (
          <div className="field">
            <label htmlFor="nombre">Nombre</label>
            <input id="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} autoComplete="name" />
          </div>
        )}
        <div className="field">
          <label htmlFor="email">Correo electrónico</label>
          <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
        </div>
        <div className="field">
          <label htmlFor="password">Contraseña{alta ? " (mínimo 10 caracteres)" : ""}</label>
          <div className="con-boton"><input id="password" type={ver ? "text" : "password"} required minLength={alta ? 10 : 1} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={alta ? "new-password" : "current-password"} />
          <button type="button" className="btn secondary" aria-pressed={ver} onClick={() => setVer(!ver)}>{ver ? "Ocultar" : "Mostrar"}</button></div>
          {!alta && <p className="ayuda">¿La has olvidado? Todavía no se puede recuperar por correo: pide a quien administra la app que te la restablezca.</p>}
        </div>
        <button className="btn block" type="submit" disabled={enviando}>{enviando ? "Un momento…" : alta ? "Crear cuenta" : "Entrar"}</button>
        {alta ? (
          <p className="auth-alt">¿Ya tienes cuenta? <Link href={"/login" + consulta}>Inicia sesión</Link></p>
        ) : (
          registroAbierto && <p className="auth-alt">¿No tienes cuenta? <Link href={"/signup" + consulta}>Créala</Link></p>
        )}
      </form>
    </div>
  );
}
