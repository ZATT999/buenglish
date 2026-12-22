"use client";
import { accent as preferred } from "@/lib/device";
import { practice } from "@/lib/practice";
import { respell } from "@/lib/pronunciation";
import type { WordData, WordResponse } from "@/lib/types";
import { useGet } from "@/lib/use-get";
import { WordLink } from "./bits";
import { Icon } from "./icons";
import { Said } from "./Said";
import { Say } from "./Voice";

const longest = (w: string) => Math.max(4, ...w.split(/[ -]/).map((s) => s.length));

/** Si es una forma de otra palabra, cuál. */
export function lemmaOf(d: WordData): { word: string; relation: string } | undefined {
  const base = d.entries[0]?.senses[0]?.formOf;
  return d.lemma ?? (base && base !== d.word ? { word: base, relation: "forma" } : undefined);
}
/** Lo mínimo para entenderla: las primeras traducciones. */
export const glossOf = (d: WordData): string[] => d.translations.slice(0, d.twin ? -d.twin.translations.length : 4);

/** La otra palabra que se escribe igual: su sonido, su grabación si la hay (ninguna voz sabría cuál de las dos leer) y lo que significa. */
function Twin({ word, twin, accent }: { word: string; twin: NonNullable<WordData["twin"]>; accent: "us" | "uk" }) {
  const url = (twin.audio.find((c) => c.accent === accent) ?? twin.audio[0])?.url;
  return (
    <>
      <p className="big sounds-like twin"><Said say={respell(twin[accent])} /> <span className="ipa" lang="en-fonipa">{twin[accent]}</span>{url && <> <Say id="2" text={word} url={url} label={`Escuchar «${word}» cuando significa «${twin.translations[0]}»`} /></>}</p>
      <p className="big es">{twin.translations.join(", ")}</p>
    </>
  );
}

/** La palabra, cómo suena, qué significa y los botones para oírla. Sin `data` pinta lo mismo en blanco, para que nada salte. */
export function Head({ word, data }: { word: string; data?: WordData }) {
  const accent = preferred.use();
  const lemma = data && lemmaOf(data);
  // «ran» casi nunca trae traducción propia: se muestra la de «run»
  const base = useGet<WordResponse>(lemma && !data.translations.length ? `/api/word?w=${encodeURIComponent(lemma.word)}` : undefined).data;
  const own = data ? glossOf(data) : [];
  const gloss = !own.length && base?.found ? glossOf(base.data) : own;
  const ipa = data && (data[accent] ?? data.us ?? data.uk);
  const clip = (a: "us" | "uk") => data?.audio.find((c) => c.accent === a)?.url;
  const listen = (a: "us" | "uk", name: string) => (
    <Say className="act" text={word} accent={a} url={clip(a)} pressed={accent === a} label={`Escuchar «${word}», ${name}`} onPlay={() => preferred.set(a)}>{name}</Say>
  );

  return (
    <header className="head" aria-busy={!data}>
      <h1 lang="en" style={{ "--n": longest(word) } as React.CSSProperties}>{word}</h1>
      <p className="big sounds-like">
        {ipa ? <><Said say={respell(ipa)} /> <span className="ipa" lang="en-fonipa">{ipa}</span></> : data ? <span className="ui">Escúchala: su pronunciación escrita no está en el diccionario</span> : <span className="ui wait">Buscando…</span>}
      </p>
      {lemma && <p className="big ui">{lemma.relation[0].toUpperCase() + lemma.relation.slice(1)} de <WordLink w={lemma.word} /></p>}
      {(gloss.length > 0 || !data) && <p className="big es">{gloss.join(", ") || "\u00a0"}</p>}
      {data?.twin && <Twin word={word} twin={data.twin} accent={accent} />}
      {data?.spanishToo && <p className="ui too">También es español: <span className="es">{data.spanishToo.word}</span> es <WordLink className="en" w={data.spanishToo.meanings[0].text.split(/[,;]/)[0]} /></p>}
      <div className="acts">
        {listen("us", "EE. UU.")}
        {listen("uk", "Reino Unido")}
        <Say className="act" slow text={word} accent={accent} url={clip(accent)} label={`Escuchar «${word}» más lento`}>Más lento</Say>
        <button type="button" className="act" onClick={() => practice.open({ items: [word], es: [gloss.slice(0, 3).join(", ")] })}><Icon name="mic" />Practicar</button>
      </div>
    </header>
  );
}
