"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useGym } from "@/components/store";
import { useUI } from "@/components/ui";
import { signOut } from "@/lib/auth-client";
import type { Ajustes } from "@/lib/gym/estado";

export default function PaginaCuenta() {
  const { usuario, ajustes, setAjustes, datos } = useGym();
  const ui = useUI();
  const router = useRouter();
  const [nivel, setNivel] = useState(ajustes.aiLevel);
  const [inten, setInten] = useState(ajustes.trainingIntensity);
  const salir = async () => {
    await signOut();
    router.replace("/login");
    router.refresh();
  };
  return (
    <section className="page active">
      <h2 className="page-title">Cuenta</h2>
      <div className="grid two">
        <div className="card">
          <h2 className="section-title">Tu cuenta</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Tus entrenamientos se guardan en tu cuenta: los verás igual en el móvil y en el ordenador.</p>
          <div className="field" style={{ marginTop: 14 }}><label>Nombre</label><code className="blk">{usuario.nombre || "—"}</code></div>
          <div className="field"><label>Correo</label><code className="blk">{usuario.email}</code></div>
          <p className="small-text muted">{datos.length} registros guardados.</p>
          <button className="btn secondary" type="button" onClick={salir}>Cerrar sesión</button>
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
      </div>
    </section>
  );
}
