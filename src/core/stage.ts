import { CARD_TEXTURES, CardLayer, HOLO_PATTERNS, cardAspect, cardFinish, cardLook, paintCardFaces, parseColor, shadowOf, type CardDraw, type CardOptions, type Face } from "./card";
import { within } from "./limits";
import { RARITIES, rarityLevel } from "./theme";
import { pageIsLight, themeFor, wantsLight } from "./scheme";
import { CAMERA } from "./glsl";
import { clipOf, newPlaced, onCard, placeCard, without, type Placed } from "./cover";
import { DEFAULT_ASPECT, DEFAULT_FIT, createPack, fitting, packStyles, type PackElements, type PackFrame, type PackScene } from "./pack";
import type { PackHandle, PackOptions } from "./types";

/**
 * The stage: a pack and any number of cards drawn in one canvas with one WebGL context.
 * The card that rises out of the pack is the same object the visitor later holds.
 *
 * Distances are in pack widths, with the middle of the pack at the origin: x to the
 * right, y up, z towards the viewer. Angles are in radians.
 */

/** Where a card is. `inPack` is 1 while the card sits inside the pack and moves with it, 0 once free. */
export interface CardPose {
  /** Across, in pack widths. 0 is the middle and right is positive. */
  x: number;
  /** Up, in pack widths. 0 is the middle. */
  y: number;
  /** Towards the viewer, in pack widths. */
  z: number;
  /** Tilt about the horizontal axis, in radians. */
  rotX: number;
  /** Turn about the vertical axis, in radians. Half a turn shows the back. */
  rotY: number;
  /** Spin in the plane of the screen, in radians. */
  rotZ: number;
  /** Size. At 1 the card is `cardWidth` wide. */
  scale: number;
  /** 1 while the card sits in the pack and moves with it, 0 when it is free. */
  inPack: number;
  /** Strength of the coloured light behind the card, 0 to 2. 0 is none. It stays until you change it. */
  glow: number;
}

/** How a card gets to where `to()` sends it. */
export interface MoveOptions {
  /** How hard the spring pulls. Default 170. */
  stiffness?: number;
  /** How quickly it settles. Default: just enough not to bounce. */
  damping?: number;
  /** Milliseconds to wait before starting. */
  delay?: number;
  /**
   * Stacking order to switch to when the move starts, which is after `delay`. Higher is in
   * front; below 0 is behind the pack's front. To change the order at once and move later,
   * call `set({}, order)` first.
   */
  order?: number;
}

/** The settings of one card on a stage. */
export type StageCardOptions = Pick<CardOptions, "theme" | "content" | "art" | "artMask" | "frame" | "front" | "back" | "finish" | "holoPattern" | "texture" | "textureDepth" | "edge" | "corner" | "seed" | "shadow" | "thickness" | "bend"> & {
  /** Lean towards the pointer while it is over this card. Default false. */
  interactive?: boolean;
  /**
   * Makes the whole card a button: a tap, a click, Enter or Space calls this, whichever side is showing.
   * Links and buttons of your own on the card keep their own clicks.
   */
  onTap?: (card: StageCard) => void;
  /** Colour of the light behind the card, shown where its `glow` is above 0. Any CSS color. Default: the theme's, or one for its rarity. */
  glowColor?: string;
  /** What a screen reader calls the card when it has `onTap`. Default: the title in `content`. */
  label?: string;
  /**
   * Do not load this card's art until `load()` is called. Until then it is drawn as a
   * card back. For long decks on phones: load the next few cards, `unload()` the ones behind.
   */
  lazy?: boolean;
};

/** A card on a stage: where it is and how to move it. */
export interface StageCard {
  /**
   * Real HTML over the card. It turns with the card and takes pointer events in stacking order.
   * The stage sets its `clip-path`, to cut the HTML away where another card lies over this one.
   */
  readonly overlay: HTMLElement;
  /** Where the card is right now. */
  readonly pose: Readonly<CardPose>;
  /** Stacking order. Higher is in front; below 0 is behind the pack's front. */
  readonly order: number;
  /** The rarity in the card's `content`, in lower case, or "common". */
  readonly rarity: string;
  /**
   * How much the stage shows, in the units poses use (the pack is 1 wide): the width and
   * height in view at z 0, and the width (`card`) and height (`tall`) of a card at scale 1.
   * Lay-outs use it to fit.
   */
  readonly room: Readonly<{ width: number; height: number; card: number; tall: number }>;
  /** Jump there. */
  set(pose: Partial<CardPose>, order?: number): void;
  /**
   * Move there on a spring, carrying on from the current position and speed.
   * Resolves true when it arrives, false if another `to` or `set` took over first.
   * With reduced motion it jumps and resolves true.
   */
  to(pose: Partial<CardPose>, options?: MoveOptions): Promise<boolean>;
  /** Change the card's options. It is painted again only if what is printed on it changed. */
  update(options: StageCardOptions): void;
  /** Draw and upload this card's art now. Otherwise it happens the first time the card is seen. */
  load(): Promise<void>;
  /** Give this card's textures back. They are rebuilt the next time it is seen. */
  unload(): void;
  /**
   * A PNG of the card's front on a clear background, `width` pixels wide (64 to 4096, default 1024), for saving or sharing.
   * It is printed again at that width, so it is sharp whatever `cardResolution` is, and nothing on the stage moves.
   * `tilt` turns the card, each way from -1 to 1. HTML on the card is not in it. Resolves null without WebGL.
   */
  toBlob(options?: { tilt?: { x: number; y: number }; width?: number }): Promise<Blob | null>;
  /** Take the card off the stage and give its memory back. */
  remove(): void;
}

/** Every setting of a stage: all of a pack's, plus the size and resolution of its cards. */
export interface StageOptions extends PackOptions {
  /** Width of a card, 0.2 to 2. The pack is 1 wide. Default 0.86. */
  cardWidth?: number;
  /** Height divided by width of a card, 0.5 to 2.4. Below 1 the cards are wider than they are tall. Default 1.4. */
  cardAspect?: number;
  /** Width in pixels that card art is drawn at, 64 to 2048. Default 512, or 384 on small screens. */
  cardResolution?: number;
  /** Called with false when WebGL is missing or its context is lost, and true when it comes back. */
  onContext?: (ok: boolean) => void;
}

/** What `mountStage`, `createStage` and a `<Stage>` ref give back: the pack's handle, plus the cards. */
export interface StageHandle extends Omit<PackHandle, "update"> {
  /** Add a card. It starts stacked inside the pack. `overlay` is an element of yours to hold the card's HTML. */
  addCard(options?: StageCardOptions, overlay?: HTMLElement): StageCard;
  /** The cards, in the order they were added. */
  readonly cards: readonly StageCard[];
  /** Change any options of the stage or its pack. What you leave out stays as it is. */
  update(options: StageOptions): void;
}

/** The elements a stage is built on, for when you create them yourself and call `createStage`. */
export interface StageElements extends PackElements {
  /** Holds the cards' overlays. Fills the host. */
  overlays: HTMLElement;
}

const PRINTED = ["theme", "content", "art", "artMask", "frame", "front", "back", "holoPattern", "texture", "textureDepth", "seed"] as const;
const FADE_MS = 220;
const CLIP_MS = 66;
const LEAN_STEP = 0.06;
const COVER_GROW = 2.5;
const N = 9;
const KEYS = ["x", "y", "z", "rotX", "rotY", "rotZ", "scale", "inPack", "glow"] as const;

interface Item {
  opts: StageCardOptions;
  cur: Float64Array;
  vel: Float64Array;
  goal: Float64Array;
  k: number;
  c: number;
  order: number;
  overlay: HTMLElement;
  ownOverlay: boolean;
  tap: HTMLButtonElement | null;
  front: Face | null;
  backKey: string;
  state: "none" | "loading" | "ready" | "failed";
  loaded: Promise<void> | null;
  done: (() => void) | null;
  urgent: boolean;
  ahead: boolean;
  stoodIn: boolean;
  fadeAt: number;
  settle: ((arrived: boolean) => void) | null;
  queued: ((arrived: boolean) => void) | null;
  moving: boolean;
  id: number;
  timer: number;
  hover: boolean;
  hx: number;
  hy: number;
  leanX: number;
  leanY: number;
  css: string;
  placed: Placed;
  placedFor: Float64Array;
  covers: boolean;
  clip: string;
  edge: [number, number, number];
  edgeKey: string;
  light: [number, number, number];
  lightKey: string;
  api: StageCard;
}

function snapshot(gl: WebGL2RenderingContext, w: number, h: number, draw: () => void): HTMLCanvasElement {
  const buffers = [Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), 0].map((samples) => {
    const fb = gl.createFramebuffer(), rb = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    return [fb, rb] as const;
  });
  const [[smooth], [plain]] = buffers;
  gl.bindFramebuffer(gl.FRAMEBUFFER, smooth);
  gl.viewport(0, 0, w, h);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  draw();
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, plain);
  gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, plain);
  const from = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, from);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  for (const [fb, rb] of buffers) {
    gl.deleteFramebuffer(fb);
    gl.deleteRenderbuffer(rb);
  }
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d")!;
  const to = ctx.createImageData(w, h);
  // why: WebGL counts rows from the bottom and multiplies colours by their opacity. A picture does neither.
  for (let y = 0, i = 0; y < h; y++)
    for (let j = (h - 1 - y) * w * 4, end = j + w * 4; j < end; i += 4, j += 4) {
      const a = (to.data[i + 3] = from[j + 3]);
      for (let c = 0; c < 3 && a; c++) to.data[i + c] = (from[j + c] * 255) / a;
    }
  ctx.putImageData(to, 0, 0);
  return cv;
}

/** Builds a stage on elements you provide. `mountStage` creates the elements for you. */
export function createStage(els: StageElements, initial: StageOptions = {}): StageHandle {
  const { host, canvas, overlays } = els;
  let opts: StageOptions = { ...initial };
  const items: Item[] = [];
  const backs = new Map<string, Face>();
  let sorted: Item[] = [];
  let resort = true;
  let reclip = true;
  let clippedAt = 0;
  let clipTimer = 0;
  let dirty = true;
  let frame: PackFrame = { dt: 0, tiltX: 0, tiltY: 0, bob: 0, open: 0, opened: false, calm: false };
  let ppu = 100;
  let destroyed = false;
  let ids = 0;

  const packAspect = () => opts.aspect ?? DEFAULT_ASPECT;
  const fit = () => opts.fit ?? DEFAULT_FIT;
  const cardW = () => within("cardWidth", opts.cardWidth, 0.2, 2, 0.86);
  const cardA = () => cardAspect(opts.cardAspect, "cardAspect");
  const motion = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const still = () => (opts.reducedMotion === "auto" || opts.reducedMotion === undefined ? !!motion?.matches : opts.reducedMotion);
  let pageLight = pageIsLight(host);
  const light = () => wantsLight(opts.scheme, pageLight);
  const merged = (it: Item): CardOptions => ({ ...it.opts, theme: themeFor(it.opts.theme ?? opts.theme, light()), aspect: cardA() });

  function repaint(all: boolean) {
    for (const face of backs.values()) layer?.deleteFace(face);
    backs.clear();
    for (const it of items)
      if (all || !it.opts.theme) {
        it.backKey = "";
        if (it.opts.lazy) forget(it);
        else repaintOne(it);
      }
    wake();
  }
  const themed = () => {
    const was = light();
    pageLight = pageIsLight(host);
    repaint(was !== light());
  };
  const scene: PackScene = {
    step,
    behind: () => drawCards(true),
    front: () => {
      drawCards(false);
      if (!reclip || clipTimer) return;
      const wait = CLIP_MS - (performance.now() - clippedAt);
      if (wait > 0) clipTimer = window.setTimeout(clipOverlays, wait);
      else clipOverlays();
    },
    themed,
  };
  const pack = createPack({ ...els, scene }, opts);
  let gl = canvas.getContext("webgl2");
  let layer = gl && pack.webgl ? new CardLayer(gl) : null;
  if (!layer) queueMicrotask(() => opts.onContext?.(false));
  const probe = document.createElement("span");
  canvas.appendChild(probe);
  const css = (v: string) => {
    probe.style.color = "";
    probe.style.color = v;
    return (probe.style.color && getComputedStyle(probe).color) || v;
  };

  const queue: Item[] = [];
  let working = false;
  const breath = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
  const warmed = new Set<string>();
  function warm(src: unknown) {
    if (typeof src !== "string" || src.trimStart().startsWith("<") || warmed.has(src)) return;
    warmed.add(src);
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.src = src;
  }
  function resolution() {
    return Math.round(within("cardResolution", opts.cardResolution, 64, 2048, Math.min(window.innerWidth, window.innerHeight) < 500 ? 384 : 512));
  }
  function backKeyOf(it: Item) {
    const o = merged(it);
    if (!o.theme || o.back) return `own:${it.id}`;
    const { holoPattern, texture, textureDepth } = cardLook({ ...o, content: undefined });
    return JSON.stringify([o.theme.name, o.theme.colors, o.theme.ink, o.theme.foil, o.content?.logo, holoPattern, texture, textureDepth]);
  }
  function ensure(it: Item, urgent = true): Promise<void> {
    if (it.loaded) {
      if (urgent && !it.urgent) {
        const at = queue.indexOf(it);
        if (at >= 0) queue.splice(at, 1), enqueue(it, true);
        else it.urgent = true;
      }
      return it.loaded;
    }
    it.state = "loading";
    it.loaded = new Promise<void>((done) => (it.done = done));
    warm(it.opts.art);
    warm(it.opts.artMask);
    enqueue(it, urgent);
    void work();
    return it.loaded;
  }
  function enqueue(it: Item, urgent: boolean) {
    it.urgent = urgent;
    if (!urgent) return void queue.push(it);
    let i = 0;
    while (i < queue.length && queue[i].urgent) i++;
    queue.splice(i, 0, it);
  }
  async function work() {
    if (working) return;
    working = true;
    while (queue.length && !destroyed) {
      const it = queue.shift()!;
      const asked = it.loaded;
      await paint(it);
      if (it.loaded === asked) {
        it.done?.();
        it.done = null;
      }
      if (queue.length) await breath(queue[0].urgent ? 30 : 90);
    }
    working = false;
  }
  const pressed = (o: CardOptions, L: ReturnType<typeof cardLook>) => ({ aspect: cardA(), seed: o.seed ?? 1, pattern: Math.max(0, HOLO_PATTERNS.indexOf(L.holoPattern)), texture: Math.max(0, CARD_TEXTURES.indexOf(L.texture)), depth: L.textureDepth });
  async function paint(it: Item) {
    const asked = it.loaded;
    try {
      const o = merged(it);
      const L = cardLook(o);
      const w = resolution();
      const h = Math.round(w * cardA());
      it.backKey = backKeyOf(it);
      const faces = await paintCardFaces(o, css, w, h, { front: true, back: !backs.has(it.backKey) });
      await nextFrame();
      while (!destroyed && layer && !layer.ready()) await nextFrame();
      if (destroyed || !layer || it.loaded !== asked) return;
      const set = pressed(o, L);
      it.front ??= layer.createFace();
      layer.setFace(it.front, faces.front![0], faces.front![1], set);
      if (faces.back && !backs.has(it.backKey)) {
        const face = layer.createFace();
        const base = o.back ? L : cardLook({ ...o, content: undefined });
        layer.setFace(face, faces.back[0], faces.back[1], pressed(o, base));
        backs.set(it.backKey, face);
      }
      it.state = "ready";
      it.fadeAt = it.stoodIn ? performance.now() : 0;
      it.stoodIn = false;
      wake();
    } catch (err) {
      if (it.loaded === asked) {
        it.state = "failed";
        it.done?.();
        it.done = null;
        it.loaded = null;
      }
      if (typeof console !== "undefined") console.warn("foilpack: card art failed to load", err);
    }
  }
  let ahead = 0;
  function paintAhead() {
    if (ahead || destroyed) return;
    const go = () => {
      ahead = 0;
      if (destroyed || !layer) return;
      for (const it of items) if (it.state === "none" && !it.opts.lazy && !it.ahead) (it.ahead = true), void ensure(it, false);
    };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    ahead = idle ? idle(go, { timeout: 1500 }) : window.setTimeout(go, 400);
  }
  function repaintOne(it: Item) {
    const at = queue.indexOf(it);
    if (at >= 0) queue.splice(at, 1);
    it.done?.();
    it.done = null;
    it.loaded = null;
    it.state = "none";
    it.stoodIn = false;
    it.fadeAt = 0;
  }
  function forget(it: Item) {
    if (it.front && layer) layer.deleteFace(it.front);
    it.front = null;
    it.state = "none";
    it.loaded = null;
    it.fadeAt = 0;
    it.stoodIn = false;
    const at = queue.indexOf(it);
    if (at >= 0) queue.splice(at, 1);
    it.done?.();
    it.done = null;
  }

  function wake() {
    dirty = true;
    pack.redraw();
  }

  function step(f: PackFrame): 0 | 1 | 2 {
    frame = f;
    let busy: 0 | 1 | 2 = dirty ? 2 : 0;
    dirty = false;
    const dt = f.dt;
    for (const it of items) {
      if (it.moving) {
        let moving = false;
        const steps = Math.ceil(dt / 0.006);
        const h = dt / steps;
        for (let s = 0; s < steps; s++)
          for (let i = 0; i < N; i++) {
            it.vel[i] += (it.k * (it.goal[i] - it.cur[i]) - it.c * it.vel[i]) * h;
            it.cur[i] += it.vel[i] * h;
          }
        for (let i = 0; i < N; i++) if (Math.abs(it.goal[i] - it.cur[i]) > 6e-4 || Math.abs(it.vel[i]) > 4e-3) moving = true;
        if (!moving) {
          it.cur.set(it.goal);
          it.vel.fill(0);
          it.moving = false;
          const done = it.settle;
          it.settle = null;
          done?.(true);
        }
        busy = 2;
      }
      const free = 1 - it.cur[7];
      const lx = (it.hover ? it.hy * 0.22 : f.tiltX * 0.7) * free;
      const ly = (it.hover ? it.hx * 0.32 : f.tiltY * 0.7) * free;
      const e = f.calm ? 1 : 1 - Math.exp(-dt * 9);
      if (Math.abs(lx - it.leanX) > 1e-4 || Math.abs(ly - it.leanY) > 1e-4) {
        it.leanX += (lx - it.leanX) * e;
        it.leanY += (ly - it.leanY) * e;
        if (it.hover) busy = 2;
        else if (!busy) busy = 1;
      }
    }
    return busy;
  }

  const d: CardDraw = { rotX: 0, rotY: 0, rotZ: 0, width: 1, x: 0, y: 0, z: 0, aspect: 1.4, corner: 0.045, bend: 0.012, viewH: 1, canvasAR: 1, metal: 0, holo: 0, coat: 1, rough: 0.15, edge: [0.8, 0.6, 0.2], shadow: 0, glow: 0, light: [1, 1, 1], thick: 1, lightAngle: 0, exposure: 1, alpha: 1 };

  function dress(it: Item, o: CardOptions, L: ReturnType<typeof cardLook>, d: CardDraw) {
    if (L.edge !== it.edgeKey) {
      it.edgeKey = L.edge;
      it.edge = parseColor(probe, L.edge);
    }
    [d.metal, d.holo, d.coat, d.rough] = cardFinish(o);
    d.edge = it.edge;
    d.aspect = cardA();
    d.corner = L.corner;
    d.thick = within("thickness", o.thickness, 0, 3, 1);
    d.bend = 0.012 * within("bend", o.bend, 0, 3, 1);
    d.lightAngle = (within("light.angle", opts.light?.angle, -180, 180, 0) * Math.PI) / 180;
    d.exposure = within("light.exposure", opts.light?.exposure, 0.5, 1.6, 1);
  }

  async function picture(it: Item, { tilt, width }: { tilt?: { x: number; y: number }; width?: number } = {}) {
    if (!layer || destroyed) return null;
    const o = merged(it);
    const L = cardLook(o);
    const w = Math.round(within("width", width, 64, 4096, 1024));
    const h = Math.round(w * cardA());
    const [color, mask] = (await paintCardFaces(o, css, w, h, { front: true, back: false })).front!;
    while (!destroyed && layer && !layer.ready()) await nextFrame();
    if (destroyed || !layer || layer.gl.isContextLost()) return null;
    const tx = within("tilt.x", tilt?.x, -1, 1, 0), ty = within("tilt.y", tilt?.y, -1, 1, 0);
    const shot: CardDraw = { ...d, x: 0, y: 0, z: 0, rotX: ty * 0.3, rotY: tx * 0.42, rotZ: 0, width: 1, viewH: (cardA() / 2) * (1 + 0.12 * Math.max(Math.abs(tx), Math.abs(ty))), canvasAR: w / h, shadow: 0, glow: 0, alpha: 1 };
    dress(it, o, L, shot);
    const face = layer.createFace();
    layer.setFace(face, color, mask, pressed(o, L));
    const shown = snapshot(layer.gl, w, h, () => layer!.draw(face, face, shot));
    layer.deleteFace(face);
    return new Promise<Blob | null>((done) => shown.toBlob(done, "image/png"));
  }

  function drawCards(behindPack: boolean) {
    if (!layer || !layer.ready()) return;
    if (resort) {
      sorted = [...items].sort((a, b) => a.order - b.order);
      resort = false;
      reclip = true;
      sorted.forEach((it, i) => it.overlay.toggleAttribute("data-pk-top", i === sorted.length - 1 && it.order >= 0));
    }
    const sealed = frame.open === 0 && !frame.opened;
    let fading = false;
    const cx = Math.cos(frame.tiltX), sx = Math.sin(frame.tiltX), cy = Math.cos(frame.tiltY), sy = Math.sin(frame.tiltY);
    for (const it of sorted) {
      if (it.order < 0 !== behindPack) continue;
      const k = it.cur[7];
      if (k > 0.999 && sealed) {
        tuck(it);
        continue;
      }
      let face = it.front;
      let under: Face | null = null;
      let fade = 1;
      if ((it.state === "none" || (it.state === "loading" && !it.urgent)) && !it.opts.lazy) void ensure(it);
      if (!face) {
        face = backs.get((it.backKey ||= backKeyOf(it))) ?? null;
        if (!face) continue;
        it.stoodIn = true;
      } else if (it.fadeAt) {
        fade = (performance.now() - it.fadeAt) / FADE_MS;
        under = fade < 1 ? (backs.get(it.backKey) ?? null) : null;
        if (!under) {
          it.fadeAt = 0;
          fade = 1;
        } else fading = true;
      }
      let x = it.cur[0], y = it.cur[1], z = it.cur[2];
      if (k > 0) {
        const y1 = cx * y - sx * z, z1 = sx * y + cx * z;
        const x2 = cy * x + sy * z1, z2 = -sy * x + cy * z1;
        x += (x2 - x) * k;
        y += (y1 + frame.bob - y) * k;
        z += (z2 - z) * k;
      }
      const o = merged(it);
      const L = cardLook(o);
      d.glow = Math.min(2, Math.max(0, it.cur[8]));
      if (d.glow > 0) {
        const c = it.opts.glowColor ?? L.glowColor;
        if (c !== it.lightKey) {
          it.lightKey = c;
          it.light = parseColor(probe, c);
        }
        d.light = it.light;
      }
      dress(it, o, L, d);
      d.x = x;
      d.y = y;
      d.z = z;
      d.rotX = it.cur[3] + frame.tiltX * k + it.leanX;
      d.rotY = it.cur[4] + frame.tiltY * k + it.leanY;
      d.rotZ = it.cur[5];
      d.width = cardW() * it.cur[6];
      d.viewH = (packAspect() * 0.5) / fit();
      d.canvasAR = canvas.width / canvas.height;
      d.shadow = shadowOf(o.shadow, 0.3) * (1 - k) * (1 - resting(it));
      d.alpha = 1;
      if (under) {
        layer.draw(under, under, d);
        d.shadow = d.glow = 0;
        d.alpha = fade * fade * (3 - 2 * fade);
      }
      layer.draw(face, backs.get(it.backKey) ?? face, d);
      place(it, d, k);
    }
    if (fading) wake();
  }

  function resting(top: Item) {
    const a = top.cur;
    const w = cardW() * a[6], h = w * cardA();
    let most = 0;
    for (const under of sorted) {
      if (under === top) break;
      const b = under.cur;
      if (under.order < 0 !== top.order < 0 || b[7] > 0.5) continue;
      const cover = Math.max(0, 1 - Math.abs(a[0] - b[0]) / w) * Math.max(0, 1 - Math.abs(a[1] - b[1]) / h) * Math.min(1, b[6] / a[6]) * Math.max(0, 1 - Math.abs(a[5] - b[5]));
      const lift = Math.min(1, Math.max(0, (a[2] - b[2] - 0.03) / 0.12));
      const lying = Math.min(1, Math.max(0, (cover - 0.55) / 0.35)) * (1 - lift);
      if (lying > most) most = lying;
    }
    return most;
  }

  function tuck(it: Item) {
    if (it.css === "away") return;
    it.css = "away";
    it.covers = false;
    it.placedFor[0] = NaN;
    reclip = true;
    it.overlay.style.opacity = "0";
    it.overlay.style.pointerEvents = "none";
    if (it.tap) it.tap.style.visibility = "hidden";
  }

  function place(it: Item, p: CardDraw, k: number) {
    const s = it.cur[6];
    const bare = !it.overlay.firstChild && !it.opts.interactive;
    const rotX = bare ? it.cur[3] : p.rotX;
    const rotY = bare ? it.cur[4] : p.rotY;
    const next =
      `perspective(${(+CAMERA * ppu).toFixed(1)}px) translate3d(${(p.x * ppu).toFixed(2)}px,${(-p.y * ppu).toFixed(2)}px,${(p.z * ppu).toFixed(2)}px) ` +
      `rotateY(${rotY.toFixed(4)}rad) rotateX(${(-rotX).toFixed(4)}rad) rotateZ(${(-p.rotZ).toFixed(4)}rad) scale(${s.toFixed(4)})|${k > 0.5 || it.order < 0 ? 0 : 1}|${it.order}`;
    const was = it.placedFor;
    now[0] = p.x;
    now[1] = p.y;
    now[2] = p.z;
    now[3] = p.rotX - it.leanX;
    now[4] = p.rotY - it.leanY;
    now[5] = p.rotZ;
    now[6] = s;
    now[7] = it.leanX;
    now[8] = it.leanY;
    let same = it.covers === it.order >= 0;
    for (let i = 0; i < 9; i++) if (!(Math.abs(now[i] - was[i]) < (i < 7 ? 1e-4 : LEAN_STEP))) same = false;
    if (!same) {
      was.set(now);
      const w = cardW() * ppu;
      placeCard(it.placed, p.x * ppu, -p.y * ppu, p.z * ppu, p.rotY, -p.rotX, -p.rotZ, s, w, w * cardA(), +CAMERA * ppu);
      it.covers = it.order >= 0;
      reclip = true;
    }
    if (next === it.css) return;
    it.css = next;
    const st = it.overlay.style;
    st.transform = next.slice(0, next.indexOf("|"));
    const shown = !(k > 0.5 || it.order < 0);
    st.opacity = shown ? "1" : "0";
    st.pointerEvents = shown ? "auto" : "none";
    st.zIndex = String(1000 + it.order);
    if (it.tap) Object.assign(it.tap.style, { transform: st.transform, zIndex: st.zIndex, visibility: shown ? "visible" : "hidden" });
  }

  const local = new Float64Array(8);
  const now = new Float64Array(9);
  function clipOverlays() {
    reclip = false;
    clipTimer = 0;
    clippedAt = performance.now();
    const w = cardW() * ppu, h = w * cardA();
    for (let i = 0; i < sorted.length; i++) {
      const it = sorted[i];
      let clip = "";
      if (it.covers && (it.tap || it.overlay.firstChild)) {
        const mine = it.placed.box;
        let pieces: number[][] | null = null;
        for (let j = i + 1; j < sorted.length; j++) {
          const top = sorted[j];
          if (!top.covers) continue;
          const q = top.placed.quad, b = top.placed.box;
          if (b[2] < mine[0] || b[0] > mine[2] || b[3] < mine[1] || b[1] > mine[3]) continue;
          const mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2;
          let seen = true;
          for (let c = 0; c < 4 && seen; c++) {
            const dx = q[c * 2] - mx, dy = q[c * 2 + 1] - my, grow = 1 + COVER_GROW / Math.max(1, Math.hypot(dx, dy));
            seen = onCard(it.placed, mx + dx * grow, my + dy * grow, local, c * 2);
          }
          if (!seen) continue;
          pieces = without(pieces ?? [[-w / 2, -h / 2, w / 2, -h / 2, w / 2, h / 2, -w / 2, h / 2]], local);
          if (!pieces.length) break;
        }
        if (pieces) clip = clipOf(pieces, w, h);
      }
      if (clip !== it.clip) {
        it.clip = clip;
        it.overlay.style.clipPath = clip;
        if (it.tap) it.tap.style.clipPath = clip;
      }
    }
  }

  function sizeOverlays() {
    const h = host.clientHeight || 1;
    ppu = (h * fit()) / packAspect();
    const w = cardW() * ppu;
    for (const it of items) {
      const st = it.overlay.style;
      st.width = `${w.toFixed(2)}px`;
      st.height = `${(w * cardA()).toFixed(2)}px`;
      st.margin = `${(-w * cardA() * 0.5).toFixed(2)}px 0 0 ${(-w * 0.5).toFixed(2)}px`;
      if (it.tap) Object.assign(it.tap.style, { width: st.width, height: st.height, margin: st.margin });
      it.css = "";
      it.placedFor[0] = NaN;
    }
    wake();
  }
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(sizeOverlays) : null;
  ro?.observe(host);

  const onLost = () => opts.onContext?.(false);
  const onRestored = () => {
    gl = canvas.getContext("webgl2");
    layer = gl ? new CardLayer(gl) : null;
    backs.clear();
    for (const it of items) {
      it.front = null;
      it.ahead = false;
      forget(it);
    }
    paintAhead();
    opts.onContext?.(!!layer);
    wake();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  function addCard(options: StageCardOptions = {}, overlay?: HTMLElement): StageCard {
    const el = overlay ?? document.createElement("div");
    if (!overlay) overlays.appendChild(el);
    Object.assign(el.style, { position: "absolute", left: "50%", top: "50%", transformOrigin: "50% 50%", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", opacity: "0", pointerEvents: "none", willChange: "transform" });
    const it: Item = {
      opts: { ...options },
      cur: new Float64Array([0, 0, 0, 0, 0, 0, 1, 1, 0]),
      vel: new Float64Array(N),
      goal: new Float64Array([0, 0, 0, 0, 0, 0, 1, 1, 0]),
      k: 170,
      c: 26,
      order: -1 - items.length,
      overlay: el,
      ownOverlay: !overlay,
      tap: null,
      front: null,
      backKey: "",
      state: "none",
      loaded: null,
      done: null,
      urgent: false,
      ahead: false,
      stoodIn: false,
      fadeAt: 0,
      settle: null,
      queued: null,
      moving: false,
      id: ++ids,
      timer: 0,
      hover: false,
      hx: 0,
      hy: 0,
      leanX: 0,
      leanY: 0,
      css: "",
      placed: newPlaced(),
      placedFor: new Float64Array(9).fill(NaN),
      covers: false,
      clip: "",
      edge: [0.8, 0.6, 0.2],
      edgeKey: "",
      light: [1, 1, 1],
      lightKey: "",
      api: null as unknown as StageCard,
    };
    const pose = {} as CardPose;
    KEYS.forEach((key, i) => Object.defineProperty(pose, key, { get: () => it.cur[i], enumerable: true }));
    const give = (p: Partial<CardPose>, into: Float64Array) => KEYS.forEach((key, i) => p[key] !== undefined && (into[i] = p[key]!));
    const take = (arrived: boolean) => {
      clearTimeout(it.timer);
      const done = it.settle;
      const waited = it.queued;
      it.settle = it.queued = null;
      done?.(arrived);
      waited?.(arrived);
    };
    const reorder = (order?: number) => {
      if (order === undefined || order === it.order) return;
      it.order = order;
      resort = true;
    };
    const onMove = (e: PointerEvent) => {
      if (!it.opts.interactive || e.pointerType === "touch") return;
      it.hover = true;
      it.hx = (e.offsetX / (el.offsetWidth || 1)) * 2 - 1;
      it.hy = (e.offsetY / (el.offsetHeight || 1)) * 2 - 1;
      wake();
    };
    const onLeave = () => {
      it.hover = false;
      wake();
    };
    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element).closest("a,button,input,select,textarea,label,summary,[role=button]")) it.opts.onTap?.(it.api);
    };
    const listen = (on: HTMLElement) => {
      on.addEventListener("pointermove", onMove);
      on.addEventListener("pointerleave", onLeave);
    };
    const tappable = () => {
      el.style.cursor = it.opts.onTap ? "pointer" : "";
      if (!it.opts.onTap) {
        it.tap?.remove();
        it.tap = null;
        return;
      }
      if (!it.tap) {
        const b = (it.tap = document.createElement("button"));
        b.type = "button";
        b.setAttribute("data-pk-tap", "");
        Object.assign(b.style, { position: "absolute", left: "50%", top: "50%", transformOrigin: "50% 50%", appearance: "none", background: "none", border: "0", padding: "0", borderRadius: "4.5%", cursor: "pointer", pointerEvents: "auto", visibility: "hidden", willChange: "transform" });
        b.addEventListener("click", () => it.opts.onTap?.(it.api));
        listen(b);
        if (el.parentNode === overlays) overlays.insertBefore(b, el);
        else overlays.appendChild(b);
      }
      it.tap.setAttribute("aria-label", it.opts.label ?? it.opts.content?.title ?? "Card");
    };
    listen(el);
    el.addEventListener("click", onClick);

    it.api = {
      overlay: el,
      pose,
      get order() {
        return it.order;
      },
      get rarity() {
        return RARITIES[rarityLevel(it.opts.content?.rarity)];
      },
      get room() {
        const height = packAspect() / fit();
        return { width: (height * (host.clientWidth || 1)) / (host.clientHeight || 1), height, card: cardW(), tall: cardW() * cardA() };
      },
      set(p, order) {
        take(false);
        give(p, it.cur);
        give(p, it.goal);
        it.vel.fill(0);
        it.moving = false;
        reorder(order);
        wake();
      },
      to(p, o = {}) {
        take(false);
        return new Promise<boolean>((resolve) => {
          const start = () => {
            give(p, it.goal);
            reorder(o.order);
            if (still()) {
              it.cur.set(it.goal);
              it.vel.fill(0);
              it.moving = false;
              wake();
              return resolve(true);
            }
            it.k = o.stiffness ?? 170;
            it.c = o.damping ?? 2 * Math.sqrt(it.k);
            it.settle = resolve;
            it.moving = true;
            wake();
          };
          if (o.delay) {
            it.queued = resolve;
            it.timer = window.setTimeout(() => {
              it.queued = null;
              start();
            }, o.delay);
          } else start();
        });
      },
      update(next) {
        const before = it.opts;
        it.opts = { ...before, ...next };
        const tapped = !!it.tap;
        tappable();
        if (tapped !== !!it.tap) sizeOverlays();
        const printed = PRINTED.some((k) => (k === "content" ? JSON.stringify(before.content) !== JSON.stringify(it.opts.content) : before[k] !== it.opts[k]));
        if (printed) {
          it.backKey = "";
          if (it.opts.lazy) forget(it);
          else repaintOne(it);
        }
        wake();
      },
      load() {
        if (it.state === "failed") it.state = "none";
        return ensure(it);
      },
      unload() {
        forget(it);
        wake();
      },
      toBlob: (o) => picture(it, o),
      remove() {
        take(false);
        forget(it);
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerleave", onLeave);
        el.removeEventListener("click", onClick);
        it.tap?.remove();
        if (it.ownOverlay) el.remove();
        items.splice(items.indexOf(it), 1);
        resort = true;
        wake();
      },
    };
    tappable();
    items.push(it);
    paintAhead();
    resort = true;
    sizeOverlays();
    return it.api;
  }

  sizeOverlays();

  return {
    get webgl() {
      return !!layer;
    },
    get cards() {
      return items.map((it) => it.api);
    },
    addCard,
    open: pack.open,
    reset: pack.reset,
    redraw: wake,
    update(next) {
      const themeChanged = next.theme !== undefined && next.theme !== opts.theme;
      const was = light();
      const drawnAs = `${resolution()}x${cardA()}`;
      opts = { ...opts, ...next };
      pack.update(next);
      if (was !== light() || drawnAs !== `${resolution()}x${cardA()}`) repaint(true);
      else if (themeChanged) repaint(false);
      sizeOverlays();
    },
    destroy() {
      destroyed = true;
      ro?.disconnect();
      clearTimeout(clipTimer);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      for (const it of [...items]) it.api.remove();
      for (const face of backs.values()) layer?.deleteFace(face);
      layer?.dispose();
      probe.remove();
      pack.destroy();
    },
  };
}

/** Builds a stage inside any element, for use without React. */
export function mountStage(host: HTMLElement, options: StageOptions = {}): StageHandle {
  const css = packStyles(options.aspect, options.fit);
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, style: object) => {
    const el = document.createElement(tag);
    Object.assign(el.style, style);
    host.appendChild(el);
    return el;
  };
  const keep = host.style.aspectRatio || getComputedStyle(host).aspectRatio;
  const positioned = getComputedStyle(host).position !== "static";
  Object.assign(host.style, css.host, positioned ? { position: host.style.position } : null);
  if (keep && keep !== "auto") host.style.aspectRatio = keep;
  const shadow = make("div", css.shadow);
  const glow = make("div", css.glow);
  const canvas = make("canvas", css.canvas);
  canvas.setAttribute("aria-hidden", "true");
  const button = make("button", css.button);
  button.type = "button";
  const overlays = make("div", { position: "absolute", inset: "0", pointerEvents: "none" });
  const stage = createStage({ host, canvas, button, glow, shadow, overlays }, options);
  const { destroy, update } = stage;
  const refit = fitting({ shadow, glow, button }, options);
  return Object.assign(stage, {
    update(next: StageOptions) {
      update(next);
      refit(next);
    },
    destroy() {
      destroy();
      [shadow, glow, canvas, button, overlays].forEach((el) => el.remove());
      host.removeAttribute("data-pk-open");
      host.style.removeProperty("--pk-open");
    },
  });
}

const all = (ps: Promise<boolean>[]) => Promise.all(ps).then((r) => r.every(Boolean));

/** Puts cards inside the pack as a stack, first card on top. Call before the pack is opened. */
export function stack(cards: readonly StageCard[]) {
  cards.forEach((c, i) => c.set({ x: 0, y: -0.1, z: -0.012 - i * 0.004, rotX: 0, rotY: 0, rotZ: 0, scale: 1, inPack: 1, glow: 0 }, -1 - i));
}

/** Lifts the stack so it stands out of the opened pack. */
export function rise(cards: readonly StageCard[], o: { height?: number; stagger?: number } = {}) {
  return all(cards.map((c, i) => c.to({ y: (o.height ?? 0.34) - i * 0.012 }, { delay: i * (o.stagger ?? 35), stiffness: 120 })));
}

/** Spreads cards into a hand, like cards held in a fan. */
export function fan(cards: readonly StageCard[], o: { y?: number; spread?: number; radius?: number; scale?: number; stagger?: number } = {}) {
  const n = cards.length;
  const spread = o.spread ?? Math.min(0.16, 0.8 / Math.max(1, n - 1));
  let radius = o.radius ?? 3.2;
  let scale = o.scale ?? 0.6;
  const room = cards[0]?.room;
  if (room && o.radius === undefined && o.scale === undefined) {
    const end = ((n - 1) / 2) * spread;
    const across = 2 * Math.sin(end) * radius + room.card * scale * (Math.cos(end) + (room.tall / room.card) * Math.sin(end));
    const k = Math.min(1, (room.width * 0.94) / across);
    radius *= k;
    scale *= k;
  }
  return all(
    cards.map((c, i) => {
      const a = (i - (n - 1) / 2) * spread;
      return c.to({ x: Math.sin(a) * radius, y: (o.y ?? -0.15) + (Math.cos(a) - 1) * radius, z: i * 0.004, rotX: 0, rotY: 0, rotZ: -a, scale, inPack: 0 }, { delay: i * (o.stagger ?? 45), order: i });
    }),
  );
}

/** Sends each card to its own place. */
export function deal(cards: readonly StageCard[], places: Partial<CardPose>[], o: { stagger?: number } = {}) {
  return all(cards.map((c, i) => c.to({ rotX: 0, rotY: 0, rotZ: 0, inPack: 0, ...places[i % places.length] }, { delay: i * (o.stagger ?? 60), order: i })));
}

/** Gathers cards into a loose pile. */
export function pile(cards: readonly StageCard[], o: { x?: number; y?: number; scale?: number; stagger?: number } = {}) {
  return all(
    cards.map((c, i) => {
      const r = Math.sin(i * 12.9898) * 43758.5453;
      const j = r - Math.floor(r) - 0.5;
      return c.to({ x: (o.x ?? 0) + j * 0.04, y: (o.y ?? 0) + i * 0.006, z: i * 0.004, rotX: 0, rotY: 0, rotZ: j * 0.16, scale: o.scale ?? 0.5, inPack: 0 }, { delay: i * (o.stagger ?? 30), order: i });
    }),
  );
}

/** Brings one card to the front and middle. */
export function present(card: StageCard, o: { scale?: number; y?: number; order?: number } = {}) {
  return card.to({ x: 0, y: o.y ?? 0, z: 0.3, rotX: 0, rotY: Math.round(card.pose.rotY / (Math.PI * 2)) * Math.PI * 2, rotZ: 0, scale: o.scale ?? 1.05, inPack: 0 }, { order: o.order ?? 999, stiffness: 140 });
}

/** A showy entrance for a special card: it comes forward and turns once right round. */
export function reveal(card: StageCard, o: { scale?: number; y?: number; order?: number } = {}) {
  const turns = Math.round(card.pose.rotY / (Math.PI * 2)) + 1;
  return card.to({ x: 0, y: o.y ?? 0, z: 0.4, rotX: 0, rotY: turns * Math.PI * 2, rotZ: 0, scale: o.scale ?? 1.12, inPack: 0 }, { order: o.order ?? 999, stiffness: 70, damping: 13 });
}

/** Turns a card over. */
export function flip(card: StageCard) {
  return card.to({ rotY: (Math.round(card.pose.rotY / Math.PI) + 1) * Math.PI }, { stiffness: 110, damping: 15 });
}
