"use client";
import Link from "next/link";
import { useState } from "react";
import { Ic } from "@/components/icons";
import { useGym } from "@/components/store";
import { descargar, useUI } from "@/components/ui";
import { limpiarEjercicio, type Ejercicio } from "@/lib/gym/catalogo";
import { hoyISO, limpiarRegistro, mezclarRegistros, migrarDatos, musculoDe, num, pl, type Registro } from "@/lib/gym/core";
import { esEfectiva } from "@/lib/gym/efectivas";
import { limpiarMedida, mezclarMedidas, type Medida } from "@/lib/gym/medidas";
import { limpiarRutina, type Rutina } from "@/lib/gym/rutinas";
import type { Ajustes } from "@/lib/gym/estado";

const PRESETS = [[30, "30 segundos"], [45, "45 segundos"], [60, "1 minuto"], [75, "1 min 15 s"], [90, "1 min 30 s"], [120, "2 minutos"], [150, "2 min 30 s"], [180, "3 minutos"], [240, "4 minutos"], [300, "5 minutos"]] as const;
const celdaCSV = (v: unknown) => {
  let s = String(v);
  if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s; // evita que Excel interprete un nombre como fórmula
  return '"' + s.replace(/"/g, '""') + '"';
};

export default function PaginaHerramientas() {
  const { datos, medidas, propios, rutinas, ajustes, setDatos, setMedidas, setPropios, setRutinas, setAjustes, snapshot, ofrecerDeshacer } = useGym();
  const ui = useUI();
  const esPreset = PRESETS.some(([v]) => v === ajustes.descanso);
  const [personalizado, setPersonalizado] = useState(!esPreset);
  const [otroDescanso, setOtroDescanso] = useState(String(ajustes.descanso));
  const [errDescanso, setErrDescanso] = useState("");

  // ---------- Copias ----------
  function exportarJSON() {
    // La app original lee el campo «datos» e ignora el resto, así que esta copia sirve también allí.
    descargar(JSON.stringify({ version: 2, datos, medidas, ejercicios: propios, rutinas }, null, 2), "gym-tracker-backup-" + hoyISO() + ".json", "application/json");
    ui.toast("Copia exportada: " + pl(datos.length, "registro", "registros") + " y " + pl(medidas.length, "entrada", "entradas") + " de medidas");
  }
  function exportarCSV() {
    const filas: unknown[][] = [["Fecha", "Ejercicio", "Musculo", "Serie", "Peso", "Repeticiones", "RIR", "Efectiva", "Volumen"]];
    datos.forEach((d) => d.sets.forEach((x, i) => filas.push([d.fecha, d.maquina, musculoDe(d), i + 1, x.peso, x.reps, x.rir == null ? "" : x.rir, esEfectiva(x) ? "sí" : "no", x.peso * x.reps])));
    descargar("\ufeff" + filas.map((f) => f.map(celdaCSV).join(";")).join("\n"), "gym-tracker.csv", "text/csv;charset=utf-8");
  }
  async function importar(file: File) {
    try {
      const parsed = JSON.parse(await file.text());
      const arr: unknown[] | null = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.datos) ? parsed.datos : parsed && Array.isArray(parsed.records) ? parsed.records : null;
      if (!arr) throw new Error("el formato no se reconoce");
      const limpios = arr.map(limpiarRegistro).filter(Boolean) as Registro[];
      const lista = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
      const susMedidas = lista(parsed.medidas).map(limpiarMedida).filter(Boolean) as Medida[];
      const susFichas = lista(parsed.ejercicios).map(limpiarEjercicio).filter(Boolean) as Ejercicio[];
      const susRutinas = lista(parsed.rutinas).map(limpiarRutina).filter(Boolean) as Rutina[];
      if (!limpios.length && !susMedidas.length) throw new Error("no contiene entrenamientos válidos");
      const invalidos = arr.length - limpios.length;
      const fusion = mezclarRegistros(datos, limpios, { porFirma: true });
      const nuevos = fusion.length - datos.length;
      const r = await ui.abrirModal({
        titulo: "Importar copia",
        mensaje: "El archivo trae " + pl(limpios.length, "registro", "registros") + (invalidos ? " (" + invalidos + " no válidos, que se ignoran)" : "") + (susMedidas.length ? " y " + pl(susMedidas.length, "entrada", "entradas") + " de medidas" : "") + ". " + (nuevos > 0 ? nuevos + " no están todavía en tu historial." : "Los registros ya estaban en tu historial.") + " Fusionar añade lo nuevo sin tocar lo que tienes.",
        botones: [{ texto: "Cancelar", valor: "no", clase: "secondary" }, { texto: "Fusionar", valor: "fus" }, ...(datos.length ? [{ texto: "Sustituir todo…", valor: "sub", clase: "secondary menor" }] : [])],
      });
      if (!r || r.boton === "no") return;
      const sustituir = r.boton === "sub";
      if (sustituir && !(await ui.confirmar("Sustituir todo el historial", "Tus " + pl(datos.length, "registro", "registros") + (susMedidas.length ? " y tus medidas" : "") + " se cambiarán por los del archivo. Exporta antes una copia si no la tienes.", { ok: "Sustituir", peligro: true }))) return;
      const snap = snapshot();
      setDatos(sustituir ? migrarDatos(limpios) : fusion);
      if (susMedidas.length) setMedidas(mezclarMedidas(sustituir ? [] : medidas, susMedidas));
      const misFichas = sustituir ? [] : propios;
      if (susFichas.length) setPropios([...misFichas, ...susFichas.filter((e) => !misFichas.some((x) => x.id === e.id))]);
      const misRutinas = sustituir ? [] : rutinas;
      if (susRutinas.length) setRutinas([...misRutinas, ...susRutinas.filter((x) => !misRutinas.some((y) => y.id === x.id))]);
      ofrecerDeshacer(sustituir ? "Historial sustituido" : nuevos > 0 ? "Copia fusionada: " + pl(nuevos, "registro nuevo", "registros nuevos") : "Copia fusionada", snap, 12000);
    } catch (err) {
      ui.toast("No se pudo importar el archivo: " + (err as Error).message, "err");
    }
  }
  async function borrarTodo() {
    if (!datos.length) return ui.toast("No hay historial que borrar", "err");
    if (!(await ui.confirmar("Eliminar todo el historial", "Se borrarán los " + datos.length + " registros de tu cuenta. Podrás deshacerlo unos segundos; después ya no.", { ok: "Eliminar todo", peligro: true }))) return;
    const snap = snapshot();
    setDatos([]);
    ofrecerDeshacer("Historial eliminado", snap, 12000);
  }

  const guardarOtro = () => {
    const n = Math.round(num(otroDescanso, 0));
    if (n < 5 || n > 3600) return setErrDescanso("Entre 5 y 3600 segundos.");
    setErrDescanso("");
    if (n !== ajustes.descanso) setAjustes({ descanso: n });
  };

  return (
    <section className="page active">
      <h1 className="page-title">Herramientas</h1>
      <div className="grid two">
        <div className="card">
          <h2 className="section-title">Copia de seguridad</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Tus entrenamientos están guardados en tu cuenta. Puedes descargar una copia con entrenos, medidas, rutinas y ejercicios, o traer la de la versión anterior de la app.</p>
          <div className="form-actions">
            <button className="btn" type="button" onClick={exportarJSON}><Ic n="download" />Exportar JSON</button>
            <button className="btn secondary" type="button" onClick={exportarCSV}><Ic n="download" />Exportar CSV</button>
          </div>
          <div className="field" style={{ marginTop: 18 }}>
            <label htmlFor="importJSON">Importar copia JSON</label>
            <input type="file" id="importJSON" accept=".json,application/json" onChange={async (e) => { const f = e.target.files?.[0]; if (f) await importar(f); e.target.value = ""; }} />
          </div>
          <p className="muted small-text">Al importar podrás elegir entre fusionar con lo que ya tienes o sustituirlo todo.</p>
        </div>
        <div className="card">
          <h2 className="section-title">Entreno</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Cuánto descansas entre series y cómo se planifican las semanas.</p>
          <div className="field">
            <label htmlFor="descansoSelect">Duración</label>
            <select id="descansoSelect" value={personalizado ? "" : ajustes.descanso} onChange={(e) => { setPersonalizado(!e.target.value); setErrDescanso(""); if (e.target.value) { setAjustes({ descanso: Number(e.target.value) }); setOtroDescanso(e.target.value); } }}>
              {PRESETS.map(([val, txt]) => <option key={val} value={val}>{txt}</option>)}
              <option value="">Otra duración</option>
            </select>
          </div>
          {personalizado && (
            <div className="field">
              <label htmlFor="descansoCustom">Segundos</label>
              <input type="number" id="descansoCustom" min={5} max={3600} step={5} inputMode="numeric" value={otroDescanso} onChange={(e) => setOtroDescanso(e.target.value)} onBlur={guardarOtro} onKeyDown={(e) => e.key === "Enter" && guardarOtro()} />
              {errDescanso && <p className="campo-err" role="alert">{errDescanso}</p>}
            </div>
          )}
          <label className="casilla"><input type="checkbox" checked={ajustes.periodizar} onChange={(e) => setAjustes({ periodizar: e.target.checked })} /><span>Usar ciclos de carga y descarga<small>Cada cuarta semana, los pesos sugeridos bajan un 10 % para recuperar.</small></span></label>
        </div>
        <div className="card">
          <h2 className="section-title">Apariencia</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>El modo claro ayuda con mucha luz (por ejemplo, en el gimnasio).</p>
          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="temaSelect">Tema</label>
            <select id="temaSelect" value={ajustes.tema} onChange={(e) => { setAjustes({ tema: e.target.value as Ajustes["tema"] }); }}>
              <option value="oscuro">Oscuro (por defecto)</option>
              <option value="claro">Claro</option>
              <option value="auto">Igual que el sistema</option>
            </select>
          </div>
        </div>
        <div className="card">
          <h2 className="section-title">Ejercicios</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Músculos que trabaja cada uno, salto de peso, nombres y duplicados.</p>
          <Link className="btn secondary" href="/ejercicios"><Ic n="dumbbell" />Abrir el catálogo</Link>
        </div>
        <div className="card">
          <h2 className="section-title">Borrar historial</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Se borran todos tus entrenos. Rutinas, medidas y ajustes se conservan.</p>
          <button className="btn red" type="button" onClick={borrarTodo}><Ic n="trash" />Eliminar todo el historial</button>
        </div>
      </div>
    </section>
  );
}
