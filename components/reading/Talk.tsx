"use client";
import { useEffect, useRef, useState } from "react";
import { sends, setSends } from "@/lib/device";
import type { Reading } from "@/lib/reading";
import { tutor, useTutor } from "@/lib/tutor";
import { quoted } from "../bits";
import { Icon } from "../icons";
import { Retry } from "../Retry";

const TRY = ["¿Qué dijo?", "¿Por qué suena así?", "Dame otro ejemplo"];

/** Preguntarle a la guía, hablando o por escrito. Contesta en voz alta y queda escrito. */
export function Talk({ reading, line, close }: { reading: Reading; line: number; close: () => void }) {
  const t = useTutor(), allowed = sends.use();
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => tutor.about(reading, line), [reading, line]);
  useEffect(() => () => tutor.stop(), []);
  useEffect(() => void end.current?.scrollIntoView({ block: "nearest" }), [t.turns.length, t.phase]); // en Chrome devuelve una promesa
  const busy = t.phase === "hearing" || t.phase === "thinking", ask = (q: string) => { if (q.trim() && !busy) { setText(""); void tutor.ask(q.trim()); } };
  return (
    <section className="talk" aria-label="Pregúntale a la guía">
      <button type="button" className="tap" aria-label="Cerrar" onClick={close}><Icon name="close" /></button>
      <div className="turns" aria-live="polite">
        {t.turns.map((x, i) => <p key={i} className={x.who === "yo" ? "ui" : undefined}>{x.who === "yo" ? x.text : quoted(x.text)}</p>)}
        {busy && <p className="ui">{t.phase === "hearing" ? "Oyendo tu pregunta…" : "Pensando…"}</p>}
        {!t.turns.length && !busy && <p className="acts">{TRY.map((q) => <button key={q} type="button" className="act" onClick={() => ask(q)}>{q}</button>)}</p>}
        <div ref={end} />
      </div>
      {t.error && <Retry error={t.error} until={t.until} onRetry={() => { const q = t.turns.at(-1); void (q?.who === "yo" ? tutor.ask(q.text) : tutor.record()); }} />}
      <form onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder={t.phase === "recording" ? "Te escucho…" : "Pregunta en español o en inglés"} aria-label="Tu pregunta" enterKeyHint="send" autoComplete="off" />
        {text.trim() ? <button type="submit" className="tap" aria-label="Enviar"><Icon name="go" /></button>
          : t.phase === "speaking" ? <button type="button" className="tap" data-state="stop" aria-label="Callar" onClick={() => tutor.stop()}><Icon name="stop" /></button>
          : t.phase === "recording" ? <button type="button" className="tap" data-state="stop" aria-label="Terminar la pregunta" onClick={() => void tutor.send()}><Icon name="stop" /></button>
          : <button type="button" className="tap" disabled={busy} aria-label="Preguntar con la voz" onClick={() => { if (!allowed) setSends(true); void tutor.record(); }}><Icon name="mic" /></button>}
      </form>
      <p className="label">{allowed ? <>Tus preguntas habladas se envían a Groq para entenderlas. <button type="button" className="link" onClick={() => setSends(false)}>Dejar de enviarlas</button></> : "Si preguntas con la voz, la grabación se envía a Groq para entenderla. Si escribes, no hay grabación."}</p>
    </section>
  );
}
