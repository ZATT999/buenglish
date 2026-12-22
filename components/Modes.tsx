"use client";
import { correct, go, type Place } from "@/lib/nav";
import { levelOf, menuHref, modeOf, readingHref, type Mode } from "@/lib/reading";
import { follow } from "./bits";
import { Icon, type IconName } from "./icons";

const MODES: [Mode | "buscar", string, IconName][] = [["buscar", "Buscar", "search"], ["leer", "Leer", "book"], ["escuchar", "Escuchar", "ear"]];

/** Lo que se puede hacer aquí, siempre debajo de la caja: buscar en el diccionario, o practicar con un texto de tres maneras. La caja cambia con el modo. */
export function Modes({ place }: { place: Place }) {
  const { at, w } = place, now = at === "read" ? modeOf(place.mode) : "buscar";
  return (
    <nav className="modes" aria-label="Qué quieres hacer">
      {MODES.map(([id, name, icon]) => {
        // Con un texto abierto se cambia de modo sin perderlo
        const href = id === "buscar" ? "/" : at === "read" && w ? readingHref({ topic: w, level: levelOf(place.level), n: place.n ?? 0 }, id) : menuHref(id);
        return <a key={id} href={href} aria-current={now === id ? "page" : undefined} onClick={follow(() => (at === "read" && id !== "buscar" ? correct(href) : go(href)))}><Icon name={icon} />{name}</a>;
      })}
    </nav>
  );
}
