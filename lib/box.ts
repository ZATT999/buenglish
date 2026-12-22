"use client";
// La caja de la cabecera es una sola para todo. Desde otra parte se le puede poner un texto para editarlo, o enviar lo que tenga escrito.
import { useEffect, useEffectEvent } from "react";

type Box = { fill: (text: string) => void; /** Falso si no hay nada escrito */ send: () => boolean };
let box: Box | undefined;
/** Pone `text` en la caja y deja el cursor ahí. */
export const fillBox = (text: string) => box?.fill(text);
export const sendBox = () => box?.send() ?? false;
export function useBox({ fill, send }: Box) {
  const onFill = useEffectEvent(fill), onSend = useEffectEvent(send);
  useEffect(() => {
    box = { fill: (t) => onFill(t), send: () => onSend() };
    return () => { box = undefined; };
  }, []);
}
