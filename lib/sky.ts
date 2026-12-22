// El fondo: el cielo de verdad, con cada estrella en su sitio. Sigue al ratón y al desplazamiento; en reposo no gasta nada.
import type packed from "./sky-stars.ts";

type Star = { x: number; y: number; z: number; /** 0 la más tenue, 1 Sirio */ bright: number; tint: string };
export type Sky = { /** Pasa a otra parte del cielo */ turn(): void; stop(): void };
/** Izquierda, arriba, derecha y abajo, en coordenadas de la página */
type Box = [number, number, number, number];

const DIGITS = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((c) => c !== "\\" && c !== "`").join("");
/** De azul a naranja, según su temperatura */
const TINTS = ["#a9c4ff", "#d3e0ff", "#fff9f1", "#ffe0b8", "#ffc68c"];
const RAD = Math.PI / 180;

export function readStars(text: typeof packed): Star[] {
  const at = (i: number) => DIGITS.indexOf(text[i]);
  return Array.from({ length: text.length / 5 }, (_, n) => {
    const o = n * 5;
    const ra = ((at(o) * 90 + at(o + 1)) / 8100) * 360 * RAD;
    const dec = (((at(o + 2) * 90 + at(o + 3)) / 8099) * 180 - 90) * RAD;
    const look = at(o + 4);
    const magnitude = (Math.floor(look / 5) / 17) * 6.8 - 1.5;
    return { x: Math.cos(dec) * Math.cos(ra), y: Math.cos(dec) * Math.sin(ra), z: Math.sin(dec), bright: Math.max(0, (5.3 - magnitude) / 6.8), tint: TINTS[look % 5] };
  });
}

/** Dónde hay letras, iconos y cajas de escribir ahora mismo, renglón por renglón. */
function findText(): Box[] {
  const boxes: Box[] = [];
  const add = (r: DOMRect) => r.width > 1 && r.height > 1 && boxes.push([r.left, r.top + scrollY, r.right, r.bottom + scrollY]);
  const range = document.createRange();
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (n) => (n.nodeValue!.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP));
  while (walk.nextNode()) {
    range.selectNodeContents(walk.currentNode);
    for (const r of range.getClientRects()) add(r);
  }
  for (const e of document.querySelectorAll("body svg, textarea, input, button")) add(e.getBoundingClientRect());
  return boxes;
}

export function startSky(canvas: HTMLCanvasElement, stars: Star[]): Sky {
  const ctx = canvas.getContext("2d")!;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0, height = 0, zoom = 0, faint = 0, frame = 0, last = 0, text: Box[] = [], measured = 0;

  // Hacia dónde mira (ascensión recta y declinación), ratón de −1 a 1 y desplazamiento.
  // Se abre mirando a Orión: a la derecha de la caja en pantallas anchas, encima de ella en el celular.
  const wide = innerWidth > innerHeight;
  const goal = { ra: wide ? 112 : 88, dec: wide ? -4 : -12, x: 0, y: 0, scroll: scrollY };
  const now = { ...goal };
  /** Lo que tarda cada movimiento en recorrer dos tercios del camino, en milisegundos */
  const PACE: typeof goal = { ra: 420, dec: 420, x: 260, y: 260, scroll: 90 };
  type Key = keyof typeof goal;

  function resize() {
    const density = Math.min(devicePixelRatio || 1, 2);
    ({ clientWidth: width, clientHeight: height } = canvas);
    zoom = Math.max(width, height * 1.25) * 0.62;
    faint = density < 1.5 ? 0.66 : 0.5;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    text = findText();
    draw();
  }

  /** Cuánto brilla una estrella según lo cerca que tenga una letra: pegada a una parecería un punto o una tilde. */
  function clear(x: number, y: number, near: Box[]) {
    let least = 44;
    for (const [left, top, right, bottom] of near) {
      const d = Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
      if (d < least) { if (d < 8) return 0; least = d; }
    }
    return (least - 8) / 36;
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const cosRa = Math.cos(now.ra * RAD), sinRa = Math.sin(now.ra * RAD), cosDec = Math.cos(now.dec * RAD), sinDec = Math.sin(now.dec * RAD);
    const top = scrollY;
    const near = text.filter((b) => b[3] > top - 44 && b[1] < top + height + 44).map((b): Box => [b[0], b[1] - top, b[2], b[3] - top]);
    for (const s of stars) {
      const u = s.x * cosRa + s.y * sinRa;
      const ahead = u * cosDec + s.z * sinDec;
      if (ahead < 0.05) continue;
      const scale = (2 * zoom) / (1 + ahead); // proyección estereográfica, la de los planetarios
      const close = 0.35 + s.bright * 1.3; // las brillantes se mueven más: eso da la profundidad
      const x = width / 2 - (s.y * cosRa - s.x * sinRa) * scale - now.x * 46 * close;
      const y = height / 2 - (s.z * cosDec - u * sinDec) * scale - now.y * 34 * close - now.scroll * 0.05 * close;
      if (x < -4 || y < -4 || x > width + 4 || y > height + 4) continue;
      const free = clear(x, y, near);
      if (!free) continue;
      ctx.globalAlpha = Math.min(1, 0.42 + s.bright * 1.3) * free;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(x, y, faint + s.bright ** 1.4 * 2.2, 0, 7);
      ctx.fill();
    }
  }

  function step(t: number) {
    const dt = last ? Math.min(64, t - last) : 16;
    last = t;
    let moving = false;
    for (const k of Object.keys(now) as Key[]) {
      const left = goal[k] - now[k];
      if (Math.abs(left) > (k === "scroll" ? 0.5 : 0.002)) {
        now[k] += left * (1 - Math.exp(-dt / PACE[k]));
        moving = true;
      } else now[k] = goal[k];
    }
    draw();
    frame = moving ? requestAnimationFrame(step) : 0;
    if (!moving) last = 0;
  }
  function move(change: Partial<typeof goal>) {
    Object.assign(goal, change);
    // Sin animaciones el cielo queda quieto, pero sigue dejando libre el texto
    if (calm.matches) draw();
    else frame ||= requestAnimationFrame(step);
  }

  const onPointer = (e: PointerEvent) => e.pointerType !== "touch" && move({ x: (e.clientX / width) * 2 - 1, y: (e.clientY / height) * 2 - 1 });
  const onScroll = () => move({ scroll: scrollY });
  // El texto cambia de sitio al llegar datos, al abrir un renglón o al cargar la letra
  const settle = () => {
    measured ||= requestAnimationFrame(() => {
      measured = 0;
      text = findText();
      if (!frame) draw();
    });
  };
  const watcher = new ResizeObserver((all) => (all.some((e) => e.target === canvas) ? resize() : settle()));
  watcher.observe(canvas);
  watcher.observe(document.body);
  const edits = new MutationObserver(settle);
  edits.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "open", "hidden", "data-view"] });
  void document.fonts?.ready.then(settle);
  // Lo que se mueve con una transición no avisa mientras se mueve, solo al llegar
  addEventListener("transitionend", settle);
  addEventListener("animationend", settle);
  addEventListener("pointermove", onPointer, { passive: true });
  addEventListener("scroll", onScroll, { passive: true });
  resize();

  let turns = 0;
  return {
    turn: () => move({ ra: goal.ra + 16, dec: goal.dec + (turns++ % 4 < 2 ? 5 : -5) }),
    stop() {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(measured);
      watcher.disconnect();
      edits.disconnect();
      removeEventListener("pointermove", onPointer);
      removeEventListener("scroll", onScroll);
      removeEventListener("transitionend", settle);
      removeEventListener("animationend", settle);
    },
  };
}
