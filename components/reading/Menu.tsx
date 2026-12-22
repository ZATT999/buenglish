"use client";
import { useEffect, useState } from "react";
import type { Shelf } from "@/lib/library";
import { go } from "@/lib/nav";
import { kept, level, LEVELS, readingHref, type Asked, type Mode } from "@/lib/reading";
import { useGet } from "@/lib/use-get";
import { follow } from "../bits";
import { cap, SHELF } from "../Box";
import "./menu.css";

const WHAT: Record<Mode, string> = {
  leer: "Un texto corto en inglés sobre lo que quieras: cómo suena cada palabra y qué significa.",
  hablar: "Lees un texto en voz alta y las palabras se encienden según las dices. La que salga mal queda en rojo y la repites.",
  escuchar: "Una guía te lee un texto y te lo va explicando, mitad en español y mitad en inglés. Le puedes preguntar.",
};
/** `count` seguidos, desde uno distinto cada día. */
const today = <T,>(all: T[], count: number) => all.map((_, i) => all[(Math.floor(Date.now() / 864e5) * count + i) % all.length]).slice(0, count);

/** Debajo de la caja cuando se va a practicar: el nivel, los temas y los textos que ya están escritos. */
export function Menu({ mode }: { mode: Mode }) {
  const now = level.use(), past = kept.use(), [all, setAll] = useState(false);
  const { data: listed, error } = useGet<Shelf>(SHELF);
  // Sin conexión quedan los que vienen con la página
  const [own, setOwn] = useState<Shelf>([]), missing = Boolean(error) || listed?.length === 0;
  useEffect(() => { if (missing) void import("@/lib/readings").then(({ READINGS }) => setOwn(READINGS.map(({ topic, level, reading: { title, title_es } }) => ({ theme: topic, topic, level, title, title_es }))), () => {}); }, [missing]);
  const shelf = listed?.length ? listed : own, themes = [...new Set(shelf.map((r) => r.theme))];
  const ready = today(shelf.filter((r) => r.level === now && !past.some((k) => k.reading.title === r.title)), 5);
  const row = (asked: Asked, title: string, title_es: string, side: string) => {
    const href = readingHref(asked, mode);
    return (
      <li key={title}><a className="cols wide" href={href} onClick={follow(() => go(href))}>
        <span><span lang="en">{title}</span><span className="es">{title_es}</span></span><span className="label">{side}</span>
      </a></li>
    );
  };
  return (
    <div className="reading-menu">
      <p className="ui">{WHAT[mode]}</p>
      <div className="acts looks" role="group" aria-label="Nivel">
        {LEVELS.map(([id, name]) => <button key={id} type="button" className="act" aria-pressed={now === id} onClick={() => level.set(id)}>{name}</button>)}
      </div>
      {themes.length > 0 && (
        <ul className="near" aria-label="Temas para empezar">
          {(all ? themes : today(themes, 8)).map((t) => { const href = readingHref({ topic: t, level: now, n: 0 }, mode); return <li key={t}><a href={href} className="es" onClick={follow(() => go(href))}>{cap(t)}</a></li>; })}
          {themes.length > 8 && <li><button type="button" className="act" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Menos temas" : `Ver los ${themes.length} temas`}</button></li>}
        </ul>
      )}
      {past.length > 0 && (
        <section className="part">
          <h2 className="label">Lo último</h2>
          <ul className="readings">{past.slice(0, 5).map((k) => row(k, k.reading.title, k.reading.title_es, k.said ? `${k.said} de ${k.reading.stanzas.flatMap((s) => s.lines).length} dichos` : LEVELS.find(([id]) => id === k.level)![1]))}</ul>
        </section>
      )}
      {ready.length > 0 && (
        <section className="part">
          <h2 className="label">Listos para empezar</h2>
          <ul className="readings">{ready.map((r) => row({ topic: r.topic, level: r.level, n: 0 }, r.title, r.title_es, cap(r.theme)))}</ul>
        </section>
      )}
    </div>
  );
}
