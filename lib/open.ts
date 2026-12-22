"use client";
import { placeOf } from "./language.ts";
import { go, hrefOf, tidy } from "./nav.ts";
import { openText } from "./text-store.ts";

/** Lleva lo escrito a la pantalla que le toca. `english`: ya se sabe que está en inglés. */
export function openAny(raw: string, english = false) {
  const place = placeOf(raw);
  if (place === "text") openText(raw);
  else go(hrefOf(tidy(raw), english ? "en" : place === "spanish" ? "es" : "q"));
}
