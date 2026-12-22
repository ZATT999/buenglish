// Groq por HTTP, sin SDK. El plan gratis da a cada modelo su propia cuota: cuando uno la agota o falla, contesta el siguiente.
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

type Model = { id: string; thinks?: boolean };
const QWEN: Model = { id: "qwen/qwen3.8-27b" }, OSS: Model = { id: "openai/gpt-oss-120b", thinks: true }, SMALL: Model = { id: "openai/gpt-oss-20b", thinks: true };
// De mejor a peor, según sus respuestas reales. Qwen traduce mejor, pero gratis solo tiene 1.000 tokens de salida por minuto y Groq
// rechaza al instante lo que calcula que pasará de ahí: a menudo contesta gpt-oss.
const TEXT = [QWEN, OSS, SMALL];
// En las fichas gpt-oss reconoce más usos: «still» también es «quieto». El pequeño no entra: inventaba significados («deal», repartir
// madera), y es mejor esperar unos segundos que enseñar algo falso.
const WORDS = [OSS, QWEN];
const AUDIO: Model[] = [{ id: "whisper-large-v3" }, { id: "whisper-large-v3-turbo" }];
/** Tokens que se reservan para razonar. */
const THINK = 700, THINK_MORE = 1900;

/** Tokens por minuto y modelo. Ninguna petición puede sumar más entre lo que envía y el máximo que pide de respuesta. */
const TPM = 8000;
const EACH = 25_000, TOTAL = 50_000, LEAST = 4_000;

/** Un fallo que se le puede enseñar a la persona tal cual. `retry`: segundos que hay que esperar. */
export class AiError extends Error {
  status: number;
  retry?: number;
  constructor(message: string, status: number, retry?: number) {
    super(message);
    this.status = status;
    this.retry = retry;
  }
}

const apiKey = () => process.env.GROQ_API_KEY?.trim();
export const status = () => ({ enabled: Boolean(apiKey()), needsCode: Boolean(process.env.ACCESS_CODE) });
const digest = (s: string) => createHash("sha256").update(s).digest();

/** Lanza si la IA no está configurada o el código no es el de `ACCESS_CODE`. */
export function admit(code: unknown) {
  if (!apiKey()) throw new AiError("La IA no está activada. Crea una clave gratis en console.groq.com/keys y ponla en GROQ_API_KEY.", 503);
  const want = process.env.ACCESS_CODE;
  if (!want) return;
  if (!code) throw new AiError("Escribe el código de acceso para usar la IA.", 401);
  if (!timingSafeEqual(digest(String(code)), digest(want))) throw new AiError("Ese código no es correcto.", 401);
}

/** La respuesta para cualquier fallo. Lo inesperado no se muestra ni se registra entero: el mensaje de `fetch` puede traer la clave. */
export function failure(e: unknown): Response {
  if (!(e instanceof AiError)) console.error("ia", e instanceof Error ? e.name : typeof e);
  const x = e instanceof AiError ? e : new AiError("No se pudo completar la consulta. Intenta de nuevo.", 500);
  return Response.json({ error: x.message }, { status: x.status, headers: { "Cache-Control": "no-store", ...(x.retry && { "Retry-After": String(x.retry) }) } });
}

const wait = (s: number) => (s < 100 ? `${s} segundo${s === 1 ? "" : "s"}` : s < 5400 ? `${Math.ceil(s / 60)} minutos` : `${Math.round(s / 3600)} horas`);

/** Hasta cuándo no tiene cuota cada modelo. Vive en la memoria del servidor: si se pierde, el propio Groq lo recuerda con otro 429. */
export const resting = new Map<string, { until: number; day: boolean }>();
function noQuota(models: Model[]): AiError | undefined {
  const now = Date.now();
  const soonest = models.flatMap((m) => resting.get(m.id) ?? []).filter((r) => r.until > now).sort((a, b) => a.until - b.until)[0];
  if (!soonest) return undefined;
  const s = Math.ceil((soonest.until - now) / 1000);
  return new AiError(soonest.day ? `Se acabó la cuota gratis de hoy. Intenta de nuevo en ${wait(s)}.` : `Se usó toda la cuota gratis de este momento. Intenta de nuevo en ${wait(s)}.`, 429, s);
}

/** Prueba los modelos en orden hasta que `read` acepte una respuesta. Un `AiError` lanzado por `read` es definitivo. */
async function first<T>(models: Model[], path: string, body: (m: Model) => BodyInit, read: (json: any, m: Model) => T | undefined, signal?: AbortSignal): Promise<T> {
  const end = Date.now() + TOTAL;
  let miss = new AiError("La IA no respondió bien. Intenta de nuevo.", 502);
  for (const m of models) {
    const left = end - Date.now();
    if (left < LEAST) break;
    if ((resting.get(m.id)?.until ?? 0) > Date.now()) continue;
    const limit = AbortSignal.timeout(Math.min(EACH, left));
    const content = body(m);
    try {
      const r = await fetch(`https://api.groq.com/openai/v1/${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey()}`, ...(typeof content === "string" && { "Content-Type": "application/json" }) },
        body: content,
        signal: signal ? AbortSignal.any([signal, limit]) : limit,
      });
      const json = await r.json().catch((e: unknown) => { if (limit.aborted || signal?.aborted) throw e; });
      if (r.ok) {
        const got = json && read(json, m);
        if (got !== undefined && got !== null) return got;
        console.error("groq", m.id, "respuesta no válida");
        miss = new AiError("La IA dio una respuesta incompleta. Intenta de nuevo.", 502);
        continue;
      }
      const code = String(json?.error?.code ?? json?.error?.type ?? "").replace(/[^\w.-]/g, "").slice(0, 60);
      console.error("groq", m.id, r.status, code);
      if (r.status === 401) throw new AiError("Groq no aceptó la clave. Crea otra en console.groq.com/keys y cámbiala en GROQ_API_KEY.", 503);
      const large = r.status === 413 || /too large/i.test(String(json?.error?.message)); // no cabe ni con la cuota entera: esperar no sirve
      // De una palabra no tiene sentido decirlo: vale lo que falló antes
      if (large) miss = models === WORDS ? miss : new AiError("Es demasiado largo para la cuota gratis. Pégalo por partes.", 413);
      else if (r.status === 429) {
        const s = Math.max(1, Math.ceil(Number(r.headers.get("retry-after")) || 60));
        resting.set(m.id, { until: Date.now() + s * 1000, day: /per day|\([A-Z]+D\)/.test(String(json?.error?.message)) });
      } else if (r.status === 404 || code.startsWith("model_")) miss = new AiError("Groq retiró los modelos que usa esta página. Hay que actualizar la lista en lib/groq.ts.", 503);
      else if (r.status === 403) miss = new AiError("Groq no permite usar la IA con esta clave o desde esta red. Revisa los permisos en console.groq.com.", 503);
      else if (r.status >= 500) miss = new AiError("Groq está fallando en este momento. Intenta de nuevo en un rato.", 502);
    } catch (e) {
      if (e instanceof AiError) throw e;
      if (signal?.aborted) throw new AiError("Consulta cancelada.", 499);
      console.error("groq", m.id, limit.aborted ? "tiempo agotado" : "sin conexión");
      miss = limit.aborted ? new AiError("La IA tardó demasiado en responder. Intenta de nuevo.", 504) : new AiError("No hay conexión con Groq. Revisa tu internet e intenta de nuevo.", 502);
    }
  }
  // Si a alguno solo le falta cuota, lo útil es decir cuándo vuelve
  throw noQuota(models) ?? miss;
}

/** Tokens de un texto, por lo alto: en español e inglés salen a unas 4 letras, y se cuentan 3. */
export const tokens = (s: string) => Math.ceil(Buffer.byteLength(s) / 3);

type Ask<T> = {
  name: string;
  schema: z.ZodType;
  system: string;
  user: string;
  /** Tokens que puede ocupar la respuesta, sin contar lo que el modelo gaste en razonar. */
  room: number;
  /** Es la ficha de una palabra, no un texto */
  entry?: boolean;
  /** Que razone más. Las frases y el español lo necesitan: deprisa, gpt-oss daba «me siento bueno» y «it makes me feel sorry» */
  careful?: boolean;
  /** Que invente en vez de explicar: menos previsible y con sitio para pensar el final. Lo escribe mejor gpt-oss que Qwen */
  creative?: boolean;
  read: (reply: unknown) => T | undefined;
  signal?: AbortSignal;
};
/** Pide a la IA un JSON que cumpla `schema` y que `read` dé por bueno. */
export function ask<T>({ name, schema, system, user, room, entry, careful, creative, read, signal }: Ask<T>): Promise<T> {
  const { $schema, ...shape } = z.toJSONSchema(schema);
  const format = { type: "json_schema", json_schema: { name, strict: true, schema: shape } };
  const free = TPM - tokens(system + user + JSON.stringify(format));
  return first(
    entry || creative ? WORDS : TEXT,
    "chat/completions",
    ({ id, thinks }) => JSON.stringify({
      model: id, ...(thinks ? { reasoning_effort: careful ? "medium" : "low", include_reasoning: false } : { reasoning_effort: "none" }),
      temperature: creative ? 0.7 : 0.3, max_completion_tokens: Math.min(room + (thinks ? (careful || creative ? THINK_MORE : THINK) : 0), free),
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      response_format: format,
    }),
    (json) => {
      const { finish_reason, message } = json.choices?.[0] ?? {};
      if (finish_reason === "length") return undefined; // se quedó sin espacio: el JSON está cortado
      try { return read(JSON.parse(message.content)); } catch (e) { if (e instanceof AiError) throw e; }
    },
    signal,
  );
}

export type Heard = { text: string; words: { word: string; start: number; end: number }[] };
type Whisper = { text?: string; language?: string; words?: Heard["words"]; segments?: { text: string; start: number; end: number; no_speech_prob?: number; avg_logprob?: number; compression_ratio?: number }[] };
/** Lo que Whisper se inventa cuando nadie habla: lo aprendió de los subtítulos de YouTube. */
const GHOST = /^(?:thank you(?: (?:so|very) much)?(?: for (?:watching|listening))?|thanks(?: for (?:watching|listening))?|(?:please )?(?:like and )?subscribe.*|(?:sub(?:title|bed|bing)|caption|transcri|translat).*|see you (?:next time|in the next.*)|bye(?: bye)?|you|okay|so|uh|um|the end|music|applause|silence|gracias(?: por ver.*)?|subtítulos.*|suscríbete.*|música|aplausos)$/;

/** Quita los trozos que no son voz. */
function voiceOnly({ text = "", words = [], segments = [] }: Whisper): Heard {
  const bad = segments.filter((s) => {
    const none = s.no_speech_prob ?? 0, sure = s.avg_logprob ?? 0, said = s.text.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").trim();
    // Medido: con puro ruido devolvió «.» y 0,15; un «Thank you.» dicho de verdad, 0,02
    return !said || none > 0.9 || (none > 0.6 && sure < -0.5) || (GHOST.test(said) && (none > 0.1 || sure < -0.8)) || (s.compression_ratio ?? 0) > 2.4;
  });
  const good = segments.filter((s) => !bad.includes(s));
  return {
    text: (bad.length ? good.map((s) => s.text.trim()).join(" ") : text).trim(),
    words: words.filter((w) => !bad.length || good.some((s) => w.start >= s.start - 0.05 && w.start < s.end)).map(({ word, start, end }) => ({ word: word.trim(), start, end })),
  };
}

/** Lo que se entiende de una grabación. No se le sugiere el texto esperado: oiría lo que espera. `either`: se habló en español o en inglés; si no, en inglés. */
export async function hear(wav: Blob, signal?: AbortSignal, either = false): Promise<Heard> {
  const listen = (language?: string) => first(
    AUDIO,
    "audio/transcriptions",
    ({ id }) => {
      const form = new FormData();
      form.append("file", wav, "voz.wav");
      for (const [k, v] of [["model", id], ...(language ? [["language", language]] : []), ["temperature", "0"], ["response_format", "verbose_json"], ["timestamp_granularities[]", "word"], ["timestamp_granularities[]", "segment"]]) form.append(k, v);
      return form;
    },
    (json: Whisper) => (typeof json.text === "string" ? { ...voiceOnly(json), language: json.language ?? "" } : undefined),
    signal,
  );
  const { language, ...heard } = await listen(either ? undefined : "en");
  // Si nadie le dice el idioma, una pregunta corta en español puede parecerle portugués o gallego
  if (!either || !heard.text || /^(?:en|es|english|spanish)$/i.test(language)) return heard;
  const { text, words } = await listen("es").catch(() => heard);
  return { text, words };
}
