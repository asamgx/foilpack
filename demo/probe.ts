import { CRIMP, DEFAULT_ASPECT, DEFAULT_COLORS, DEFAULT_FOIL, DEFAULT_INK, drawPackArt, finishOf, themeFor } from "@asamgx/foilpack";
import type { PackDesign, Theme } from "@asamgx/foilpack";

type Resolved = Parameters<typeof drawPackArt>[3];
type Pictures = NonNullable<Parameters<typeof drawPackArt>[7]>;

export interface PrintedWith {
  theme: Theme | undefined;
  light: boolean;
  aspect: number;
  seed: number;
  back: boolean;
  pictures: Pictures;
}

const WIDTH = 120;
const PLAIN_LIGHT: PackDesign = { colors: ["#f4f1ea", "#e4ded0", "#1b1a20", "#8a8378"], ink: "#1b1a20", foil: "#7a7466", finish: "satin" };
let canvas: HTMLCanvasElement | undefined;

export function resolved(design: PackDesign, theme: Theme | undefined, light: boolean): Resolved {
  const t = themeFor(theme, light);
  const d: PackDesign = t ? { colors: t.colors, ink: t.ink, foil: t.foil, fontFamily: t.fontFamily, ...t.pack, ...design } : light ? { ...PLAIN_LIGHT, ...design } : design;
  return { ...d, colors: [0, 1, 2, 3].map((i) => d.colors?.[i] ?? DEFAULT_COLORS[i]) as Resolved["colors"], ink: d.ink ?? DEFAULT_INK, foil: d.foil ?? DEFAULT_FOIL };
}

export function printed(design: PackDesign, on: PrintedWith): Uint8ClampedArray[] {
  canvas ??= document.createElement("canvas");
  const w = WIDTH;
  const h = Math.round(w * on.aspect);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const d = resolved(design, on.theme, on.light);
  const out: Uint8ClampedArray[] = [];
  const keep = () => out.push(ctx.getImageData(0, 0, w, h).data);
  for (const side of on.back ? (["front", "back"] as const) : (["front"] as const)) {
    for (const layer of ["color", "mask"] as const) {
      drawPackArt(ctx, w, h, d, layer, on.seed, side, on.pictures);
      keep();
    }
  }
  if (finishOf(d.finish).film && d.textLayer && d.draw) {
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    d.draw(ctx, { width: w, height: h, crimp: h * CRIMP, colors: d.colors, ink: d.ink, foil: d.foil, design: d, seed: on.seed, layer: "text", art: null });
    ctx.restore();
    keep();
  }
  return out;
}

export function drawFlat(to: HTMLCanvasElement, design: PackDesign, theme: Theme | undefined, light: boolean, width: number, pictures: Pictures = { art: null, artMask: null }) {
  const w = Math.round(width);
  const h = Math.round(w * DEFAULT_ASPECT);
  to.width = w;
  to.height = h;
  const ctx = to.getContext("2d")!;
  const d = resolved(design, theme, light);
  drawPackArt(ctx, w, h, d, "color", 1, "front", pictures);
  if (finishOf(d.finish).film && d.textLayer && d.draw) {
    ctx.save();
    d.draw(ctx, { width: w, height: h, crimp: h * CRIMP, colors: d.colors, ink: d.ink, foil: d.foil, design: d, seed: 1, layer: "text", art: null });
    ctx.restore();
  }
}

export function samePrint(a: Uint8ClampedArray[], b: Uint8ClampedArray[]): boolean {
  if (a.length !== b.length) return false;
  for (let l = 0; l < a.length; l++) {
    const x = a[l], y = b[l];
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  }
  return true;
}

const loaded = new Map<string, HTMLImageElement | null>();
const waiting = new Map<string, Set<() => void>>();

export function picture(src: unknown, done: () => void): CanvasImageSource | null {
  if (!src) return null;
  if (typeof src !== "string") return src as CanvasImageSource;
  const hit = loaded.get(src);
  if (hit) return hit;
  if (hit === null) {
    waiting.get(src)?.add(done);
    return null;
  }
  loaded.set(src, null);
  waiting.set(src, new Set([done]));
  const el = new Image();
  el.src = src.trimStart().startsWith("<") ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}` : src;
  el.decode().then(
    () => {
      loaded.set(src, el);
      const all = waiting.get(src);
      waiting.delete(src);
      all?.forEach((tell) => tell());
    },
    () => {},
  );
  return null;
}
