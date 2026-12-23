"use client";
import { useState } from "react";
import { busquedaYouTube, extraerIdYouTube, videoIdDe, videoTip } from "@/lib/gym/videos";
import { Ic } from "./icons";
import { useGym } from "./store";
import { useUI } from "./ui";

/** Tarjeta de técnica de un ejercicio: vídeo incrustado o búsqueda + campo para pegar el enlace. */
export function VideoTecnica({ nombre }: { nombre: string }) {
  const { ajustes, setAjustes } = useGym();
  const ui = useUI();
  const [url, setUrl] = useState("");
  if (!nombre || nombre === "OTRA") return <div className="video-empty">Elige un ejercicio para ver su vídeo de técnica.</div>;
  const id = videoIdDe(nombre, ajustes.videosPropios, ajustes.videosOcultos);
  const tip = videoTip(nombre);
  const guardar = () => {
    const nuevo = extraerIdYouTube(url);
    if (!nuevo) return ui.toast("Ese enlace no parece de YouTube", "err");
    const ocultos = { ...ajustes.videosOcultos };
    delete ocultos[nombre];
    setAjustes({ videosPropios: { ...ajustes.videosPropios, [nombre]: nuevo }, videosOcultos: ocultos });
    setUrl("");
    ui.toast("Vídeo guardado para " + nombre);
  };
  const cambiar = () => {
    const propios = { ...ajustes.videosPropios };
    delete propios[nombre];
    setAjustes({ videosPropios: propios, videosOcultos: { ...ajustes.videosOcultos, [nombre]: true } });
  };
  return (
    <div className="video-card">
      <div className="video-head"><h3><Ic n="video" />Técnica · {nombre}</h3></div>
      {id ? (
        <>
          <div className="video-frame">
            <iframe src={"https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) + "?rel=0&playsinline=1"} title={"Técnica de " + nombre} loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
          </div>
          {tip && <div className="video-tip">{tip}</div>}
          <div className="video-actions">
            <a className="btn secondary" href={"https://www.youtube.com/watch?v=" + encodeURIComponent(id)} target="_blank" rel="noopener">Abrir en YouTube</a>
            <button type="button" className="btn secondary" onClick={cambiar}>Cambiar vídeo</button>
          </div>
          <div className="video-meta">Si el vídeo no carga, el autor ha bloqueado la reproducción fuera de YouTube: usa «Abrir en YouTube».</div>
        </>
      ) : (
        <>
          <div className="video-frame">
            <div className="video-placeholder">
              <div className="play"><Ic n="play" /></div>
              Busca un vídeo corto de técnica de <strong>{nombre}</strong> y pégalo aquí para verlo siempre dentro de la app.
            </div>
          </div>
          {tip && <div className="video-tip">{tip}</div>}
          <div className="video-search-list">
            <a href={busquedaYouTube(nombre)} target="_blank" rel="noopener"><span className="play-sm"><Ic n="play" /></span>Ver vídeos cortos de técnica (YouTube)</a>
          </div>
          <div className="field" style={{ margin: "14px 0 0" }}>
            <label htmlFor="videoUrl">Enlace del vídeo elegido (opcional)</label>
            <input id="videoUrl" className="video-url" placeholder="https://youtube.com/shorts/…" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} />
          </div>
          <div className="video-actions">
            <button type="button" className="btn" style={{ gridColumn: "1/-1" }} onClick={guardar}>Guardar vídeo</button>
          </div>
          <div className="video-meta">El vídeo se guarda en tu cuenta y lo verás en todos tus dispositivos.</div>
        </>
      )}
    </div>
  );
}
