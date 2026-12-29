import type { PackArtInfo, PackDesign, PackLogo, PackPattern } from "./types";

/** Share of the pack's height taken by each crimped end. Must match the shader. */
export const CRIMP = 0.07;

export const DEFAULT_COLORS = ["#0d0d12", "#2a2738", "#c9a45c", "#f1dfae"];
export const DEFAULT_INK = "#f3ead7";
export const DEFAULT_FOIL = "#e9c877";
export const DEFAULT_FONT = '"Inter", "Helvetica Neue", "Segoe UI", Arial, sans-serif';

type Slot = "c0" | "c1" | "c2" | "c3" | "ink" | "foil";
type Surface = "print" | "foil" | "holo";

export interface ResolvedDesign extends PackDesign {
  colors: [string, string, string, string];
  ink: string;
  foil: string;
}

/** Hands out fill styles for whichever layer is being drawn. */
interface Painter {
  (slot: Slot, surface?: Surface): string;
  gradient(a: Slot, b: Slot, x0: number, y0: number, x1: number, y1: number): string | CanvasGradient;
  radial(a: Slot, x: number, y: number, r: number): string | CanvasGradient;
  color: boolean;
}

function mulberry(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pattern(ctx: CanvasRenderingContext2D, kind: PackPattern, w: number, h: number, paint: Painter, seed: number) {
  const cx = w / 2;
  const cy = h * 0.37;
  ctx.fillStyle = paint.gradient("c1", "c0", 0, 0, w * 0.3, h);
  ctx.fillRect(0, 0, w, h);
  const rnd = mulberry(seed + 11);

  if (kind === "aurora") {
    for (const [slot, x, y, r] of [
      ["c2", 0.1, 0.22, 0.9],
      ["c1", 0.95, 0.5, 0.8],
      ["c3", 0.3, 0.95, 0.7],
    ] as const) {
      ctx.globalAlpha = paint.color ? 0.55 : 0;
      ctx.fillStyle = paint.radial(slot, w * x, h * y, w * r);
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = paint("c3", "holo");
    ctx.lineWidth = w * 0.0022;
    for (let i = -40; i < 80; i++) {
      ctx.beginPath();
      ctx.moveTo(i * w * 0.028, 0);
      ctx.lineTo(i * w * 0.028 + h * 0.5, h);
      ctx.stroke();
    }
  } else if (kind === "rays") {
    const reach = Math.hypot(w, h);
    const n = 96;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const wide = i % 4 === 0;
      ctx.globalAlpha = wide ? 0.5 : 0.22;
      ctx.strokeStyle = paint(wide ? "c3" : "c2", wide ? "holo" : "print");
      ctx.lineWidth = w * (wide ? 0.006 : 0.0025);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * w * 0.2, cy + Math.sin(a) * w * 0.2);
      ctx.lineTo(cx + Math.cos(a) * reach, cy + Math.sin(a) * reach);
      ctx.stroke();
    }
  } else if (kind === "facet") {
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const s = w * (0.25 + rnd() * 0.5);
      const a = rnd() * Math.PI * 2;
      const holo = rnd() > 0.72;
      ctx.globalAlpha = 0.1 + rnd() * 0.3;
      ctx.fillStyle = paint((["c1", "c2", "c0", "c3"] as const)[Math.floor(rnd() * 4)], holo ? "holo" : "print");
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const t = a + (k * Math.PI * 2) / 3 + rnd() * 0.9;
        ctx.lineTo(x + Math.cos(t) * s, y + Math.sin(t) * s);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === "lines") {
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = paint("c2");
    for (let y = 0; y < h; y += h * 0.011) ctx.fillRect(0, y, w, h * 0.0022);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = paint.gradient("c2", "c3", 0, h * 0.5, w, h * 0.8);
    if (!paint.color) ctx.fillStyle = paint("c2", "holo");
    ctx.beginPath();
    ctx.moveTo(0, h * 0.74);
    ctx.lineTo(w, h * 0.5);
    ctx.lineTo(w, h * 0.56);
    ctx.lineTo(0, h * 0.8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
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

/** Uppercase text with wide letter spacing, drawn glyph by glyph so it works in every browser. */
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
) {
  const chars = Array.from(text.toUpperCase());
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

/** Draws one layer of the pack artwork. The canvas covers the whole pack front, top at y = 0. */
export function drawPackArt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  d: ResolvedDesign,
  layer: "color" | "mask",
  seed: number,
  side: "front" | "back" = "front",
) {
  const crimp = h * CRIMP;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);

  if (d.draw) {
    const info: PackArtInfo = { width: w, height: h, crimp, colors: d.colors, ink: d.ink, foil: d.foil, layer };
    d.draw(ctx, info);
    ctx.restore();
    return;
  }

  const color = layer === "color";
  const table: Record<Slot, string> = { c0: d.colors[0], c1: d.colors[1], c2: d.colors[2], c3: d.colors[3], ink: d.ink, foil: d.foil };
  const paint = ((slot: Slot, surface: Surface = slot === "foil" ? "foil" : "print") => {
    if (color) return table[slot];
    return surface === "foil" ? "#ff00ff" : surface === "holo" ? "#00ff00" : "#000000";
  }) as Painter;
  paint.color = color;
  paint.gradient = (a, b, x0, y0, x1, y1) => {
    if (!color) return "#000000";
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, table[a]);
    g.addColorStop(1, table[b]);
    return g;
  };
  paint.radial = (a, x, y, r) => {
    if (!color) return "#000000";
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, table[a]);
    g.addColorStop(1, "rgba(0,0,0,0)");
    return g;
  };

  pattern(ctx, d.pattern ?? "rays", w, h, paint, seed);

  const font = d.fontFamily ?? DEFAULT_FONT;
  const cx = w / 2;
  const cy = h * 0.37;
  const foil = paint("foil");

  // Sealed ends are bare metal.
  ctx.fillStyle = color ? foil : "#ff0000";
  ctx.fillRect(0, 0, w, crimp);
  ctx.fillRect(0, h - crimp, w, crimp);

  if (side === "back") {
    // The back: the seam where the wrapper is sealed to itself, and the small print.
    ctx.fillStyle = color ? foil : "#ff0000";
    ctx.globalAlpha = color ? 0.14 : 0.4;
    ctx.fillRect(w * 0.485, crimp, w * 0.03, h - crimp * 2);
    ctx.globalAlpha = 1;
    ctx.fillRect(w * 0.485, crimp, w * 0.002, h - crimp * 2);
    ctx.fillRect(w * 0.513, crimp, w * 0.002, h - crimp * 2);
    if (d.logo) drawLogo(ctx, d.logo, w * 0.25, crimp + h * 0.1, w * 0.16, foil);
    if (d.title) {
      ctx.fillStyle = foil;
      tracked(ctx, d.title.replace("\n", " "), w * 0.25, crimp + h * 0.19, w * 0.042, 800, font, 0.12, "center", w * 0.38);
    }
    ctx.fillStyle = paint("ink");
    if (d.smallPrint) tracked(ctx, d.smallPrint, w * 0.75, crimp + h * 0.1, w * 0.03, 600, font, 0.2, "center", w * 0.38);
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < 9; i++) ctx.fillRect(w * 0.58, h * (0.2 + i * 0.02), w * (0.34 - (i % 3) * 0.06), h * 0.005);
    for (let i = 0; i < 6; i++) ctx.fillRect(w * 0.08, h * (0.3 + i * 0.02), w * (0.34 - (i % 4) * 0.05), h * 0.005);
    // A block of bars, as on any wrapper.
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

  // Hairlines that frame the artwork.
  ctx.fillStyle = foil;
  const ruleTop = crimp + h * 0.05;
  const ruleBottom = h - crimp - h * 0.082;
  ctx.fillRect(w * 0.08, ruleTop, w * 0.84, h * 0.0016);
  ctx.fillRect(w * 0.08, ruleBottom, w * 0.84, h * 0.0016);

  ctx.fillStyle = paint("ink");
  if (d.kicker) tracked(ctx, d.kicker, w * 0.08, crimp + h * 0.03, w * 0.036, 600, font, 0.2, "left", w * 0.5);
  if (d.edition) tracked(ctx, d.edition, w * 0.92, crimp + h * 0.03, w * 0.036, 600, font, 0.2, "right", w * 0.3);

  if (d.logo) {
    // Emblem: a dark well inside a stamped ring with a scale of fine ticks.
    ctx.fillStyle = paint.gradient("c0", "c1", cx, cy - w * 0.3, cx, cy + w * 0.3);
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.29, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = foil;
    ctx.lineWidth = w * 0.011;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.29, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = w * 0.003;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.262, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r0 = w * 0.312;
      const r1 = w * (i % 6 === 0 ? 0.342 : 0.327);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
    drawLogo(ctx, d.logo, cx, cy - w * 0.005, w * 0.33, foil);
  }

  if (d.title) {
    const lines = d.title.split("\n");
    const size = w * (lines.length > 1 ? 0.118 : 0.14);
    const y0 = h * (d.logo ? 0.672 : 0.5) - ((lines.length - 1) * size * 1.12) / 2;
    ctx.fillStyle = foil;
    lines.forEach((l, i) => tracked(ctx, l, cx, y0 + i * size * 1.12, size, 800, font, 0.1, "center", w * 0.84));
  }

  if (d.smallPrint) {
    ctx.fillStyle = paint("ink");
    tracked(ctx, d.smallPrint, cx, h - crimp - h * 0.045, w * 0.04, 600, font, 0.24, "center", w * 0.84);
  }
  ctx.restore();
}
