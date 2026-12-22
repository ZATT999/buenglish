"use client";
import { ear, type Recording } from "@/lib/ear";
import type { SpeechScore } from "@/lib/ear-score";
import { practice } from "@/lib/practice";
import { soundsOf } from "@/lib/pronunciation";
import { syllablesOf } from "@/lib/sounds";
import type { SaidSentence, SoundScore, WordScore } from "@/lib/types";
import { Fold } from "../Fold";
import { Icon } from "../icons";
import { Said } from "../Said";
import { Say } from "../Voice";
import { Play } from "./PracticeHost";

/** Lo que se oyó puede ser un sonido del español, que `respell` leería como otro. */
const SPANISH: Record<string, string> = { a: "a", e: "e", i: "i", o: "o", u: "u", r: "rr", x: "j", "ɔː": "o" };
const heardAs = (s: SoundScore) => (s.heard === undefined ? s.es : (SPANISH[s.heard] ?? (soundsOf(s.heard).map((x) => x.es).join("") || s.es)));

/** Cómo sonó, con las sílabas de la palabra y la marca en el sonido que falló: «es·to·ri». */
function Sounded({ word, ipa }: { word: WordScore; ipa: string }) {
  const syllables = syllablesOf(ipa), whole = syllables.flatMap((s) => s.pieces).length === word.sounds.length;
  let n = 0;
  const groups = whole ? syllables.map((s) => s.pieces.map(() => word.sounds[n++])) : [word.sounds];
  return (
    <span className="ui" translate="no">
      {groups.map((g, i) => (
        <span key={i}>
          {i > 0 && "·"}
          {g.map((s, k) => {
            if (s.verdict === "bien") return s.es;
            if (s.heard === "") return <s key={k}><span className="sr">sin </span>{s.es}</s>;
            // La vocal añadida forma otra sílaba: «es·to·ri», «ask·id»
            return <span key={k}>{s.heard === "ɪd" && "·"}<span data-mark={s.verdict}>{heardAs(s)}</span>{s.heard === "ɛs" && "·"}</span>;
          })}
        </span>
      ))}
    </span>
  );
}

const hintOf = (s: SoundScore) => s.hint ?? (s.verdict === "bien" ? "Bien." : `No se distinguió bien. ${soundsOf(s.ipa)[0]?.hint ?? ""}`);
/** Hay sonidos distintos que en español se escriben igual: «Sonó jiz, debía sonar jiz» no diría nada. */
const reads = (w: WordScore) => w.sounds.some((s) => s.verdict !== "bien" && (s.heard === "" || heardAs(s) !== s.es));

/** Lo que falló, todo seguido y sin tocar nada: cómo sonó, cómo debía sonar y qué hacer. */
export function Misses({ score, said, rec, one }: { score: SpeechScore; said: SaidSentence; rec: Recording; one: boolean }) {
  const misses = score.words.filter((w) => one || w.verdict !== "bien");
  return (
    <ul className="misses">
      {misses.map((w) => {
        const { word, text, ipa, say } = said.words[w.index], name = word || text, worst = w.sounds.find((s) => s.verdict === w.verdict);
        // Se practica con el sonido que se acaba de corregir: «the» fue «dha» en la frase, aunque sola sea «dhii»
        const alone = () => practice.open({ items: [name] }, { text: name, words: [{ text: name, word, ipa, say }] });
        return (
          <li key={w.index}>
            {!one && (
              <div className="head">
                <h3 className="big" lang="en">{name}</h3>
                <button type="button" className="act" aria-label={`Practicar solo «${name}»`} onClick={alone}><Icon name="mic" />Solo esta</button>
              </div>
            )}
            {w.verdict !== "bien" && (
              <>
                {w.verdict !== "omitida" && (
                  <div className="row"><span className="ui">Sonó</span>{reads(w) ? <Sounded word={w} ipa={ipa} /> : <span className="ui">{w.sounds.some((s) => s.verdict !== "bien") ? "casi igual" : "otra cosa"}</span>}<Play rec={rec} from={Math.max(0, w.start - 0.05)} to={Math.min(rec.seconds, w.end + 0.05)} name={`Oír cómo dijiste «${name}»`} /></div>
                )}
                <div className="row"><span className="ui">Debía sonar</span><Said say={say} ipa={ipa} /><Say text={name} label={`Oír cómo se dice «${name}»`} onPlay={ear.cancel} /></div>
                <p className="ui tip">{w.tip ?? (worst ? `La «${worst.es}»: ${hintOf(worst)[0].toLowerCase()}${hintOf(worst).slice(1)}` : "No se oyó esta palabra.")}</p>
              </>
            )}
            {w.sounds.length > 0 && (
              <Fold title="Sonido por sonido" className="ui" open={one || undefined}>
                <ul className="each">
                  {w.sounds.map((s, i) => <li key={i}><span data-mark={s.verdict} className="en">{s.es}</span><span className="ipa" lang="en-fonipa">{s.ipa}</span><span>{hintOf(s)}</span></li>)}
                </ul>
              </Fold>
            )}
          </li>
        );
      })}
    </ul>
  );
}
