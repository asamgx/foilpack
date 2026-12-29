import type { PackArtInfo, PackDesign, PackLogo, PackPattern, PackSlot } from "./types";

/** Share of the pack's height taken by each crimped end. Must match the shader. */
export const CRIMP = 0.07;

export const DEFAULT_COLORS = ["#111015", "#1f1d28", "#c9a45c", "#efe4c8"];
export const DEFAULT_INK = "#ece6d8";
export const DEFAULT_FOIL = "#e9c877";
export const DEFAULT_FONT = '"Helvetica Neue", Helvetica, "Segoe UI", Arial, sans-serif';
export const DEFAULT_MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export interface ResolvedDesign extends PackDesign {
  colors: [string, string, string, string];
  ink: string;
  foil: string;
}

/**
 * Where each piece of the built-in pack layout sits. x and y are shares of the pack's
 * width and height, measured from the top left. Sizes are shares of the width.
 */
export const DEFAULT_LAYOUT = {
  kicker: { x: 0.08, y: CRIMP + 0.045, size: 0.034, align: "left" },
  edition: { x: 0.92, y: CRIMP + 0.045, size: 0.034, align: "right" },
  mark: { x: 0.5, y: 0.4, size: 0.46, align: "center" },
  title: { x: 0.5, y: 0.668, size: 0.082, align: "center" },
  rule: { x: 0.08, y: 1 - CRIMP - 0.128, size: 0.84, align: "left" },
  strip: { x: 0.08, y: 1 - CRIMP - 0.09, size: 0.03, align: "left" },
  smallPrint: { x: 0.08, y: 1 - CRIMP - 0.042, size: 0.03, align: "left" },
  lot: { x: 0.92, y: 1 - CRIMP - 0.042, size: 0.03, align: "right" },
} satisfies Record<string, Required<PackSlot>>;

export type PackSlotName = keyof typeof DEFAULT_LAYOUT;

export function mulberry(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function drawLogo(ctx: CanvasRenderingContext2D, mark: PackLogo, cx: number, cy: number, size: number, style: string) {
  const box = mark.viewBox ?? 100;
  const path = new Path2D(mark.path);
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / box, size / box);
  if ((mark.mode ?? "stroke") === "fill") {
    ctx.fillStyle = style;
    ctx.fill(path);
  } else {
    ctx.strokeStyle = style;
    ctx.lineWidth = mark.strokeWidth ?? 5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke(path);
  }
  ctx.restore();
}

/**
 * Text with set letter spacing, drawn glyph by glyph so it works in every browser.
 * Shrinks to fit `maxWidth`. Uppercase unless `caps` is false. Returns the size used.
 */
export function tracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  weight: number,
  font: string,
  spacing: number,
  align: "left" | "center" | "right",
  maxWidth = Infinity,
  caps = true,
) {
  const chars = Array.from(caps ? text.toUpperCase() : text);
  let fs = size;
  let widths: number[] = [];
  let total = 0;
  for (let i = 0; i < 10; i++) {
    ctx.font = `${weight} ${fs}px ${font}`;
    widths = chars.map((c) => ctx.measureText(c).width);
    total = widths.reduce((a, b) => a + b, 0) + fs * spacing * (chars.length - 1);
    if (total <= maxWidth) break;
    fs *= 0.92;
  }
  let px = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  chars.forEach((c, i) => {
    ctx.fillText(c, px, y);
    px += widths[i] + fs * spacing;
  });
  return fs;
}

/** Draws a picture so it fills a box, cropping what does not fit. */
export function cover(ctx: CanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number, w: number, h: number) {
  const iw = (img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width;
  const ih = (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height;
  // An SVG with no size of its own reports none: stretch it to the box.
  if (!iw || !ih) return ctx.drawImage(img, x, y, w, h);
  // Drawn whole and clipped, not cropped at the source: browsers disagree about source
  // rectangles on SVG pictures.
  const s = Math.max(w / iw, h / ih);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s);
  ctx.restore();
}

/** The ground the rest is printed on. One ink colour, with at most one plain shape in a second. */
function ground(ctx: CanvasRenderingContext2D, kind: PackPattern, w: number, h: number, color: boolean, c: ResolvedDesign["colors"]) {
  ctx.fillStyle = color ? c[0] : "#000";
  ctx.fillRect(0, 0, w, h);
  if (!color) return;
  // A slight shift of tone down the pack, inside the one colour. Never from one hue to another.
  const tone = ctx.createLinearGradient(0, 0, 0, h);
  tone.addColorStop(0, "rgba(255,255,255,.045)");
  tone.addColorStop(1, "rgba(0,0,0,.16)");
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = c[1];
  if (kind === "band") ctx.fillRect(0, h * 0.585, w, h * 0.165);
  else if (kind === "split") ctx.fillRect(0, h * 0.585, w, h);
  else if (kind === "stripe") {
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 24; i++) ctx.fillRect((i + 0.5) * (w / 24) - w * 0.004, 0, w * 0.008, h);
    ctx.globalAlpha = 1;
  }
}

/** One loaded picture per layer, when the design gives the pack an image instead of drawing it. */
export interface PackPictures {
  art?: CanvasImageSource | null;
  artMask?: CanvasImageSource | null;
}

/** Draws one layer of the pack artwork. The canvas covers the whole pack front, top at y = 0. */
export function drawPackArt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  d: ResolvedDesign,
  layer: "color" | "mask",
  seed: number,
  side: "front" | "back" = "front",
  pictures: PackPictures = {},
) {
  const crimp = h * CRIMP;
  const color = layer === "color";
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  const info: PackArtInfo = { width: w, height: h, crimp, colors: d.colors, ink: d.ink, foil: d.foil, design: d, seed, layer };

  // 1. The ground: a function of your own, a picture, or one of the built-in grounds.
  if (d.draw) {
    d.draw(ctx, info);
    ctx.restore();
    return;
  }
  if (typeof d.pattern === "function") {
    ctx.save();
    d.pattern(ctx, info);
    ctx.restore();
  } else ground(ctx, d.pattern ?? "plain", w, h, color, d.colors);
  const picture = side === "front" ? (color ? pictures.art : pictures.artMask) : null;
  if (picture) cover(ctx, picture, 0, 0, w, h);
  else if (!color && side === "front" && pictures.art) {
    // A picture with no mask of its own is plain print: no metal, no holo.
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
  }
  if (d.layout === false) {
    ctx.restore();
    return;
  }
  const lay = d.layout ?? {};

  // 2. The pieces. Each can be moved, resized or switched off through `layout`.
  const font = d.fontFamily ?? DEFAULT_FONT;
  const mono = d.monoFamily ?? DEFAULT_MONO;
  const slot = (name: PackSlotName): Required<PackSlot> | null => {
    const own = lay[name];
    return own === false ? null : { ...DEFAULT_LAYOUT[name], ...own };
  };
  const ink = color ? d.ink : "#000000";
  // Stamped metal, pressed into the foil: bare metal and raised.
  const stamped = color ? d.foil : "#ff00ff";
  const stampTitle = (d.stamp ?? (d.logo ? "mark" : "title")) !== "mark" && d.stamp !== "none";
  const stampMark = (d.stamp ?? "mark") !== "title" && d.stamp !== "none";
  const text = (s: Required<PackSlot>, value: string, family: string, weight: number, max: number, spacing = 0.01) =>
    tracked(ctx, value, s.x * w, s.y * h, s.size * w, weight, family, spacing, s.align, max * w, false);

  if (side === "back") {
    // The back: the seam where the wrapper is sealed to itself, and the small print.
    ctx.fillStyle = ink;
    ctx.globalAlpha = color ? 0.28 : 0;
    ctx.fillRect(w * 0.485, crimp, w * 0.002, h - crimp * 2);
    ctx.fillRect(w * 0.513, crimp, w * 0.002, h - crimp * 2);
    ctx.globalAlpha = 1;
    if (d.logo) drawLogo(ctx, d.logo, w * 0.25, crimp + h * 0.1, w * 0.16, stamped);
    ctx.fillStyle = ink;
    if (d.title) tracked(ctx, d.title.replace("\n", " "), w * 0.25, crimp + h * 0.19, w * 0.04, 500, font, 0.01, "center", w * 0.38, false);
    if (d.smallPrint) tracked(ctx, d.smallPrint, w * 0.75, crimp + h * 0.1, w * 0.028, 500, mono, 0.01, "center", w * 0.38, false);
    ctx.globalAlpha = color ? 0.4 : 0;
    for (let i = 0; i < 9; i++) ctx.fillRect(w * 0.58, h * (0.2 + i * 0.02), w * (0.34 - (i % 3) * 0.06), h * 0.004);
    for (let i = 0; i < 6; i++) ctx.fillRect(w * 0.08, h * (0.3 + i * 0.02), w * (0.34 - (i % 4) * 0.05), h * 0.004);
    ctx.globalAlpha = 1;
    ctx.fillStyle = color ? d.ink : "#000";
    ctx.fillRect(w * 0.58, h * 0.74, w * 0.34, h * 0.12);
    const rnd = mulberry(seed + 3);
    ctx.fillStyle = color ? d.colors[0] : "#000";
    for (let x = w * 0.6; x < w * 0.9; ) {
      const bw = w * (0.003 + rnd() * 0.008);
      ctx.fillRect(x, h * 0.75, bw, h * 0.1);
      x += bw + w * (0.003 + rnd() * 0.007);
    }
    ctx.restore();
    return;
  }

  const kicker = slot("kicker");
  const edition = slot("edition");
  ctx.fillStyle = ink;
  ctx.globalAlpha = color ? 0.78 : 1;
  if (d.kicker && kicker) text(kicker, d.kicker, mono, 500, 0.5);
  if (d.edition && edition) text(edition, d.edition, mono, 500, 0.3);
  ctx.globalAlpha = 1;

  // The one piece of metal: the mark if there is one, otherwise the title.
  const mark = slot("mark");
  const title = slot("title");
  if (d.logo && mark) drawLogo(ctx, d.logo, mark.x * w, mark.y * h, mark.size * w, stampMark ? stamped : ink);
  if (d.title && title) {
    const alone = !d.logo || !mark;
    const lines = d.title.split("\n");
    const size = (alone && !lay.title ? 0.15 : title.size) * w;
    const y0 = (alone && !lay.title ? 0.43 : title.y) * h - ((lines.length - 1) * size * 1.12) / 2;
    ctx.fillStyle = stampTitle ? stamped : ink;
    lines.forEach((l, i) => tracked(ctx, l, title.x * w, y0 + i * size * 1.12, size, stampTitle ? 600 : 500, font, stampTitle ? 0.02 : 0, title.align, w * 0.84, false));
  }

  // The foot: a hairline, the printer's colour strip, the small print and the lot number.
  const rule = slot("rule");
  if (rule) {
    ctx.fillStyle = ink;
    ctx.globalAlpha = color ? 0.22 : 0;
    ctx.fillRect(rule.x * w, rule.y * h, rule.size * w, Math.max(1, h * 0.0012));
    ctx.globalAlpha = 1;
  }
  const strip = slot("strip");
  if (strip) {
    // Every colour of the job in a row, as on a real press sheet. The last patch is the metal.
    const s = strip.size * w;
    const swatches: [string, string][] = [...d.colors.map((c): [string, string] => [c, "#000000"]), [d.foil, "#ff0000"]];
    const total = swatches.length * s;
    const x0 = strip.align === "center" ? strip.x * w - total / 2 : strip.align === "right" ? strip.x * w - total : strip.x * w;
    swatches.forEach(([c, m], i) => {
      ctx.fillStyle = color ? c : m;
      ctx.fillRect(x0 + i * s, strip.y * h - s / 2, s, s);
    });
    ctx.strokeStyle = ink;
    ctx.globalAlpha = color ? 0.35 : 0;
    ctx.lineWidth = Math.max(1, w * 0.0018);
    ctx.strokeRect(x0, strip.y * h - s / 2, total, s);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = ink;
  ctx.globalAlpha = color ? 0.78 : 1;
  const small = slot("smallPrint");
  if (d.smallPrint && small) text(small, d.smallPrint, font, 500, 0.5);
  const lot = slot("lot");
  const code = d.lot ?? `Lot ${String(Math.abs(Math.round(seed))).padStart(4, "0")}`;
  if (code && lot && d.lot !== false) text(lot, code, mono, 500, 0.34);
  ctx.restore();
}
