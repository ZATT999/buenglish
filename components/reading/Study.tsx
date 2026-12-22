"use client";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useEar } from "@/lib/ear";
import { live, useLive, type LiveSnapshot, type Miss } from "@/lib/ear-live";
import { EAR_MODEL } from "@/lib/ear-model";
import { go } from "@/lib/nav";
import { keep, look, LEVELS, menuHref, readingHref, type Asked, type Look, type Mode, type Reading } from "@/lib/reading";
import { useSaid } from "@/lib/text-said";
import { lessonOf } from "@/lib/lesson";
import { lesson, useLesson } from "@/lib/lesson-player";
import { tutor } from "@/lib/tutor";
import type { SaidWord } from "@/lib/types";
import { bring, useReader } from "@/lib/use-reader";
import { recorded } from "@/lib/recorded";
import { useVoice, voice } from "@/lib/voice";
import { Icon, type IconName } from "../icons";
import { Said } from "../Said";
import { Say } from "../Voice";
import { Talk } from "./Talk";
import { Verse } from "./Verse";

const LOOKS: [keyof Look, string][] = [["sound", "Cómo suena"], ["es", "En español"], ["plain", "En otras palabras"]];
const MB = Math.round(EAR_MODEL.bytes / 1e6);
let spoken = ""; // qué texto es el que se está diciendo: al volver de la ficha de una palabra, lo ya dicho sigue dicho

/** El mismo texto de tres maneras: leerlo, decirlo en voz alta o escucharlo con una guía. El modo se cambia arriba, debajo de la caja. */
export function Study({ asked, reading, mode }: { asked: Asked; reading: Reading; mode: Mode }) {
  const [slow, setSlow] = useState(false);
  const lines = useMemo(() => reading.stanzas.flatMap((s) => s.lines), [reading]);
  const { said, error, retry } = useSaid(lines.map((l) => l.en));
  const words = lines.map((l) => said(l.en)), ready = words.every((w) => w) ? (words as SaidWord[][]) : undefined;
  const see = look.use(), heard = useLive(), c = useLesson(), v = useVoice(), key = readingHref(asked);
  const l: LiveSnapshot = spoken === key ? heard : { ...heard, phase: "off", passed: {}, error: null, finished: false };
  const reader = useReader(lines.map((x, i) => ({ i, en: x.en })), slow);

  const speaking = mode === "hablar" && l.phase !== "off", guided = mode === "escuchar" && c.phase !== "off" && c.phase !== "done";
  const now = mode === "leer" ? reader.now : speaking ? l.line : guided && c.kind !== "intro" ? c.line : undefined;
  useEffect(() => { if (now !== undefined && mode !== "leer") bring(`frase-${now}`, "center"); }, [now, mode]);

  // La voz ya grabada de este texto: se trae al llegar, para que suene en cuanto se pida
  useEffect(() => { if (mode !== "hablar") void recorded.open(reading); }, [reading, mode]);

  const done = Object.keys(l.passed).length;
  useEffect(() => keep(asked, reading, mode === "hablar" ? done : 0), [done]); // eslint-disable-line
  // Al cambiar de modo o de pantalla, todo se calla y se suelta el micrófono
  useEffect(() => () => { reader.quit(); live.stop(); lesson.stop(); tutor.stop(); voice.stop(); }, [mode]); // eslint-disable-line

  // Mientras la página suena, el micrófono no cuenta: se oiría a sí misma
  const sounding = Boolean(v.playing || v.busy);
  useEffect(() => { if (speaking) sounding ? live.hold() : live.resume(); }, [sounding, speaking]);
  // Leyendo en voz alta nadie toca la pantalla: que no se apague
  useEffect(() => {
    if (!speaking && !guided) return;
    const lock = navigator.wakeLock?.request("screen").catch(() => undefined);
    return () => void lock?.then((x) => x?.release());
  }, [speaking, guided]);

  const from = (i: number) => {
    if (!ready) return;
    spoken = key;
    l.phase === "off" ? void live.start(ready, i) : live.jump(i);
  };
  let i = -1;
  return (
    <>
      <header className="reading-head">
        <h1 className="big" lang="en">{reading.title}</h1>
        <p className="es">{reading.title_es}</p>
      </header>
      <div className="text-bar">
        {mode === "leer" && (
          <div className="acts">
            <button type="button" className="act" data-state={reader.now === undefined ? undefined : "stop"} onClick={() => (reader.now === undefined ? reader.read() : reader.stop())}><Icon name={reader.now === undefined ? "listen" : "stop"} />{reader.now === undefined ? "Escuchar todo" : "Detener"}</button>
            <button type="button" className="act" aria-pressed={slow} onClick={() => setSlow(!slow)}><Icon name="slow" />Más lento</button>
          </div>
        )}
        <div className="acts looks" role="group" aria-label="Qué se ve">
          {LOOKS.map(([id, name]) => <button key={id} type="button" className="act" aria-pressed={see[id]} onClick={() => look.set({ ...see, [id]: !see[id] })}>{name}</button>)}
        </div>
      </div>
      {error && <p className="ui">{error} <button type="button" className="link" onClick={retry}>Reintentar</button></p>}

      <ol className="verses" data-focus={now !== undefined || undefined}>
        {reading.stanzas.map((s, k) => {
          const first = i + 1, veiled = (n: number) => guided && n > c.shown;
          return (
            <li key={k} className="stanza">
              <ol>
                {s.lines.map((line) => {
                  const n = ++i, passed = mode === "hablar" ? l.passed[n] : undefined, here = now === n;
                  return (
                    <Verse key={n} i={n} line={line} words={words[n]} sound={see.sound} es={see.es} now={here} past={now !== undefined && n < now} veiled={veiled(n)}
                      marks={speaking && here ? l.marks : undefined} lit={guided && here && c.link ? [c.link.from, c.link.to] : undefined}
                      side={mode === "hablar"
                        ? <button type="button" className="tap" disabled={!ready} aria-label={passed ? "Dicho. Repetir desde aquí" : "Leer desde aquí"} onClick={() => from(n)}><Icon name={passed && !passed.skipped ? "check" : "mic"} /></button>
                        : !veiled(n) && <Say text={line.en} slow={slow} onPlay={() => { reader.quit(); if (guided) lesson.pause(); }} />}>
                      {speaking && here && l.misses.length > 0 && <Missed misses={l.misses} />}
                      {guided && here && c.link && <p className="ui link-note"><span lang="en" className="en">«{c.link.text}»</span> suena <Said say={c.link.say} ipa="ˈ" />. {c.link.why}</p>}
                    </Verse>
                  );
                })}
              </ol>
              {see.plain && s.plain && !veiled(first + s.lines.length - 1) && <p className="simple" lang="en">{s.plain}</p>}
            </li>
          );
        })}
      </ol>

      {mode === "leer" ? <End asked={asked} mode={mode} /> : mode === "hablar" ? <Speak l={l} total={lines.length} start={() => from(0)} ready={Boolean(ready)} asked={asked} />
        : <Listen reading={reading} c={c} start={() => ready && void lesson.start(lessonOf(reading, ready))} ready={Boolean(ready)} asked={asked} />}
    </>
  );
}

const End = ({ asked, mode }: { asked: Asked; mode: Mode }) => (
  <div className="acts end">
    <button type="button" className="act" onClick={() => go(readingHref({ ...asked, n: asked.n + 1 }, mode))}><Icon name="redo" />Otro texto de lo mismo</button>
    <button type="button" className="act" onClick={() => go(menuHref(mode))}><Icon name="go" />Otro tema</button>
    <span className="label">{LEVELS.find(([id]) => id === asked.level)![1]}</span>
  </div>
);

/** Lo que salió mal, debajo de su renglón: cómo sonó, cómo debía sonar y qué hacer. */
const Missed = ({ misses }: { misses: Miss[] }) => (
  <ul className="missed" aria-live="polite">
    {misses.slice(0, 3).map((m) => (
      <li key={m.word}>
        <p><span lang="en" className="bad">{m.text}</span> {m.missing ? <span className="ui">no se oyó.</span> : <><span className="ui">sonó</span> {m.heard ?? "distinto"} <button type="button" className="tap" aria-label={`Oír cómo dijiste «${m.text}»`} onClick={() => live.hear(m)}><Icon name="play" /></button></>} <span className="ui">Se dice</span> <Said say={m.say} ipa="ˈ" /> <Say text={m.text} label={`Oír cómo se dice «${m.text}»`} /></p>
        {m.tip && <p className="ui">{m.tip}</p>}
      </li>
    ))}
  </ul>
);

const Dock = ({ children, above }: { children: ReactNode; above?: ReactNode }) => <div className="dock">{above}<div className="controls">{children}</div></div>;
const Disc = ({ icon, name, level = 0, ...rest }: { icon: IconName; name: string; level?: number; disabled?: boolean; onClick: () => void }) => (
  <button type="button" className="disc" aria-label={name} style={{ "--level": level } as CSSProperties} {...rest}><Icon name={icon} /></button>
);

const HINTS = { silencio: "No te oigo. Acércate al micrófono.", ruido: "Hay mucho ruido y no distingo tu voz.", "otra cosa": "Eso no es este renglón. Vuelve a empezarlo." };
/** Decirlo en voz alta: el micrófono abierto y el texto que se va encendiendo. */
function Speak({ l, total, start, ready, asked }: { l: LiveSnapshot; total: number; start: () => void; ready: boolean; asked: Asked }) {
  const e = useEar(), on = l.phase !== "off";
  const clean = Object.values(l.passed).filter((p) => !p.tries && !p.skipped).length, left = l.marks.filter((m) => m === "bad").length;
  const tell = l.error ? l.error
    : l.phase === "opening" ? "Abriendo el micrófono…"
    : l.model !== null && on ? `Ya puedes leer. Mientras, bajo lo que revisa tu voz: ${Math.round(l.model * MB)} de ${MB} MB.`
    : l.phase === "checking" ? "Revisando…"
    : l.phase === "held" ? "Escucha y luego repite."
    : l.phase === "listening" ? (l.hint ? HINTS[l.hint] : left ? `Otra vez: ${left > 1 ? "basta con las palabras en rojo" : "basta con la palabra en rojo"}.` : "Te escucho.")
    : l.finished ? `¡Lo leíste entero! ${clean} de ${total} renglones a la primera.`
    : `Toca y lee en voz alta: las palabras se encienden según las dices. Si una sale mal, queda en rojo y la repites. Tu voz no sale de este equipo${e.model === "ready" ? "" : `; la primera vez se descargan ${MB} MB`}.`;
  return (
    <>
      <Dock>
        <Disc icon={on ? "stop" : l.finished ? "redo" : "mic"} name={on ? "Terminar" : l.finished ? "Leerlo otra vez" : "Empezar a leer en voz alta"} level={l.level} disabled={!ready} onClick={() => (on ? live.stop() : start())} />
        <p className={on || l.finished ? "tell" : "tell ui"} role={l.error ? "alert" : "status"}>{tell}</p>
        {on && <button type="button" className="act" onClick={() => live.skip()}>Saltar<Icon name="right" /></button>}
      </Dock>
      {l.finished && <End asked={asked} mode="hablar" />}
    </>
  );
}

/** Escucharlo con la guía, y preguntarle. */
function Listen({ reading, c, start, ready, asked }: { reading: Reading; c: ReturnType<typeof useLesson>; start: () => void; ready: boolean; asked: Asked }) {
  const v = useVoice(), [asking, setAsking] = useState(false);
  const on = c.phase === "playing" || c.phase === "preparing", idle = c.phase === "off" || c.phase === "done";
  // Brave en Linux no trae ninguna voz: sin la natural no hay clase, así que el mismo botón la baja y empieza
  const taped = recorded.knows(reading), mute = v.engine === "none", loading = v.natural === "loading" && !taped;
  const begin = async () => {
    voice.unlock(); // dentro del toque
    if (taped && (await recorded.open(reading))) return start();
    if (mute) await voice.enableNatural();
    if (voice.now().natural === "ready" || !mute) start();
  };
  return (
    <>
      <Dock above={asking && <Talk reading={reading} line={idle ? 0 : c.line} close={() => setAsking(false)} />}>
        <Disc icon={c.phase === "preparing" || (idle && loading) ? "busy" : on ? "pause" : c.phase === "done" ? "redo" : "play"} name={on ? "Pausar" : idle ? "Empezar la clase" : "Seguir"} disabled={!ready || (idle && loading)} onClick={() => (idle ? void begin() : on ? lesson.pause() : lesson.resume())} />
        {!idle && (
          <div className="steps">
            <button type="button" className="tap" aria-label="Renglón anterior" onClick={() => lesson.back()}><Icon name="left" /></button>
            <button type="button" className="tap" aria-label="Repetir este renglón" onClick={() => lesson.repeat()}><Icon name="redo" /></button>
            <button type="button" className="tap" aria-label="Renglón siguiente" onClick={() => lesson.next()}><Icon name="right" /></button>
          </div>
        )}
        <p className={idle ? "tell own-row ui" : "tell own-row"} role={c.error ? "alert" : undefined}>
          {c.error ?? (idle && loading ? `Descargando la voz de la guía: ${Math.floor(v.progress * 100)} %. Es una sola vez.` : c.phase === "done" ? "Ya lo oíste entero. Prueba ahora a decirlo tú, en «Hablar»."
            : idle ? "Oyes cada renglón sin verlo, y luego la guía te dice qué significa y cómo se junta al hablar." + (mute && !taped ? " La primera vez se descargan 92 MB." : "")
            : c.phase === "preparing" && !c.saying ? <span className="ui">Preparando la voz…</span>
            : c.kind === "think" ? <span className="ui">¿Qué entendiste?</span>
            // La explicación entera está bajo el renglón: aquí saldría a pedazos
            : c.kind === "link" ? <span className="ui">Fíjate cómo se junta al hablar.</span> : c.saying)}
        </p>
        <button type="button" className="act" aria-expanded={asking} onClick={() => { if (on) lesson.pause(); if (asking) tutor.stop(); setAsking(!asking); }}><Icon name="ask" />Preguntar</button>
      </Dock>
      {idle && !taped && !mute && !loading && v.natural !== "ready" && <p className="label voice-offer">La guía suena mucho mejor con la voz natural. <button type="button" className="link" onClick={() => void voice.enableNatural()}>Descargarla</button> (92 MB, una sola vez)</p>}
      {c.phase === "done" && <End asked={asked} mode="escuchar" />}
    </>
  );
}
