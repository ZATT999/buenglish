"use client";
import { useEffect, useState, type ReactNode } from "react";
import { accent as preferred } from "@/lib/device";
import { useVoice, voice, type Accent } from "@/lib/voice";
import { Icon } from "./icons";

type Props = { text: string; accent?: Accent; slow?: boolean; url?: string; label?: string; className?: string; pressed?: boolean; disabled?: boolean; onPlay?: () => void; /** Distingue dos botones con el mismo texto */ id?: string; children?: ReactNode };

/** Botón de escuchar. Mientras suena, el mismo botón detiene. */
export function Say({ text, accent, slow, url, label, className = "tap", pressed, disabled, onPlay, id = "", children }: Props) {
  const v = useVoice();
  const mine = preferred.use();
  const a = accent ?? mine;
  const key = `${a}${slow ? "-lento" : ""}:${text}${id}`;
  const state = v.playing === key ? "stop" : v.busy === key ? "busy" : "listen";
  const press = () => {
    onPlay?.();
    if (state === "listen") voice.speak({ key, text, accent: a, slow, url }).catch(() => {}); // el aviso llega en `error`
    else voice.stop();
  };
  return (
    <button type="button" className={className} data-state={state} aria-pressed={pressed} disabled={disabled} onClick={press}
      aria-label={state === "stop" ? "Detener" : state === "busy" ? "Preparando el audio. Cancelar" : (label ?? `Escuchar: ${text}`)}>
      <Icon name={state === "listen" && slow ? "slow" : state} />
      {children}
    </button>
  );
}

/** Qué voz lee las frases y cómo cambiarla. */
export function VoiceNote() {
  const v = useVoice();
  const on = () => void voice.enableNatural().catch(() => {}); // el aviso llega en `error`
  return (
    <p className="label">
      {v.natural === "ready" ? <>Las frases las lee la voz natural. <button type="button" className="link" onClick={() => voice.disableNatural()}>Quitarla</button></>
        : v.natural === "loading" ? "Descargando la voz natural…"
        : <>{v.engine === "none" ? "Tu navegador no trae voz en inglés para leer las frases." : "Las frases las lee la voz de tu equipo."} <button type="button" className="link" onClick={on}>Descargar la voz natural</button> (92 MB, una sola vez)</>}
    </p>
  );
}

/** Aviso fijo abajo: aparece donde sea que esté leyendo la persona cuando pulsa escuchar. */
export function VoiceBar() {
  const v = useVoice();
  const [hidden, hide] = useState(false);
  // Un intento nuevo vuelve a mostrar el aviso
  useEffect(() => hide(false), [v.error, v.busy]);
  const loading = v.natural === "loading";
  const error = !hidden && v.error;
  const opening = v.progress >= 1;
  return (
    <div role="status" className="notice" data-open={Boolean(loading || error) || undefined}>
      {loading ? (
        <>
          <p>{opening ? "Preparando la voz natural…" : `Descargando la voz natural: ${Math.floor(v.progress * 100)} %`}</p>
          <progress value={opening ? undefined : v.progress} max={1} aria-label="Descarga de la voz natural" />
        </>
      ) : error ? (
        <>
          <p>{error}</p>
          {v.natural !== "ready" && <button type="button" className="act" onClick={() => void voice.enableNatural().catch(() => {})}>{v.natural === "error" ? "Reintentar" : "Descargar la voz natural (92 MB)"}</button>}
          <button type="button" className="tap" aria-label="Cerrar el aviso" onClick={() => hide(true)}><Icon name="close" /></button>
        </>
      ) : null}
    </div>
  );
}
