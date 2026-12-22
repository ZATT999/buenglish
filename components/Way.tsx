"use client";
import { useState, type ReactNode } from "react";
import { accent as preferred } from "@/lib/device";
import { practice } from "@/lib/practice";
import type { SaidWord } from "@/lib/types";
import { useWord } from "@/lib/use-word";
import { useVoice } from "@/lib/voice";
import { wasOpen, WordLink } from "./bits";
import { Fold } from "./Fold";
import { Icon } from "./icons";
import { Said } from "./Said";
import { Say } from "./Voice";

/** Cómo suena una expresión entera. Vacío mientras se calcula. */
export const Sounds = ({ words, ipa }: { words?: SaidWord[]; ipa?: boolean }) => (
  <>
    {words?.filter((w) => w.say).map((w, i) => <span key={i}>{i > 0 && " "}<Said say={w.say} ipa={w.ipa} /></span>)}
    {ipa && words && <> <span className="ipa" lang="en-fonipa">/{words.map((w) => w.ipa).filter(Boolean).join(" ")}/</span></>}
  </>
);

/** Una manera de decirlo en inglés: cerrada dice cuál, cómo suena y en qué caso; abierta, a qué se refiere, ejemplos y qué hacer con ella. */
export function Way({ en, es, when, said, open, children }: { en: string; es: string; when: ReactNode; said?: SaidWord[]; open?: boolean; children: ReactNode }) {
  const accent = preferred.use(), { engine } = useVoice(), one = !en.includes(" ");
  // De una palabra suelta hay grabación de una persona, y suena aunque el navegador no traiga voces. Se busca al abrir el renglón; si no hay otra voz, el botón la espera
  const [seen, see] = useState(wasOpen(en) ?? open), { data: res, error } = useWord(seen && one ? en : undefined);
  const url = res?.found ? res.data.audio.find((c) => c.accent === accent)?.url : undefined;
  return (
    <Fold id={en} open={open} onToggle={(o) => o && see(true)} className="way" title={<span className="spoken"><span lang="en" className="en">{en}</span><span className="how"><Sounds words={said} /></span></span>} side={when}>
      {children}
      <div className="acts">
        <Say className="act" text={en} accent={accent} url={url} disabled={one && engine === "none" && !res && !error} label={`Escuchar «${en}»`}>Escuchar</Say>
        <button type="button" className="act" onClick={() => practice.open({ items: [en], es: [es] })}><Icon name="mic" />Practicar</button>
        <WordLink w={en} className="act"><Icon name="go" /><span lang="es">Abrir «<span lang="en">{en}</span>»</span></WordLink>
      </div>
    </Fold>
  );
}
