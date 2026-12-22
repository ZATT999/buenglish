import { Fragment } from "react";

/** Cómo suena, para leerlo en español. Los datos llegan como «MII-ring»; aquí la sílaba fuerte brilla y todo va en
    minúsculas, porque una «I» y una «l» se confunden. Una palabra de una sílaba brilla si lleva fuerza en su AFI. */
export function Said({ say, ipa = "ˈ", className = "" }: { say: string; ipa?: string; className?: string }) {
  const sounds = ipa.split(" ");
  return (
    <span className={`said ${className}`} translate="no">
      {say.split(" ").map((word, w) => {
        const parts = word.split("-");
        const strong = (s: string) => (parts.length > 1 ? s !== s.toLowerCase() : /ˈ/.test(sounds[w] ?? sounds[0]));
        return (
          <Fragment key={w}>
            {w > 0 && " "}
            {parts.map((s, i) => (
              <Fragment key={i}>
                {i > 0 && <i>·</i>}
                {strong(s) ? <b>{s.toLowerCase()}</b> : <i>{s.toLowerCase()}</i>}
              </Fragment>
            ))}
          </Fragment>
        );
      })}
    </span>
  );
}
