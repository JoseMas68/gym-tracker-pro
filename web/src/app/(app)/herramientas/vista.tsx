"use client";
import { useEffect, useState } from "react";
import { Ic } from "@/components/icons";
import { useGym } from "@/components/store";
import { descargar, useUI } from "@/components/ui";
import { calcularSugerencias, claveSug, incoherenciasMusculo, musculoDeFusion, resumenEjercicios } from "@/lib/gym/analisis";
import { ejercicios, fmtFecha, grupoDe, hoyISO, limpiarRegistro, mezclarRegistros, migrarDatos, musculoDe, type Registro } from "@/lib/gym/core";
import type { Ajustes } from "@/lib/gym/estado";

const PRESETS = [[30, "30 segundos"], [45, "45 segundos"], [60, "1 minuto"], [75, "1 min 15 s"], [90, "1 min 30 s"], [120, "2 minutos"], [150, "2 min 30 s"], [180, "3 minutos"], [240, "4 minutos"], [300, "5 minutos"]] as const;
const celdaCSV = (v: unknown) => {
  let s = String(v);
  if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s; // evita que Excel interprete un nombre como fórmula
  return '"' + s.replace(/"/g, '""') + '"';
};

export default function PaginaHerramientas() {
  const g = useGym();
  const { datos, ajustes, setDatos, setAjustes, snapshot, ofrecerDeshacer } = g;
  const ui = useUI();
  const [gestion, setGestion] = useState(false);
  const esPreset = PRESETS.some(([v]) => v === ajustes.descanso);
  const [selDescanso, setSelDescanso] = useState(esPreset ? String(ajustes.descanso) : "");
  const [otroDescanso, setOtroDescanso] = useState(esPreset ? "" : String(ajustes.descanso));
  useEffect(() => {
    const p = PRESETS.some(([v]) => v === ajustes.descanso);
    setSelDescanso(p ? String(ajustes.descanso) : "");
    setOtroDescanso(p ? "" : String(ajustes.descanso));
  }, [ajustes.descanso]);
  const sugerencias = calcularSugerencias(datos, ajustes.fusionIgnoradas);
  const v = ajustes.descanso,
    m = Math.floor(v / 60),
    s = v % 60;

  // ---------- Copias ----------
  function exportarJSON() {
    descargar(JSON.stringify(datos, null, 2), "gym-tracker-backup-" + hoyISO() + ".json", "application/json");
    ui.toast("Copia exportada (" + datos.length + " registros)");
  }
  function exportarCSV() {
    const filas: unknown[][] = [["Fecha", "Ejercicio", "Musculo", "Serie", "Peso", "Repeticiones", "RIR", "Volumen"]];
    datos.forEach((d) => d.sets.forEach((x, i) => filas.push([d.fecha, d.maquina, musculoDe(d), i + 1, x.peso, x.reps, x.rir == null ? "" : x.rir, x.peso * x.reps])));
    descargar("\ufeff" + filas.map((f) => f.map(celdaCSV).join(";")).join("\n"), "gym-tracker.csv", "text/csv;charset=utf-8");
  }
  async function importar(file: File) {
    try {
      const parsed = JSON.parse(await file.text());
      const arr: unknown[] | null = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.datos) ? parsed.datos : parsed && Array.isArray(parsed.records) ? parsed.records : null;
      if (!arr) throw new Error("el formato no se reconoce");
      const limpios = arr.map(limpiarRegistro).filter(Boolean) as Registro[];
      if (!limpios.length) throw new Error("no contiene entrenamientos válidos");
      const invalidos = arr.length - limpios.length;
      const fusion = mezclarRegistros(datos, limpios, { porFirma: true });
      const nuevos = fusion.length - datos.length;
      const r = await ui.abrirModal({
        titulo: "Importar copia",
        mensaje: "El archivo trae " + limpios.length + " registros" + (invalidos ? " (" + invalidos + " no válidos se ignoran)" : "") + ". " + (nuevos > 0 ? nuevos + " no están todavía en tu historial." : "Todos ellos ya estaban en tu historial.") + " Fusionar mantiene lo que tienes y añade lo nuevo; sustituir reemplaza todo.",
        botones: [{ texto: "Cancelar", valor: "no", clase: "secondary" }, { texto: "Sustituir todo", valor: "sub", clase: "red" }, { texto: "Fusionar", valor: "fus", clase: "green" }],
      });
      if (!r || r.boton === "no") return;
      const snap = snapshot();
      const siguiente = r.boton === "sub" ? migrarDatos(limpios) : fusion;
      setDatos(siguiente);
      ofrecerDeshacer(r.boton === "sub" ? "Historial sustituido (" + siguiente.length + " registros)" : "Copia fusionada: " + Math.max(0, nuevos) + " registros nuevos", snap, 9000);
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

  // ---------- Descanso ----------
  function guardarDescanso() {
    const n = Math.round(Number(otroDescanso || selDescanso || ajustes.descanso));
    if (!isFinite(n) || n < 5 || n > 3600) return ui.toast("Pon un tiempo entre 5 y 3600 segundos", "err");
    setAjustes({ descanso: n });
    ui.toast("Descanso guardado: " + n + " s");
  }

  // ---------- Ejercicios ----------
  /** Une `origen` con `destino` (o renombra, si destino aún no existe) en historial, rutinas, sesión y vídeos */
  function fusionar(origen: string, destinoRaw: string) {
    const destino = String(destinoRaw).replace(/\s+/g, " ").trim().slice(0, 80);
    if (!destino || destino === origen) return;
    const snap = snapshot(),
      ahora = new Date().toISOString();
    const musc = musculoDeFusion(datos, origen, destino);
    let n = 0;
    setDatos(datos.map((d) => (d.maquina === origen ? (n++, { ...d, maquina: destino, muscle: musc, updatedAt: ahora }) : d)));
    if (g.rutinas.some((r) => r.ejercicios.some((e) => e.maquina === origen)))
      g.setRutinas(g.rutinas.map((r) => ({ ...r, ejercicios: r.ejercicios.map((e) => (e.maquina === origen ? { ...e, maquina: destino, musculo: musc } : e)) })));
    if (g.sesion?.ejercicios.some((e) => e.maquina === origen))
      g.setSesion({ ...g.sesion, ejercicios: g.sesion.ejercicios.map((e) => (e.maquina === origen ? { ...e, maquina: destino, musculo: musc } : e)) }, { ya: true });
    if (ajustes.videosPropios[origen]) {
      const p = { ...ajustes.videosPropios };
      if (!p[destino]) p[destino] = p[origen];
      delete p[origen];
      setAjustes({ videosPropios: p });
    }
    if (g.ejProgreso === origen) g.setEjProgreso(destino);
    ofrecerDeshacer("«" + origen + "» → «" + destino + "» (" + n + " registros)", snap, 9000);
  }
  async function renombrar(origen: string) {
    const r = await ui.abrirModal({
      titulo: "Renombrar o unir",
      mensaje: "Escribe el nuevo nombre. Si coincide con otro ejercicio que ya tienes, se unirán sus registros.",
      campos: [{ id: "n", label: "Nombre", valor: origen, lista: ejercicios(datos).filter((x) => x !== origen), maxlength: 80 }],
      botones: [{ texto: "Cancelar", valor: "no", clase: "secondary" }, { texto: "Guardar", valor: "si", clase: "green" }],
    });
    if (!r || r.boton !== "si") return;
    const nuevo = r.valores.n.trim();
    if (nuevo && nuevo !== origen) fusionar(origen, nuevo);
  }
  async function revisarMusculos() {
    const inc = incoherenciasMusculo(datos);
    if (!inc.length) return ui.toast("Todos los grupos musculares son coherentes");
    const total = inc.reduce((a, x) => a + x.n, 0);
    const r = await ui.abrirModal({
      titulo: "Revisar músculos",
      mensaje: "Estos registros tienen un grupo muscular distinto al habitual de su ejercicio:",
      contenido: (
        <div className="ex-manage">
          {inc.map((x) => (
            <div className="row" key={x.maquina + x.de}>
              <div className="grow"><b>{x.maquina}</b><small>{x.de} → {x.a} · {x.n} registro{x.n > 1 ? "s" : ""}</small></div>
            </div>
          ))}
        </div>
      ),
      botones: [{ texto: "Dejar como está", valor: "no", clase: "secondary" }, { texto: "Corregir " + total, valor: "si", clase: "green" }],
    });
    if (!r || r.boton !== "si") return;
    const snap = snapshot(),
      ahora = new Date().toISOString();
    setDatos(datos.map((d) => {
      const gr = grupoDe(d.maquina);
      return gr !== "Otros" && musculoDe(d) !== gr ? { ...d, muscle: gr, updatedAt: ahora } : d;
    }));
    ofrecerDeshacer(total + " registros corregidos", snap);
  }

  return (
    <section className="page active">
      <h2 className="page-title">Herramientas</h2>
      <div className="grid two">
        <div className="card">
          <h2 className="section-title">Copia de seguridad</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Tus entrenamientos están guardados en tu cuenta. Aun así puedes descargar una copia cuando quieras, o traer la de la versión anterior de la app.</p>
          <div className="form-actions">
            <button className="btn green" type="button" onClick={exportarJSON}><Ic n="download" />Exportar JSON</button>
            <button className="btn secondary" type="button" onClick={exportarCSV}><Ic n="download" />Exportar CSV</button>
          </div>
          <div className="field" style={{ marginTop: 18 }}>
            <label htmlFor="importJSON">Importar copia JSON</label>
            <input type="file" id="importJSON" accept=".json,application/json" onChange={async (e) => { const f = e.target.files?.[0]; if (f) await importar(f); e.target.value = ""; }} />
          </div>
          <p className="muted small-text">Al importar podrás elegir entre <b>fusionar</b> con lo que ya tienes (recomendado) o <b>sustituir</b> todo.</p>
        </div>
        <div className="card">
          <h2 className="section-title">Descanso entre series</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>El reloj aparece al marcar una serie. Aquí eliges cuánto dura.</p>
          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="descansoSelect">Tiempo de descanso</label>
            <select id="descansoSelect" value={selDescanso} onChange={(e) => { setSelDescanso(e.target.value); if (e.target.value) setOtroDescanso(""); }}>
              {!selDescanso && <option value="">Personalizado</option>}
              {PRESETS.map(([val, txt]) => <option key={val} value={val}>{txt}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="descansoCustom">Otro tiempo (segundos)</label><input type="number" id="descansoCustom" min={5} max={3600} step={5} inputMode="numeric" placeholder="Ej.: 100" value={otroDescanso} onChange={(e) => setOtroDescanso(e.target.value)} /></div>
          <button className="btn green" type="button" onClick={guardarDescanso}>Guardar descanso</button>
          <p className="muted small-text" style={{ marginTop: 12 }}>Ahora mismo: {m ? m + " min" + (s ? " " + s + " s" : "") : v + " s"}.</p>
        </div>
        <div className="card">
          <h2 className="section-title">Apariencia</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>El modo claro ayuda con mucha luz (por ejemplo, en el gimnasio).</p>
          <div className="field" style={{ marginTop: 14 }}>
            <label htmlFor="temaSelect">Tema</label>
            <select id="temaSelect" value={ajustes.tema} onChange={(e) => { setAjustes({ tema: e.target.value as Ajustes["tema"] }); ui.toast("Tema actualizado"); }}>
              <option value="oscuro">Oscuro (por defecto)</option>
              <option value="claro">Claro</option>
              <option value="auto">Igual que el sistema</option>
            </select>
          </div>
        </div>
        <div className="card">
          <h2 className="section-title">Ejercicios</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Une los ejercicios duplicados o mal escritos para que sus récords y gráficas no queden repartidos.</p>
          <div>
            {sugerencias.map((p) => (
              <div className="sugerencia" key={claveSug(p)}>
                <b>«{p.a}»</b> y <b>«{p.b}»</b> parecen el mismo ejercicio ({p.na} y {p.nb} registros).
                <div className="acts">
                  <button type="button" className="btn small" onClick={() => fusionar(p.b, p.a)}>Unir en «{p.a}»</button>
                  <button type="button" className="btn small" onClick={() => fusionar(p.a, p.b)}>Unir en «{p.b}»</button>
                  <button type="button" className="btn small secondary" onClick={() => setAjustes({ fusionIgnoradas: [...ajustes.fusionIgnoradas, claveSug(p)] })}>Son distintos</button>
                </div>
              </div>
            ))}
          </div>
          <div className="form-actions">
            <button className="btn secondary" type="button" onClick={() => setGestion((x) => !x)}><Ic n="merge" />Gestionar ejercicios</button>
            <button className="btn secondary" type="button" onClick={revisarMusculos}><Ic n="pulse" />Revisar músculos</button>
          </div>
          {gestion && (
            <div className="ex-manage">
              {datos.length ? (
                resumenEjercicios(datos).map((x) => (
                  <div className="row" key={x.nombre}>
                    <div className="grow"><b>{x.nombre}</b><small>{x.muscle} · {x.n} registros · último {fmtFecha(x.ultima)}</small></div>
                    <button type="button" className="btn small secondary" aria-label={"Renombrar o unir " + x.nombre} onClick={() => renombrar(x.nombre)}><Ic n="edit" /></button>
                  </div>
                ))
              ) : (
                <div className="empty">Aún no hay ejercicios.</div>
              )}
            </div>
          )}
        </div>
        <div className="card">
          <h2 className="section-title">Datos</h2>
          <p className="muted small-text" style={{ marginTop: -6 }}>Borra todo tu historial de entrenamientos. Las rutinas y los ajustes se conservan.</p>
          <button className="btn red" type="button" onClick={borrarTodo}><Ic n="trash" />Eliminar todo el historial</button>
        </div>
      </div>
    </section>
  );
}
