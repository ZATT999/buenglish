import test from "node:test";
import assert from "node:assert/strict";

// React de verdad sobre un documento de mentira: lo que se monta no pinta nada, solo usa el gancho.
const node = (nodeType: number, nodeName: string) => ({ nodeType, nodeName, tagName: nodeName, namespaceURI: "http://www.w3.org/1999/xhtml", childNodes: [], addEventListener() {}, removeEventListener() {}, querySelectorAll: (_css: string): unknown[] => [] });
const doc = { ...node(9, "#document"), activeElement: null, defaultView: globalThis };
Object.assign(globalThis, { window: globalThis, document: doc, HTMLIFrameElement: class {}, scrollY: 0, innerHeight: 900, addEventListener() {}, removeEventListener() {} });
const { createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { accessCode } = await import("../lib/device.ts");
const { useAiSpanish } = await import("../lib/use-ai.ts");

type Ai = ReturnType<typeof useAiSpanish>;
const WAYS = { means_es: "Algo", ways: [{ en: "good", when_es: "De calidad" }], phrases: [] };
let asked: string[] = [];
/** Lo que contesta el servidor a cada petición; la última se repite. Aquí la página siempre pide un código. */
function net(...answers: Response[]) {
  asked = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (url === "/api/ai") return Response.json({ enabled: true, needsCode: true });
    if (init?.signal?.aborted) throw init.signal.reason;
    asked.push(url);
    await wait(20);
    return answers[Math.min(asked.length, answers.length) - 1].clone();
  }) as typeof fetch;
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Monta la ficha de `word`. `phases`: por dónde pasó. */
async function open(word: string) {
  const at = { now: undefined as unknown as Ai, phases: [] as string[] };
  const Page = () => { at.now = useAiSpanish(word); if (at.phases.at(-1) !== at.now.phase) at.phases.push(at.now.phase); return null; };
  const root = createRoot({ ...node(1, "DIV"), ownerDocument: doc } as unknown as Element);
  root.render(createElement(Page));
  await wait(60);
  return Object.assign(at, { close: () => root.unmount() });
}

test("cancelar vale también antes de que salga la petición", async () => {
  net(Response.json(WAYS));
  accessCode.set("abc");
  const page = await open("uno");
  assert.equal(page.now.phase, "writing");
  page.now.stop();
  await wait(1000);
  assert.deepEqual([page.now.phase, asked.length], ["cut", 0]);
  await page.now.ask(); // y se puede pedir después
  await wait(20);
  assert.deepEqual([page.now.phase, asked.length], ["done", 1]);
  page.close();
});

test("con el código recién puesto se pide una vez, y lo que llegó no se borra", async () => {
  net(Response.json(WAYS));
  accessCode.set("");
  const page = await open("dos");
  assert.deepEqual([page.now.phase, page.now.needsCode, asked.length], ["idle", true, 0]);
  await page.now.ask("abc");
  await wait(1000);
  assert.deepEqual([accessCode.get(), page.now.phase, asked.length], ["abc", "done", 1]);
  assert.deepEqual(page.phases, ["idle", "writing", "done"]);
  page.close();
});

test("sin cupo se repite sola, sin pasar por la fase que borra lo que se está leyendo", async () => {
  net(Response.json({ error: "Sin cupo" }, { status: 429, headers: { "Retry-After": "1" } }), Response.json(WAYS));
  accessCode.set("abc");
  const page = await open("tres");
  await wait(2600);
  assert.deepEqual([page.phases, asked.length], [["writing", "cut", "again", "done"], 2]);
  page.close();
});

test("al llegar, lo que la persona está leyendo se queda a la misma altura", async () => {
  net(Response.json(WAYS));
  accessCode.set("abc");
  const moved: number[] = [];
  Object.assign(globalThis, { scrollBy: ({ top }: { top: number }) => moved.push(top) });
  const land = async (word: string, scrolled: number, find: (css: string, row: unknown, title: unknown) => unknown[]) => {
    const page = await open(word), at = (before: number, after: number) => ({ isConnected: true, getClientRects: () => [1], getBoundingClientRect: () => ({ top: page.now.phase === "done" ? after : before }) });
    // Lo que llega encima empuja «Formas» fuera de la pantalla; «Sonidos», que está más arriba, no se mueve
    const row = at(433, 1433), title = at(289, 289);
    doc.querySelectorAll = (css: string) => find(css, row, title);
    Object.assign(globalThis, { scrollY: scrolled });
    await wait(1000);
    assert.equal(page.now.phase, "done");
    page.close();
    return moved.pop();
  };
  assert.equal(await land("cuatro", 0, (css, row) => (css === "main :focus" ? [row] : [])), 1000); // la acaba de abrir, aunque no haya bajado
  assert.equal(await land("cinco", 300, (css, row, title) => (css.includes("[open]") ? [row] : css.includes("summary") ? [title] : [])), 1000); // ya estaba abierta
  assert.equal(await land("seis", 300, (css, _, title) => (css.includes("summary") ? [title] : [])), 0);
});
