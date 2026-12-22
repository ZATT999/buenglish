"use client";
import { useEffect, useMemo } from "react";
import { remember } from "@/lib/device";
import { fillBox } from "@/lib/box";
import { useSaid } from "@/lib/text-said";
import type { AiSpanish, SpanishData, SpanishResponse, Way as WayData } from "@/lib/types";
import { useAiSpanish } from "@/lib/use-ai";
import { useGet } from "@/lib/use-get";
import { between, More, WordLink } from "./bits";
import { Section } from "./Details";
import { size } from "./Head";
import { NotFound, Problem } from "./Missing";
import { Sources } from "./Sources";
import { AiStatus, Coming, Pair } from "./Uses";
import { Way } from "./Way";

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Lo que se buscó en español: qué significa aquí y cada manera de decirlo en inglés, según el caso. */
export function SpanishPage({ text }: { text: string }) {
  const { data: res, error, offline, useless, retry } = useGet<SpanishResponse>(`/api/es?w=${encodeURIComponent(text)}`);
  if (error) return <Problem word={text} error={error} offline={offline} useless={useless} retry={retry} />;
  if (res && !res.found) return <NotFound word={text} suggestions={res.suggestions} es />;
  return <article className="spanish">{res ? <Entry data={res.data} /> : <Title word={text} ways={[]} searching />}</article>;
}

/** `searching`: todavía puede llegar cómo se dice. Si ya no, no se deja a nadie esperando. */
function Title({ word, ways, data, searching }: { word: string; ways: WayData[]; data?: SpanishData; searching: boolean }) {
  // Lo raro, sin caso ni ejemplo que lo explique, no va en grande: «luna» no es «shirt»
  const best = [...new Set(ways.filter((w, i) => !i || ((w.when_es || w.examples.length) && !/vulgar|técnico/.test(w.register))).map((w) => w.en))].slice(0, 4);
  return (
    <header className="head">
      <h1 lang="es" className="es" style={size(word)}>{word}</h1>
      {data?.lemma && <p className="big ui">{cap(data.lemma.relation)} de <WordLink w={data.lemma.word} es /></p>}
      {(best.length > 0 || searching) && <p className="big">{best.length > 0 ? best.map((w, i) => <span key={w}>{i > 0 && between(word.includes(" "))}<WordLink w={w} /></span>) : <span className="ui wait">Buscando cómo se dice…</span>}</p>}
      {data?.english && (
        <p className="ui too">
          Ojo: <span lang="en" className="en">{data.english.word}</span> {data.english.word === data.word ? "también existe en inglés y allá es" : "se parece, pero en inglés es"} <span className="es">{data.english.translations.slice(0, 3).join(", ")}</span>. <WordLink w={data.english.word} className="link"><span lang="es">Verla en inglés</span></WordLink>
        </p>
      )}
    </header>
  );
}

const bare = (en: string) => en.toLowerCase().replace(/^(to|an?|the) /, "").replace(/[^a-z' ]/g, "");
/** Las escritas a mano primero, que son las de aquí; luego las de la IA y, al final, las del diccionario que ella no mencionó. */
function merge(data: SpanishData, v?: AiSpanish): WayData[] {
  if (!v) return data.ways;
  const all = [...data.ways.filter((w) => w.note_es), ...v.ways, ...data.ways.filter((w) => !w.note_es && w.when_es && (w.examples.length || w.register === "informal"))];
  // A cada una se le suman las frases reales del diccionario: las tradujo una persona
  return all.filter((w, i) => all.findIndex((x) => bare(x.en) === bare(w.en)) === i)
    .map((w) => ({ ...w, examples: [...w.examples, ...(data.ways.find((x) => x !== w && bare(x.en) === bare(w.en))?.examples ?? [])].filter((e, i, xs) => xs.findIndex((y) => y.en === e.en) === i).slice(0, 3) }));
}
const Meanings = ({ of }: { of: SpanishData["meanings"] }) => of.map((e, k) => (
  <div key={k} className="cols plain">
    <h3 className="label">{cap(e.pos)}</h3>
    <ul className="means">{e.senses.map((s, i) => <li key={i} className="es">{s.text.replace(/\.$/, "")}{s.labels.length > 0 && <small> {s.labels.join(", ")}</small>}</li>)}</ul>
  </div>
));

function Entry({ data }: { data: SpanishData }) {
  const ai = useAiSpanish(data.word), v = ai.view, writing = ai.phase === "writing";
  const ways = useMemo(() => merge(data, v), [data, v]), phrases = v?.phrases ?? [], about = v?.means_es;
  // Mientras la IA escribe, la cabecera ya lo dice todo; de la lista, solo lo que no va a cambiar
  const shown = writing ? ways.filter((w) => w.note_es) : ways;
  const { said } = useSaid(ways.map((w) => w.en));
  const top = ways.slice(0, 3).map((w) => w.en).join(", ");
  useEffect(() => remember({ w: data.word, es: "", en: top }), [data.word, top]);
  const defined = data.meanings.length > 0, seen = new Set(ways.flatMap((w) => w.examples.map((e) => e.en)));
  // Mientras la IA escribe no se enseñan: al llegar las suyas, se iría de la vista lo que se estuviera leyendo
  const frequent = writing ? [] : [...phrases.map((p) => ({ es: p.es, en: p.en, note: p.note_es })), ...data.examples.filter((e) => !seen.has(e.en)).slice(0, 5)];
  return (
    <>
      <Title word={data.word} ways={ways} data={data} searching={writing} />

      {(about || writing || defined) && (
        <section className="part" aria-labelledby="t-aqui">
          <h2 id="t-aqui" className="label">En español</h2>
          {about ? <p className="es">{about}</p> : writing ? <Coming lines={2} /> : ai.ready ? <p className="es">{data.meanings[0].senses.slice(0, 2).map((s) => cap(s.text)).join(". ")}</p> : <Meanings of={data.meanings} />}
        </section>
      )}

      <section className="part" aria-labelledby="t-alla">
        <div className="title">
          <h2 id="t-alla" className="label">Cómo se dice en inglés, según el caso</h2>
          <AiStatus ai={ai} ask="Explicar cada caso" />
        </div>
        <ul>
          <More id="maneras" items={shown} max={8}>
            {(w, i) => (
              <li key={w.en + w.when_es}>
                <Way en={w.en} es={data.word} said={said(w.en)} open={i === 0} when={[w.when_es, w.register !== "neutro" && w.register].filter(Boolean).join(", ")}>
                  {w.note_es && <p className="ui">{w.note_es}</p>}
                  <div className="examples">{w.examples.map((e) => <Pair key={e.en} {...e} first="es" />)}</div>
                </Way>
              </li>
            )}
          </More>
        </ul>
        {writing && <Coming lines={shown.length ? 2 : 6} />}
        {!writing && !ways.length && !ai.error && <p className="ui">No tengo cómo decirlo todavía. Prueba con otras palabras. <button type="button" className="link" onClick={() => fillBox(data.word)}>Cambiarlo</button></p>}
      </section>

      {(frequent.length > 0 || (defined && ai.ready)) && (
        <section className="part" aria-label="Más sobre lo que buscaste">
          {frequent.length > 0 && (
            <Section id="frases" title="Frases típicas" side={frequent.slice(0, 3).map((p) => p.es).join(", ")}>
              <ul className="examples"><More id="frases" items={frequent} max={6}>{(p) => <li key={p.es + p.en}><Pair {...p} first="es" /></li>}</More></ul>
            </Section>
          )}
          {defined && ai.ready && (
            <Section id="definiciones" title="Definiciones" side={data.meanings.flatMap((e) => e.senses.map((s) => s.text.replace(/\.$/, ""))).slice(0, 3).join(" · ")}><Meanings of={data.meanings} /></Section>
          )}
        </section>
      )}
      {v && <p className="label written">Parte de las opciones y de los ejemplos los escribió una IA y pueden tener errores.</p>}
      <Sources of={data.sources} />
    </>
  );
}
