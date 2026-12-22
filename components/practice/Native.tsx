"use client";
import { useEffect, useState, type FormEvent } from "react";
import { accessCode, sends, setSends } from "@/lib/device";
import type { Recording } from "@/lib/ear";
import { Icon } from "../icons";

type Answer = { text?: string; error?: string; locked?: boolean };
async function ask(rec: Recording, signal: AbortSignal): Promise<Answer> {
  const form = new FormData();
  form.set("audio", rec.wav, "voz.wav");
  if (accessCode.get()) form.set("code", accessCode.get());
  try {
    const r = await fetch("/api/listen", { method: "POST", body: form, signal });
    const body = await r.json();
    return r.ok ? { text: body.text } : { error: body.error, locked: r.status === 401 };
  } catch {
    return { error: "No hay conexión para enviar la grabación." };
  }
}

const plain = (t: string) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}' ]/gu, " ").split(" ").filter(Boolean);
/** Qué palabras de `a` están también en `b`, en el mismo orden. */
function shared(a: string[], b: string[]): Set<number> {
  const L = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0)), same = new Set<number>();
  for (let i = a.length; i--; ) for (let j = b.length; j--; ) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  for (let i = 0, j = 0; i < a.length && j < b.length; ) if (a[i] === b[j]) { same.add(i++); j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  return same;
}

/** Whisper escribe lo que oye sin saber qué se quería decir. Es lo único que manda la voz fuera del equipo: pide permiso. */
export function Native({ rec, text }: { rec: Recording; text: string }) {
  const allowed = sends.use(); // se da una vez y se puede retirar
  const [answer, setAnswer] = useState<Answer>();
  const [turn, retry] = useState(0);
  useEffect(() => {
    if (!allowed) return;
    const stop = new AbortController();
    setAnswer(undefined);
    const t = setTimeout(() => void ask(rec, stop.signal).then((a) => { if (!stop.signal.aborted) setAnswer(a); })); // en desarrollo React monta dos veces: así solo sale una petición
    return () => { clearTimeout(t); stop.abort(); };
  }, [allowed, rec, turn]);
  const unlock = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    accessCode.set(String(new FormData(e.currentTarget).get("code")).trim());
    retry(turn + 1);
  };

  const wanted = plain(text), missing = answer?.text ? wanted.filter((_, i) => !shared(wanted, plain(answer.text!)).has(i)) : [];
  return (
    <section className="part native">
      <h2 className="big ui">Lo que entendería un nativo</h2>
      {!allowed ? (
        <>
          <p className="ui">Un programa que transcribe voz escribe lo que oye, sin saber qué querías decir. Para eso tu grabación sale de este equipo y se envía a Groq.</p>
          <button type="button" className="act" onClick={() => setSends(true)}><Icon name="ear" />Permitir y ver qué entendió</button>
        </>
      ) : (
        <>
          {!answer ? <p className="ui">Escuchando tu grabación…</p>
            : answer.error ? <><p role="alert">{answer.error}</p>{answer.locked
              ? <form className="key" onSubmit={unlock}><input name="code" type="password" autoComplete="off" required aria-label="Código de acceso" placeholder="Código de acceso" /><button className="act"><Icon name="lock" />Usar</button></form>
              : <button type="button" className="act" onClick={() => retry(turn + 1)}><Icon name="redo" />Reintentar</button>}</>
            : !answer.text ? <p>No entendió ninguna palabra.</p>
            : <>
                <Transcript text={answer.text} wanted={wanted} />
                <p className="ui">{missing.length ? <>No entendió: <span lang="en">{missing.map((w) => `«${w}»`).join(", ")}</span>.</> : plain(answer.text).length > wanted.length ? "Entendió todo, y también palabras de más." : "Entendió todo."}</p>
              </>}
          <p className="label">Tus grabaciones se envían a Groq para esto. <button type="button" className="link" onClick={() => setSends(false)}>Dejar de enviarlas</button></p>
        </>
      )}
    </section>
  );
}

/** Lo que coincide va apagado; brilla lo que oyó distinto. */
function Transcript({ text, wanted }: { text: string; wanted: string[] }) {
  const words = text.trim().split(/\s+/), same = shared(words.map((w) => plain(w).join("")), wanted);
  const all = same.size === words.length;
  return <p lang="en">{words.map((w, i) => <span key={i}>{i > 0 && " "}{all || !same.has(i) ? (all ? w : <b>{w}</b>) : <span className="ui">{w}</span>}</span>)}</p>;
}
