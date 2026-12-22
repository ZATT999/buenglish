import { admit, AiError, failure, hear } from "@/lib/groq";

export const maxDuration = 60;

const SECONDS = 30, BYTES = 4_000_000; // Vercel no deja pasar cuerpos de más de 4,5 MB
const tooBig = () => new AiError(`La grabación pesa demasiado. Graba ${SECONDS} segundos como mucho.`, 413);

/** Dónde está el sonido de un WAV y cuánto dura; `undefined` si no es un WAV sin comprimir. */
function readWav(buf: ArrayBuffer) {
  const v = new DataView(buf);
  const tag = (i: number) => String.fromCharCode(...new Uint8Array(buf, i, 4));
  if (buf.byteLength < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") return;
  let perSecond = 0, bits = 0;
  for (let i = 12; i + 8 <= buf.byteLength; ) {
    const size = v.getUint32(i + 4, true);
    if (tag(i) === "fmt " && i + 24 <= buf.byteLength) {
      if (![1, 3, 0xfffe].includes(v.getUint16(i + 8, true))) return;
      bits = v.getUint16(i + 22, true);
      perSecond = (v.getUint32(i + 12, true) * v.getUint16(i + 10, true) * bits) / 8;
    } else if (tag(i) === "data") {
      const bytes = Math.min(size, buf.byteLength - i - 8);
      return perSecond ? { at: i + 8, bytes, bits, seconds: bytes / perSecond } : undefined;
    }
    i += 8 + size + (size % 2);
  }
}

/** ¿No habló nadie? Mira el tramo más fuerte, no el promedio: una sola palabra corta cuenta. */
function silent(buf: ArrayBuffer, { at, bytes, bits }: { at: number; bytes: number; bits: number }) {
  if (bits !== 16) return false;
  const v = new DataView(buf, at), n = bytes >> 1, step = 320;
  for (let i = 0; i + step <= n; i += step) {
    let sum = 0;
    for (let k = i; k < i + step; k++) sum += (v.getInt16(k * 2, true) / 32768) ** 2;
    if (Math.sqrt(sum / step) > 0.003) return false;
  }
  return true;
}

/** Lo que entendería alguien que no sabe qué frase se quería decir. Si no se oye ninguna voz, `text` llega vacío. Se espera inglés; con `lang=auto`, inglés o español. */
export async function POST(req: Request) {
  try {
    if (Number(req.headers.get("content-length")) > BYTES) throw tooBig();
    const form = await req.formData().catch(() => null);
    admit(form?.get("code"));
    const audio = form?.get("audio");
    if (!(audio instanceof Blob)) throw new AiError("No llegó ninguna grabación. Graba de nuevo.", 400);
    if (audio.size > BYTES) throw tooBig();
    const buf = await audio.arrayBuffer();
    const wav = readWav(buf);
    if (!wav) throw new AiError("La grabación debe ser un archivo WAV.", 415);
    if (wav.seconds > SECONDS + 0.5) throw new AiError(`La grabación dura ${Math.round(wav.seconds)} segundos y el máximo es ${SECONDS}. Graba una frase cada vez.`, 413);
    if (wav.seconds < 0.3) throw new AiError("La grabación quedó muy corta. Graba la frase completa.", 400);
    const heard = silent(buf, wav) ? { text: "", words: [] } : await hear(new Blob([buf], { type: "audio/wav" }), req.signal, form?.get("lang") === "auto");
    return Response.json(heard, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return failure(e);
  }
}
