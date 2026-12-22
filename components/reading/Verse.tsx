"use client";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { accent as preferred } from "@/lib/device";
import type { Mark } from "@/lib/tmp-live";
import { go, hrefOf } from "@/lib/nav";
import { practice } from "@/lib/practice";
import type { Line } from "@/lib/reading";
import type { SaidWord } from "@/lib/types";
import { useWord } from "@/lib/use-word";
import { voice } from "@/lib/voice";
import { Icon } from "../icons";
import { Said } from "../Said";

type Props = {
  i: number; line: Line; words?: SaidWord[]; sound: boolean; es: boolean;
  /** Es el renglón que toca */ now: boolean; /** Ya pasó */ past?: boolean;
  /** Cómo va cada palabra al decirla */ marks?: Mark[];
  /** Palabras que se están explicando, del primer al último índice */ lit?: [number, number];
  /** Todavía no se puede leer: primero se escucha */ veiled?: boolean;
  /** Lo que va en el borde derecho */ side?: ReactNode; children?: ReactNode;
};

/** Un renglón: cada palabra con su sonido debajo, lo que quiere decir y lo que se sepa de la palabra que se toque. */
export function Verse({ i, line, words, sound, es, now, past, marks, lit, veiled, side, children }: Props) {
  const [open, setOpen] = useState<number>();
  const accent = preferred.use();
  const press = (w: SaidWord, n: number) => {
    if (open === n) return setOpen(undefined);
    setOpen(n);
    const said = w.word || w.text;
    void voice.speak({ key: `${accent}:${said}`, text: said, accent });
  };
  // Con el tabulador se entra al renglón; con las flechas se va de palabra en palabra
  const keys = (e: KeyboardEvent<HTMLElement>, w: SaidWord, n: number) => {
    const step = e.key === "ArrowRight" ? "nextElementSibling" : e.key === "ArrowLeft" ? "previousElementSibling" : undefined;
    if (step) {
      let to = e.currentTarget[step] as HTMLElement | null;
      while (to && !to.hasAttribute("tabindex")) to = to[step] as HTMLElement | null;
      to?.focus();
    } else if (e.key === "Enter" || e.key === " ") press(w, n);
    else return;
    e.preventDefault();
  };
  const all = words ?? line.en.split(/\s+/).map((t): SaidWord => ({ text: t, word: "", ipa: "", say: "" })), enter = open ?? all.findIndex((w) => w.say);
  const about = open === undefined ? undefined : words?.[open];
  return (
    <li className="verse" id={`frase-${i}`} data-now={now || undefined} data-past={past || undefined} data-veiled={veiled || undefined}>
      <p className="big words" lang="en" aria-hidden={veiled || undefined}>
        {all.map((w, n) => {
          const tap = w.say && !veiled ? {
            role: "button", tabIndex: n === enter ? 0 : -1, "aria-label": w.text, "aria-expanded": open === n,
            onClick: () => { if (getSelection()?.isCollapsed) press(w, n); }, onKeyDown: (e: KeyboardEvent<HTMLElement>) => keys(e, w, n),
          } : {};
          return [
            n > 0 && " ",
            <span key={n} className="word" data-open={open === n || undefined} data-mark={marks?.[n]} data-lit={(lit && n >= lit[0] && n <= lit[1]) || undefined} {...tap}>
              <span className="spell">{w.text}</span>
              {sound && <span className="sound" translate="no">{w.say && <Said say={w.say} ipa={w.ipa} />}</span>}
            </span>,
          ];
        })}
      </p>
      {side && <div className="side">{side}</div>}
      {es && <p className="es" aria-hidden={veiled || undefined}>{line.es}</p>}
      {veiled && <p className="sr">Escucha este renglón: aparecerá enseguida.</p>}
      {about && <About key={open} w={about} />}
      {children}
    </li>
  );
}

/** De la palabra tocada: qué significa en español, qué significa en inglés y qué hacer con ella. */
function About({ w }: { w: SaidWord }) {
  const { data, error } = useWord(w.word || undefined), d = data?.found ? data.data : undefined;
  // «Ran» no se define a sí misma: vale lo de «run»
  const base = useWord(d?.lemma && !d.translations.length ? d.lemma.word : undefined).data, from = base?.found ? base.data : d;
  const means = from?.entries.flatMap((e) => e.senses.flatMap((s) => (s.children.length ? s.children : [s]))).find((s) => !s.old && !s.formOf)?.def;
  const es = from?.translations.slice(0, 3).join(", ") ?? "";
  return (
    <div className="word-line">
      <p className="cols">
        <span className="spoken"><span lang="en">{w.word || w.text}</span><Said say={w.say} ipa={w.ipa} className="how" /></span>
        <span>
          {es ? <span className="es">{es}</span> : <span className="ui">{!w.word || error ? "No la encontré" : !data ? "Buscando…" : ""}</span>}
          {means && <span lang="en" className="means-en">{means}</span>}
          {d?.lemma && <span className="ui lemma">{d.lemma.relation} de <span lang="en">{d.lemma.word}</span></span>}
        </span>
      </p>
      <div className="acts">
        <button type="button" className="act" onClick={() => { voice.stop(); practice.open({ items: [w.word || w.text], es: [es] }); }}><Icon name="mic" />Practicar</button>
        {w.word && <button type="button" className="act" onClick={() => { voice.stop(); go(hrefOf(w.word)); }}><Icon name="go" />Ver ficha</button>}
      </div>
    </div>
  );
}
