"use client";
// Formulario de un ejercicio con sus series. Sirve para registrar uno suelto y para editar uno del historial.
import { useRef, useState } from "react";
import { MUSCULOS, limpiarEjercicio } from "@/lib/gym/catalogo";
import { FECHA_RE, grupoConocido, grupoDe, gruposCatalogo, hayRecord, hoyISO, limpiarRegistro, mismoEjercicio, nuevoId, sesionesEjercicio, type Registro } from "@/lib/gym/core";
import { Ic } from "./icons";
import { EjercicioPicker } from "./pickers";
import { SetRow, UltimaVez } from "./series";
import { useGym } from "./store";
import { useTimer } from "./timer";
import { useUI, vibrar } from "./ui";
import { VideoTecnica } from "./video";

type FilaForm = { k: number; peso: string; reps: string; rir: string; hecha: boolean; just: boolean; sug: boolean };
let kSeq = 1;
const fila = (peso: unknown = "", reps: unknown = "", rir: unknown = "", hecha = false, sug = false): FilaForm => ({ k: kSeq++, peso: String(peso ?? ""), reps: String(reps ?? ""), rir: String(rir ?? ""), hecha, just: false, sug });
const filasDe = (d: Registro, hecha: boolean) => d.sets.map((s) => fila(s.peso, s.reps, hecha ? s.rir : "", hecha, !hecha));
const numero = (x: string) => {
  const r = x.replace(",", ".").trim();
  return r === "" ? null : Number(r);
};
type Errores = { fecha?: string; ejercicio?: string; rango?: string; series?: string; filas?: Record<number, string> };

export function FormRegistro({ editar, alGuardar }: { editar?: Registro; alGuardar?: () => void }) {
  const { datos, setDatos, cat, propios, setPropios } = useGym();
  const ui = useUI();
  const timer = useTimer();
  const raiz = useRef<HTMLFormElement>(null);
  const grupos = gruposCatalogo(datos, propios);
  const [fecha, setFecha] = useState(() => editar?.fecha ?? hoyISO());
  const [maquina, setMaquina] = useState(editar?.maquina ?? "");
  const [otro, setOtro] = useState("");
  const [musculo, setMusculo] = useState(() => (editar && MUSCULOS.includes(editar.muscle) ? editar.muscle : "Pecho"));
  const [repMin, setRepMin] = useState(String(editar?.repMin ?? 8));
  const [repMax, setRepMax] = useState(String(editar?.repMax ?? 12));
  const [filas, setFilas] = useState<FilaForm[]>(() => (editar ? filasDe(editar, true) : [fila(), fila(), fila()]));
  const [notas, setNotas] = useState(editar?.notas ?? "");
  const [err, setErr] = useState<Errores>({});
  const custom = maquina === "OTRA";
  const nombre = custom ? otro.replace(/\s+/g, " ").trim() : maquina;
  const pref = editar ? "ed" : "nuevo";

  const ultimaDe = (n: string) => (n ? sesionesEjercicio(datos, n).filter((d) => d.id !== editar?.id).pop() : undefined);
  const precargar = (u: Registro) => {
    setRepMin(String(u.repMin));
    setRepMax(String(u.repMax));
    setFilas(filasDe(u, false));
  };
  function elegir(v: string) {
    setMaquina(v);
    setErr((e) => ({ ...e, ejercicio: undefined }));
    if (v === "OTRA") return;
    const m = cat.de(v)?.principal ?? datos.find((d) => mismoEjercicio(d.maquina, v))?.muscle ?? grupoDe(v);
    setMusculo(MUSCULOS.includes(m) ? m : "Otros");
    const u = ultimaDe(v);
    if (u && !editar) precargar(u);
  }
  const cambiarFila = (k: number, p: Partial<FilaForm>) => {
    setFilas((fs) => fs.map((f) => (f.k === k ? { ...f, ...p } : f)));
    setErr((e) => ({ ...e, series: undefined, filas: undefined }));
  };
  function quitarFila(k: number) {
    if (filas.length < 2) return setErr((e) => ({ ...e, series: "Deja al menos una serie." }));
    const antes = filas;
    setFilas(filas.filter((x) => x.k !== k));
    ui.toast("Serie quitada", "ok", { accion: "Deshacer", tiempo: 6000, onClick: () => setFilas(antes) });
  }

  async function guardar() {
    const e: Errores = {};
    if (!FECHA_RE.test(fecha)) e.fecha = "Elige una fecha.";
    if (!nombre) e.ejercicio = custom ? "Escribe el nombre del ejercicio." : "Elige un ejercicio.";
    const leidas = filas.map((f) => ({ k: f.k, peso: numero(f.peso), reps: numero(f.reps), rir: numero(f.rir), hecha: f.hecha }));
    const marcadas = leidas.filter((s) => s.hecha);
    const elegidas = marcadas.length ? marcadas : leidas.filter((s) => s.peso !== null && s.reps !== null);
    if (!elegidas.length) e.series = "Rellena peso y repeticiones, y marca «Hecha» en las series que completaste.";
    elegidas.forEach((s) => {
      const m =
        s.peso === null || !Number.isFinite(s.peso) || s.peso < 0
          ? "Pon el peso (0 si es solo tu cuerpo)."
          : !Number.isInteger(s.reps) || s.reps! < 1
            ? "Pon las repeticiones: un número entero desde 1."
            : s.rir !== null && (!Number.isInteger(s.rir) || s.rir < 0 || s.rir > 10)
              ? "El RIR va de 0 a 10."
              : "";
      if (m) e.filas = { ...e.filas, [s.k]: m };
    });
    const min = Number(repMin),
      max = Number(repMax);
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min) e.rango = "El mínimo debe ser 1 o más y no pasar del máximo.";
    setErr(e);
    if (Object.keys(e).length) {
      setTimeout(() => raiz.current?.querySelector(".campo-err,.set-err")?.scrollIntoView({ block: "center", behavior: "smooth" }), 30);
      return;
    }
    if (!marcadas.length && !(await ui.confirmar("Ninguna serie marcada", "Se guardarán todas las que tienen peso y repeticiones, también las sugeridas. ¿Las hiciste todas?", { ok: "Guardar todas" }))) return;

    // Un ejercicio nuevo entra en el catálogo con su músculo, para que cuente bien desde el primer día.
    if (custom && !cat.de(nombre)) {
      const ficha = limpiarEjercicio({ nombre, principal: musculo });
      if (ficha) setPropios([...propios, ficha]);
    }
    const sets = elegidas.map((s) => ({ peso: s.peso!, reps: s.reps!, rir: s.rir }));
    const d = { fecha, maquina: nombre, muscle: musculo, repMin: min, repMax: max, sets, notas: notas.trim(), updatedAt: new Date().toISOString() };
    const rec = hayRecord(datos.filter((x) => x.id !== editar?.id), nombre, sets, fecha);
    const nuevo = limpiarRegistro(editar ? { ...editar, ...d } : { id: nuevoId("e"), ...d });
    if (!nuevo) return ui.toast("No se pudo guardar: revisa la fecha y el ejercicio", "err");
    setDatos(editar ? datos.map((x) => (x.id === editar.id ? nuevo : x)) : [...datos, nuevo]);
    if (rec) vibrar([40, 60, 40]);
    ui.toast((editar ? "Cambios guardados" : "Ejercicio guardado") + (rec ? ". ¡Nuevo récord en " + nombre + "!" : ""));
    if (!editar) {
      setMaquina("");
      setOtro("");
      setNotas("");
      setFilas([fila(), fila(), fila()]);
    }
    alGuardar?.();
  }

  return (
    <form ref={raiz} noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <div className="field">
        <label htmlFor={pref + "Ejercicio"}>Ejercicio</label>
        <EjercicioPicker id={pref + "Ejercicio"} valor={maquina} grupos={grupos} onChange={elegir} />
        {custom && <input aria-label="Nombre del ejercicio nuevo" placeholder="Nombre del ejercicio" style={{ marginTop: 10 }} maxLength={80} value={otro} onChange={(e) => { setOtro(e.target.value); if (grupoConocido(e.target.value)) setMusculo(grupoDe(e.target.value)); }} />}
        {err.ejercicio && <p className="campo-err" role="alert">{err.ejercicio}</p>}
      </div>
      <div className="grid campos">
        <div className="field">
          <label htmlFor={pref + "Fecha"}>Fecha</label>
          <input type="date" id={pref + "Fecha"} value={fecha} max={hoyISO()} onChange={(e) => setFecha(e.target.value)} />
          {err.fecha && <p className="campo-err" role="alert">{err.fecha}</p>}
        </div>
        <div className="field">
          <label htmlFor={pref + "Musculo"}>Músculo principal</label>
          <select id={pref + "Musculo"} value={musculo} onChange={(e) => setMusculo(e.target.value)}>{MUSCULOS.map((m) => <option key={m}>{m}</option>)}</select>
        </div>
        <fieldset className="field">
          <legend>Repeticiones objetivo</legend>
          <div className="rango">
            <input type="number" inputMode="numeric" min={1} max={100} value={repMin} onChange={(e) => setRepMin(e.target.value)} aria-label="Mínimo de repeticiones" />
            <span>a</span>
            <input type="number" inputMode="numeric" min={1} max={100} value={repMax} onChange={(e) => setRepMax(e.target.value)} aria-label="Máximo de repeticiones" />
          </div>
          {err.rango && <p className="campo-err" role="alert">{err.rango}</p>}
        </fieldset>
      </div>
      {nombre && !custom && <UltimaVez datos={datos} nombre={nombre} excluirId={editar?.id} />}
      <div className="sets">
        {filas.map((f, i) => (
          <SetRow
            key={f.k}
            n={i + 1}
            peso={f.peso}
            reps={f.reps}
            rir={f.rir}
            hecha={f.hecha}
            just={f.just}
            sugerida={f.sug}
            paso={cat.de(nombre)?.paso}
            error={err.filas?.[f.k]}
            onChange={(campo, valor) => cambiarFila(f.k, { [campo]: valor, ...(campo !== "rir" && { sug: false }) })}
            onCheck={() => { cambiarFila(f.k, { hecha: !f.hecha, just: !f.hecha, sug: false }); if (!f.hecha && !editar) timer.iniciarDescanso(); }}
            onRemove={() => quitarFila(f.k)}
          />
        ))}
      </div>
      {err.series && <p className="campo-err" role="alert">{err.series}</p>}
      <div className="form-actions">
        <button className="btn secondary" type="button" onClick={() => setFilas((fs) => { const u = fs[fs.length - 1]; return [...fs, fila(u?.peso, u?.reps, "", !!editar, !editar && !!u?.peso)]; })}><Ic n="plus" />Serie</button>
        {nombre && !custom && <button className="btn secondary" type="button" onClick={() => void ui.abrirModal({ titulo: "Técnica", contenido: <VideoTecnica nombre={nombre} />, botones: [{ texto: "Cerrar", valor: "ok", clase: "secondary" }] })}><Ic n="video" />Técnica</button>}
      </div>
      <div className="field" style={{ marginTop: 16 }}><label htmlFor={pref + "Notas"}>Notas (opcional)</label><input id={pref + "Notas"} placeholder="Ej.: buena técnica, cansancio" maxLength={200} value={notas} onChange={(e) => setNotas(e.target.value)} /></div>
      <button className="btn block" type="submit"><Ic n="save" />{editar ? "Guardar cambios" : "Guardar ejercicio"}</button>
    </form>
  );
}
