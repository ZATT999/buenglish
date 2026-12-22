"use client";
import "./text.css";
import { useEffect, useRef, useState } from "react";
import { fillBox } from "@/lib/box";
import { accent as preferred, accessCode } from "@/lib/device";
import { practice } from "@/lib/practice";
import { MAX_TEXT } from "@/lib/sentences";
import { useSaid, withSigns } from "@/lib/text-said";
import { englishOf, explainFirst, openText, see, useText, type Look, type Script } from "@/lib/text-store";
import { useGet } from "@/lib/use-get";
import { voice } from "@/lib/voice";
import { Icon } from "../icons";
import { Sentence } from "./Sentence";

const LOOKS: [Look, string][] = [["both", "Los dos"], ["said", "Pronunciación"], ["text", "Texto"]];
const SCRIPTS: [Script, string][] = [["easy", "Fácil"], ["ipa", "AFI"]];
const EXAMPLE = "I've been meaning to call you, but things got out of hand at work.";

export function TextView() {
  const { doc, lines, look, script, slow } = useText();
  const { data: ai } = useGet<{ enabled?: boolean; needsCode?: boolean }>("/api/ai");
  const code = accessCode.use();
  const locked = ai?.needsCode === true && !code;
  const ready = ai?.enabled === true;
  useEffect(() => { if (ready && !locked) explainFirst(); }, [ready, locked, doc.text]);

  const all = lines.map((line, i) => ({ line, x: doc.explained[i], ...englishOf(line, doc.explained[i], lines) }));
  /** Si tenía un error, se oye y se practica la versión correcta */
  const good = all.flatMap(({ x, en }, i) => (en ? [{ i, en: x?.fix.en || en, es: x?.es ?? "" }] : []));
  const { said, error, retry } = useSaid(all.flatMap(({ en }) => en ?? []));
  const reader = useReader(good, slow);

  const [copied, setCopied] = useState("");
  const copy = async () => {
    const plain = all.map(({ line, en }) => (en && said(en)?.map((w) => (w.say ? withSigns(w.text, script === "ipa" ? w.ipa : w.say) : w.text)).join(" ").replace(/\/ /g, "/")) || line).join("\n");
    setCopied(await navigator.clipboard.writeText(plain).then(() => "Copiada", () => "Tu navegador no dejó copiar"));
    setTimeout(() => setCopied(""), 1800);
  };

  if (!lines.length) return (
    <section className="text-empty">
      <h1 className="big">Escribe o pega arriba una frase o un texto en inglés.</h1>
      <p className="ui">Verás cómo suena cada palabra, qué quiere decir cada frase y otras formas de decirla. Si lo escribes en español, te lo paso a inglés.</p>
      <button type="button" className="act" onClick={() => openText(EXAMPLE)}><Icon name="go" />Ver un ejemplo</button>
    </section>
  );
  // La primera sin explicar invita a seguir con las demás
  const gap = all.findIndex(({ x }) => !x);
  return (
    <>
      <h1 className="sr">Texto</h1>
      <div className="text-bar">
        <div className="acts">
          <button type="button" className="act" data-state={reader.now === undefined ? "listen" : "stop"} disabled={!good.length} onClick={() => (reader.now === undefined ? reader.read() : reader.stop())}>
            <Icon name={reader.now === undefined ? "listen" : "stop"} />{reader.now === undefined ? "Escuchar todo" : "Detener"}
          </button>
          <button type="button" className="act" aria-pressed={slow} onClick={() => see({ slow: !slow })}><Icon name="slow" />Más lento</button>
        </div>
        <div className="acts looks" role="group" aria-label="Qué se ve">
          {LOOKS.map(([id, name]) => <button key={id} type="button" className="act" aria-pressed={look === id} onClick={() => see({ look: id })}>{name}</button>)}
        </div>
        <div className="acts looks" role="group" aria-label="Cómo se escribe la pronunciación" data-off={look === "text" || undefined}>
          {SCRIPTS.map(([id, name]) => <button key={id} type="button" className="act" aria-pressed={script === id} aria-label={id === "ipa" ? "AFI, alfabeto fonético" : undefined} onClick={() => see({ script: id })}>{name}</button>)}
        </div>
      </div>
      {look === "said" && <button type="button" className="act" onClick={copy}><Icon name={copied === "Copiada" ? "check" : "copy"} /><span role="status">{copied || "Copiar la pronunciación"}</span></button>}
      {error && <p className="ui">{error} <button type="button" className="link" onClick={retry}>Reintentar</button></p>}

      <ol className="sentences" data-look={look} data-reading={reader.now !== undefined || undefined}>
        {all.map(({ line, x, en, spanish }, i) => (
          <Sentence key={i} i={i} line={line} x={x} en={en} spanish={spanish} words={en ? said(en) : undefined} now={reader.now === i}
            ai={ai && ready && doc.text.length <= MAX_TEXT} locked={locked} first={i === gap} left={lines.length - i}
            onPractice={() => {
              reader.stop();
              practice.open({ items: good.map((g) => g.en), index: good.findIndex((g) => g.i === i), es: good.map((g) => g.es) });
            }} onSound={reader.quit} />
        ))}
      </ol>

      {doc.summary && <section className="part"><h2 className="label">En resumen</h2><p className="ui">{doc.summary}</p></section>}
      <div className="part text-end">
        <button type="button" className="act" onClick={() => fillBox(doc.text)}><Icon name="edit" />Editar el texto</button>
        <p className="label">
          {ai && !ready ? "La explicación con IA no está activada en esta página. La pronunciación y la voz funcionan igual."
            : ready && doc.text.length > MAX_TEXT ? `La IA explica textos de hasta ${MAX_TEXT} letras y este tiene ${doc.text.length}. Para ver la explicación, pégalo por partes.`
            : gap !== 0 && "La explicación la escribió una IA y puede tener errores."}
        </p>
      </div>
    </>
  );
}

/** Lee las frases una tras otra y dice por cuál va. La clave es la de su botón de escuchar: mientras suena, ese botón también detiene. */
function useReader(items: { i: number; en: string }[], slow: boolean) {
  const [now, setNow] = useState<number>();
  const accent = preferred.use();
  const run = useRef(0), at = useRef(0);

  const quit = () => { run.current++; setNow(undefined); };
  const read = async (from = 0) => {
    const mine = ++run.current, list = items.slice(from);
    setNow(list[0]?.i);
    await voice.read(list.map(({ en }) => ({ key: `${accent}${slow ? "-lento" : ""}:${en}`, text: en })), {
      accent, slow,
      onPart(n) {
        at.current = from + n;
        setNow(list[n].i);
        document.getElementById(`frase-${list[n].i}`)?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      },
    });
    if (mine === run.current) quit();
  };
  // Cambiar la velocidad mientras lee: sigue desde la misma frase
  const pace = useRef(slow);
  useEffect(() => {
    if (pace.current === slow) return;
    pace.current = slow;
    if (now !== undefined) void read(at.current);
  });
  useEffect(() => () => { run.current++; voice.stop(); }, []);
  return { now, read: () => void read(), quit, stop: () => { quit(); voice.stop(); } };
}
