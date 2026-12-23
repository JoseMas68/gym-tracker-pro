"use client";
// Conectar un asistente de IA y ver o retirar los permisos dados.
import { useEffect, useState } from "react";
import { desconectar, listarConexiones } from "@/actions/gym";
import type { Conexion } from "@/lib/gym/repo";
import { useUI } from "./ui";

export function DireccionMcp() {
  const ui = useUI();
  const url = window.location.origin + "/api/mcp";
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(url);
      ui.toast("Dirección copiada");
    } catch {
      ui.toast("No se pudo copiar: selecciónala a mano", "err");
    }
  };
  return (
    <div className="field">
      <label htmlFor="urlMcp">Dirección para tu asistente</label>
      <div className="con-boton">
        <input id="urlMcp" value={url} readOnly onFocus={(e) => e.target.select()} />
        <button type="button" className="btn secondary" onClick={copiar}>Copiar</button>
      </div>
    </div>
  );
}

export function ConexionIA() {
  const ui = useUI();
  const [lista, setLista] = useState<Conexion[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const cargar = () => listarConexiones().then((l) => { setLista(l); setFallo(false); }, () => setFallo(true));
  useEffect(() => {
    void cargar();
  }, []);
  async function quitar(c: Conexion) {
    if (!(await ui.confirmar("Desconectar " + c.nombre, "Dejará de poder consultar tus datos desde este momento. Tu plan y tus borradores se quedan.", { ok: "Desconectar", peligro: true }))) return;
    setOcupado(true);
    try {
      await desconectar(c.clientId);
      ui.toast(c.nombre + " desconectado");
      await cargar();
    } catch {
      ui.toast("No se pudo desconectar. Inténtalo de nuevo.", "err");
    } finally {
      setOcupado(false);
    }
  }
  return (
    <div className="card" id="asistente">
      <h2 className="section-title">Asistente de IA</h2>
      <p className="muted small-text" style={{ marginTop: -6 }}>Conéctalo para que consulte tu progreso y te proponga planes. Pega esta dirección en Claude (Conectores → Añadir conector personalizado) o en ChatGPT (chatgpt.com/plugins → + → servidor MCP personalizado).</p>
      <div style={{ marginTop: 14 }}><DireccionMcp /></div>
      {fallo ? (
        <p className="campo-err" role="alert">No se han podido cargar las conexiones.</p>
      ) : (
        lista && (
          <div className="ex-manage">
            {lista.length ? lista.map((c) => (
              <div className="row" key={c.clientId}>
                <div className="grow"><b>{c.nombre}</b><small>{c.puedeProponer ? "Consulta y propone" : "Solo consulta"}{c.desde && " · desde el " + new Date(c.desde).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}</small></div>
                <button type="button" className="btn small secondary" disabled={ocupado} aria-label={"Desconectar " + c.nombre} onClick={() => quitar(c)}>Desconectar</button>
              </div>
            )) : <p className="muted small-text">No hay ningún asistente conectado.</p>}
          </div>
        )
      )}
    </div>
  );
}
