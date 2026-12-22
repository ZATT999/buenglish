"use client";
import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from "react";

/** Una pantalla que se descarga aparte. Si no llega (sin red, o tras publicar una versión nueva), se dice en su sitio: no se cae la página entera. */
export function late(load: () => Promise<ComponentType>, failed: (retry: () => void) => ReactNode) {
  let ready: ComponentType | undefined;
  return function Late() {
    const [Piece, show] = useState(() => ready);
    const [down, setDown] = useState(false);
    const get = useCallback(() => { load().then((c) => { ready = c; show(() => c); setDown(false); }, () => setDown(true)); }, []);
    useEffect(() => { if (!Piece) get(); }, [Piece, get]);
    useEffect(() => {
      if (!down) return;
      addEventListener("online", get);
      return () => removeEventListener("online", get);
    }, [down, get]);
    return Piece ? <Piece /> : down ? failed(get) : null;
  };
}
