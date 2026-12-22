// La voz de los textos de la biblioteca, ya grabada: el celular solo la reproduce, sin bajar el modelo ni generar nada.
// Un archivo por texto y otro con las frases que la guía repite en todos. Los hace scripts/grabar.ts. Dentro: largo del índice, índice y los MP3 pegados.
import { GUIDE, TAPES } from "./recorded-list.ts";
import type { Reading } from "./reading.ts";

/** Resumen corto de un texto (cyrb53): sirve de nombre. */
export function brief(s: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
/** El mismo texto tiene el mismo nombre; si se le cambia algo, deja de tener grabación hasta que se vuelva a grabar. */
export const tapeOf = (r: Reading) => brief([r.title, ...r.stanzas.flatMap((s) => s.lines.flatMap((l) => [l.en, l.es]))].join("\n"));

type Tape = Map<string, Uint8Array>;
export function unpack(file: ArrayBuffer): Tape {
  const size = new DataView(file).getUint32(0, true), index = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))) as Record<string, [from: number, bytes: number]>;
  return new Map(Object.entries(index).map(([id, [from, bytes]]) => [id, new Uint8Array(file, 4 + size + from, bytes)]));
}

const tapes = new Map<string, Promise<Tape | undefined>>();
let ready: Tape[] = [];
let waiting: Promise<unknown> = Promise.resolve();
const load = (name: string) => {
  const had = tapes.get(name);
  if (had) return had;
  const tape = fetch(`/audio/${name}.bin`, { signal: AbortSignal.timeout(30000) }).then(async (r) => (r.ok ? unpack(await r.arrayBuffer()) : undefined)).catch(() => undefined);
  tapes.set(name, tape);
  void tape.then((t) => { if (!t) tapes.delete(name); }); // la próxima vez se reintenta
  return tape;
};

export const recorded = {
  knows: (r: Reading) => Object.hasOwn(TAPES, tapeOf(r)),
  /** Trae la grabación de un texto. Dice si se podrá usar; no lanza. */
  open(r: Reading): Promise<boolean> {
    if (!recorded.knows(r)) return Promise.resolve(false);
    const name = TAPES[tapeOf(r)], got = Promise.all([load(GUIDE), load(name)]).then((all) => {
      if (!all.every((t) => t)) return false;
      ready = all as Tape[];
      for (const old of tapes.keys()) if (old !== GUIDE && old !== name) tapes.delete(old);
      return true;
    });
    waiting = got;
    return got;
  },
  /** Hasta que llegue lo que se está trayendo. */
  wait: () => waiting,
  has: (id: string) => ready.some((t) => t.has(brief(id))),
  /** El MP3 de un trozo. Es una copia: el navegador se queda con lo que decodifica. */
  clip: (id: string): ArrayBuffer | undefined => ready.map((t) => t.get(brief(id))).find(Boolean)?.slice().buffer as ArrayBuffer | undefined,
};
