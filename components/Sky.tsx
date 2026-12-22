"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { usePlace } from "@/lib/nav";
import type { Sky as Engine } from "@/lib/sky";

/** Vive en el layout: el cielo es uno solo y sigue ahí al cambiar de pantalla. */
export function Sky() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [sky, setSky] = useState<Engine>();
  const path = usePathname(), at = usePlace();
  const place = `${path}?${at?.w || at?.at}`;

  useEffect(() => {
    let engine: Engine | undefined, gone = false;
    void Promise.all([import("@/lib/sky"), import("@/lib/sky-stars")]).then(([{ startSky, readStars }, { default: stars }]) => {
      if (gone) return;
      engine = startSky(canvas.current!, readStars(stars));
      setSky(engine);
    }).catch(() => {}); // sin cielo, la página sigue igual de útil
    return () => { gone = true; engine?.stop(); };
  }, []);

  const before = useRef(place);
  useEffect(() => {
    if (!sky) return;
    if (before.current !== place) sky.turn();
    before.current = place;
  }, [sky, place]);

  return <canvas ref={canvas} className="sky" data-on={sky ? "" : undefined} aria-hidden="true" />;
}
