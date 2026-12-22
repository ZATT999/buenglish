"use client";
import type { CSSProperties } from "react";
import { accent as preferred } from "@/lib/device";
import { practice } from "@/lib/practice";
import { kindsOf, when } from "@/lib/forms";
import { asGloss, isSaying } from "@/lib/labels";
import { respell } from "@/lib/pronunciation";
import type { WordData } from "@/lib/types";
import { useSaid } from "@/lib/text-said";
import { useWord } from "@/lib/use-word";
import { between, quoted, WordLink } from "./bits";
import { Icon } from "./icons";
import { Said } from "./Said";
import { Say } from "./Voice";
import { Sounds } from "./Way";

/** El tamaño del título: una palabra llena el renglón; una frase larga cabe en dos. */
export const size = (w: string) => ({ "--n": Math.max(4, ...w.split(/[ -]/).map((s) => s.length), w.length > 14 ? Math.ceil(w.length / 2) + 1 : 0) }) as CSSProperties;

/** Si es una forma de otra palabra, cuál. */
export function lemmaOf(d: WordData): { word: string; relation: string } | undefined {
  const base = d.entries[0]?.senses[0]?.formOf;
  return d.lemma ?? (base && base !== d.word ? { word: base, relation: "forma" } : undefined);
}
/** Cómo suena: `ipa`, lo que trae el diccionario; `spoken`, lo que se calcula si no lo trae: «what's going on» no puede quedar sin sonido. De «becuase», el de «because». */
export function useSound(data?: WordData) {
  const accent = preferred.use(), lemma = data && lemmaOf(data), ipa = data && (data[accent] ?? data.us ?? data.uk);
  const aloud = lemma?.relation === "escritura incorrecta" ? lemma.word : (data?.word ?? ""), { said, error, retry } = useSaid(data && !ipa ? [aloud] : []);
  return { ipa, spoken: said(aloud), error, retry };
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

/** Lo buscado, cómo suena, qué significa y los botones para oírlo. Sin `data` pinta lo mismo en blanco, para que nada salte.
    `means`: lo que dijo la IA de una frase que no está en el diccionario; `undefined` mientras la escribe. */
export function Head({ word, data, means }: { word: string; data?: WordData; means?: string[] }) {
  const accent = preferred.use();
  const lemma = data && lemmaOf(data);
  // «ran» casi nunca trae traducción propia: se muestra la de «run»
  const base = useWord(lemma && !data.translations.length ? lemma.word : undefined).data;
  const own = data ? glossOf(data) : [];
  const phrase = data?.phrase === true, saying = data !== undefined && isSaying(data);
  const gloss = own.length ? own : base?.found ? glossOf(base.data) : saying ? (means ?? []).map((t) => asGloss(t, word)) : (means ?? []);
  const { ipa, spoken, error: mute, retry } = useSound(data);
  const clip = (a: "us" | "uk") => data?.audio.find((c) => c.accent === a)?.url;
  const listen = (a: "us" | "uk", name: string) => (
    <Say className="act" text={word} accent={a} url={clip(a)} pressed={accent === a} label={`Escuchar «${word}», ${name}`} onPlay={() => preferred.set(a)}>{name}</Say>
  );

  return (
    <header className="head" aria-busy={!data}>
      <h1 lang="en" style={size(word)}>{word}</h1>
      <p className="big sounds-like">
        {ipa ? <><Said say={respell(ipa)} ipa={/ .*ˈ|ˈ.* /.test(ipa) ? ipa : undefined} /> <span className="ipa" lang="en-fonipa">{ipa}</span></>
          : !data ? <span className="ui wait">Buscando…</span>
          : spoken ? <Sounds words={spoken} ipa />
          : mute ? <span className="ui">{mute} <button type="button" className="link" onClick={retry}>Reintentar</button></span>
          : <span className="ui wait">Preparando cómo suena…</span>}
      </p>
      {lemma && <p className="big ui">{lemma.relation[0].toUpperCase() + lemma.relation.slice(1)} de <WordLink w={lemma.word} /></p>}
      {(gloss.length > 0 || !data || (phrase && !means)) && <p className="big es">{gloss.length ? gloss.map((g, i) => <span key={g}>{i > 0 && between(saying)}<WordLink w={g} es /></span>) : "\u00a0"}</p>}
      {lemma && kindsOf(lemma.relation).map((k) => <p key={k} className="ui too">{quoted(when(k, lemma.word, word))}</p>)}
      {data?.twin && <Twin word={word} twin={data.twin} accent={accent} />}
      {data?.spanishToo && <p className="ui too">También es español: <span className="es">{data.spanishToo.word}</span> es <span lang="en" className="en">{data.spanishToo.meanings[0].text.split(/[,;]/)[0]}</span>. <WordLink w={data.spanishToo.word} es className="link">Verla en español</WordLink></p>}
      <div className="acts">
        {listen("us", "EE. UU.")}
        {listen("uk", "Reino Unido")}
        <Say className="act" slow text={word} accent={accent} url={clip(accent)} label={`Escuchar «${word}» más lento`}>Más lento</Say>
        <button type="button" className="act" onClick={() => practice.open({ items: [word], es: [gloss.slice(0, 3).join(between(saying))] })}><Icon name="mic" />Practicar</button>
      </div>
    </header>
  );
}
