"use client";
import { recents } from "@/lib/device";
import { TEXT } from "@/lib/nav";
import { forgetTexts, openText } from "@/lib/text-store";
import { WordLink } from "./bits";

const TextLink = ({ text }: { text: string }) => <a href={TEXT} onClick={(e) => { e.preventDefault(); openText(text); }}>{text}</a>;
const PHRASE = "Long story short, we made it. Do you want to grab a bite later?";

/** Debajo de la caja: lo último que buscó o, la primera vez, un ejemplo de cada cosa que se puede escribir. */
export function Home() {
  const past = recents.use();
  if (!past.length)
    return (
      <ul className="recent" aria-label="Por ejemplo">
        <li className="cols wide"><span><WordLink w="though" /></span><span className="label">una palabra</span></li>
        <li className="cols wide"><span><WordLink w="give up" /></span><span className="label">una expresión</span></li>
        <li className="cols wide"><span><WordLink w="me da pena" es /></span><span className="label">en español</span></li>
        <li className="cols wide"><TextLink text={PHRASE} /><span className="label">un texto</span></li>
      </ul>
    );
  return (
    <>
      <ul className="recent" aria-label="Lo último que buscaste">
        {past.slice(0, 6).map((r) => r.n
          ? <li key={r.w} className="cols wide"><TextLink text={r.w} /><span className="label">texto · {r.n} {r.n === 1 ? "frase" : "frases"}</span></li>
          : <li key={(r.en === undefined ? "en " : "es ") + r.w} className="cols"><span><WordLink w={r.w} es={r.en !== undefined} /></span>{r.en !== undefined ? <span lang="en">{r.en}</span> : <span className="es">{r.es}</span>}</li>)}
      </ul>
      <button type="button" className="act forget" onClick={() => { recents.set([]); forgetTexts(); }}>Borrar la lista</button>
    </>
  );
}
