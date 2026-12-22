import { admit, AiError, ask, failure } from "@/lib/groq";
import { Asked, LONGEST, readAnswer, TUTOR_RULES, TutorReply, tutorRequest } from "@/lib/tutor-ai";

export const maxDuration = 60;

/** Tres frases cortas y lo que quiso saber, con holgura. A Qwen le caben cuatro respuestas así por minuto. */
const ROOM = 250;

/** Contesta una pregunta sobre el renglón que se está oyendo: `{ answer }`, para decirse en voz alta y con lo inglés entre «». */
export async function POST(req: Request) {
  try {
    const body = ((await req.json().catch(() => null)) ?? {}) as { question?: unknown; code?: unknown };
    admit(body.code);
    const { question } = body;
    if (typeof question !== "string" || !/\p{L}/u.test(question)) throw new AiError("No llegó ninguna pregunta. Dila otra vez o escríbela.", 400);
    if (question.trim().length > LONGEST) throw new AiError("Esa pregunta es muy larga. Hazla en una o dos frases.", 413);
    const asked = Asked.safeParse(body);
    if (!asked.success) throw new AiError("No se supo de qué texto preguntas. Recarga la página y vuelve a intentarlo.", 400);
    const answer = await ask({
      name: "respuesta", schema: TutorReply, system: TUTOR_RULES, user: tutorRequest(asked.data), room: ROOM, signal: req.signal,
      read: (reply) => readAnswer(reply, question),
    });
    return Response.json({ answer }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return failure(e);
  }
}
