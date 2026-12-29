import { DEFAULT_FONT, drawLogo, tracked } from "./art";
import type { PackDesign, PackFinish, PackLogo } from "./types";

/**
 * A theme is one plain object that gives a pack and its cards a matching style.
 * Pass the object itself (`theme={flagship}`), so a bundler ships only the themes you import.
 * (The prop is not called `style` because in React that name belongs to CSS.)
 */

/** The words and picture that go on a card. The theme decides where they sit. */
export interface CardContent {
  title?: string;
  /** Small line above the title, such as a category. */
  kicker?: string;
  /** Collector number, such as "07 / 12". */
  number?: string;
  /** "common", "uncommon", "rare", "epic" or "legendary". Rare and above get holo. */
  rarity?: string;
  /** Up to three short facts. */
  facts?: { label: string; value: string }[];
  /** A sentence or two. */
  text?: string;
  logo?: PackLogo;
}

/** What a frame is handed when it draws one layer of a card face. */
export interface FrameInfo {
  width: number;
  height: number;
  /** "color" is the print. "mask" says what the surface is made of (see `surface`). */
  layer: "color" | "mask";
  colors: [string, string, string, string];
  ink: string;
  foil: string;
  font: string;
  content: CardContent;
  /** The picture for this layer, already loaded: the art on "color", the art's mask on "mask". */
  art: CanvasImageSource | null;
  /** True when a picture was supplied, whichever layer is being drawn. */
  hasArt: boolean;
  /** 0 common to 4 legendary. */
  rarity: number;
  /**
   * Returns the fill for something made of the given surface: the colour itself on the
   * print layer, the matching mask colour on the mask layer.
   */
  surface(color: string, kind?: "print" | "metal" | "foil" | "holo" | "raised"): string;
}

export type FrameDraw = (ctx: CanvasRenderingContext2D, f: FrameInfo) => void;

export interface CardLook {
  finish?: PackFinish | { metal?: number; holo?: number; coat?: number; rough?: number };
  holoPattern?: "plain" | "rays" | "ice" | "lines" | "dots";
  texture?: "none" | "linen" | "brushed" | "etched";
  edge?: string;
  corner?: number;
}

export interface Theme {
  name: string;
  colors: string[];
  ink: string;
  foil: string;
  fontFamily?: string;
  /** Defaults for the pack. Anything in the pack's own `design` wins. */
  pack: Partial<PackDesign>;
  /** Defaults for every card, then extra settings by rarity. */
  card: CardLook & { byRarity?: Record<string, CardLook> };
  /** Draws a card front from its content. */
  frame: FrameDraw;
  /** Draws the card back. */
  back: FrameDraw;
}

/** A copy of a theme with some parts replaced. `pack` and `card` are merged, not replaced whole. */
export function defineTheme(base: Theme, changes: Partial<Omit<Theme, "pack" | "card">> & { pack?: Partial<PackDesign>; card?: Theme["card"] }): Theme {
  return { ...base, ...changes, pack: { ...base.pack, ...changes.pack }, card: { ...base.card, ...changes.card } };
}

export const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"];
export const rarityLevel = (r?: string) => Math.max(0, RARITIES.indexOf((r ?? "common").toLowerCase()));

const MASK = { print: "#000000", metal: "#ff0000", foil: "#ff00ff", holo: "#00ff00", raised: "#0000ff" } as const;
export const surfaceFor =
  (layer: "color" | "mask"): FrameInfo["surface"] =>
  (color, kind = "print") =>
    layer === "color" ? color : MASK[kind];

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Draws a picture so it fills a box, cropping what does not fit. */
function cover(ctx: CanvasRenderingContext2D, img: CanvasImageSource, x: number, y: number, w: number, h: number) {
  const iw = (img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width;
  const ih = (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height;
  if (!iw || !ih) return;
  const s = Math.max(w / iw, h / ih);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines: number) {
  const words = text.split(/\s+/);
  let line = "";
  let n = 0;
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(next).width > maxWidth && line) {
      const last = n === maxLines - 1;
      ctx.fillText(last ? `${line}…` : line, x, y + n * lineHeight);
      if (last) return;
      n++;
      line = words[i];
    } else line = next;
  }
  if (line) ctx.fillText(line, x, y + n * lineHeight);
}

/** A row of small marks, one more for each step of rarity. */
function pips(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, count: number, align: "left" | "right") {
  const gap = size * 1.5;
  const start = align === "right" ? x - gap * (count - 1) : x;
  for (let i = 0; i < count; i++) {
    const cx = start + i * gap;
    ctx.beginPath();
    ctx.moveTo(cx, y - size / 2);
    ctx.lineTo(cx + size / 2, y);
    ctx.lineTo(cx, y + size / 2);
    ctx.lineTo(cx - size / 2, y);
    ctx.closePath();
    ctx.fill();
  }
}

// ---------------------------------------------------------------- Flagship

const flagshipFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const color = f.layer === "color";
  const S = f.surface;

  // Picture, edge to edge.
  if (color) {
    const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
    g.addColorStop(0, f.colors[1]);
    g.addColorStop(1, f.colors[0]);
    ctx.fillStyle = g;
  } else ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  if (f.art) cover(ctx, f.art, 0, 0, w, h);
  else if (!color && f.rarity >= 2) {
    // No mask given for the picture: rare cards get holo across it.
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  // Shade the foot and the head so the words read. On the mask it fades the holo out the same way.
  const shade = color ? f.colors[0] : "#000000";
  const foot = ctx.createLinearGradient(0, h * 0.46, 0, h * 0.8);
  foot.addColorStop(0, "rgba(0,0,0,0)");
  foot.addColorStop(1, shade);
  ctx.fillStyle = foot;
  ctx.globalAlpha = 0.96;
  ctx.fillRect(0, h * 0.46, w, h * 0.54);
  const head = ctx.createLinearGradient(0, 0, 0, h * 0.16);
  head.addColorStop(0, shade);
  head.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = head;
  ctx.globalAlpha = 0.7;
  ctx.fillRect(0, 0, w, h * 0.16);
  ctx.globalAlpha = 1;

  // Stamped border: one strong line and a hairline inside it.
  const foil = S(f.foil, "foil");
  ctx.strokeStyle = foil;
  ctx.lineWidth = w * 0.009;
  roundRect(ctx, w * 0.04, w * 0.04, w * 0.92, h - w * 0.08, w * 0.028);
  ctx.stroke();
  ctx.strokeStyle = S(f.foil, "metal");
  ctx.lineWidth = w * 0.0025;
  roundRect(ctx, w * 0.058, w * 0.058, w * 0.884, h - w * 0.116, w * 0.018);
  ctx.stroke();

  // Head: number, logo, rarity.
  const flat = S(f.foil, "metal");
  ctx.fillStyle = flat;
  const headY = h * 0.082;
  if (c.number) tracked(ctx, c.number, w * 0.09, headY, w * 0.032, 600, f.font, 0.2, "left", w * 0.3);
  if (c.rarity) {
    tracked(ctx, c.rarity, w * 0.91, headY, w * 0.032, 600, f.font, 0.2, "right", w * 0.3);
    pips(ctx, w * 0.91, headY + w * 0.045, w * 0.017, f.rarity + 1, "right");
  }
  if (c.logo) drawLogo(ctx, c.logo, w / 2, headY + w * 0.01, w * 0.085, flat);

  // Foot: kicker, title, facts, text.
  const facts = (c.facts ?? []).slice(0, 3);
  let y = h * (facts.length || c.text ? 0.7 : 0.8);
  if (c.kicker) {
    ctx.fillStyle = S(f.ink);
    ctx.globalAlpha = 0.8;
    tracked(ctx, c.kicker, w / 2, y - w * 0.085, w * 0.03, 600, f.font, 0.28, "center", w * 0.8);
    ctx.globalAlpha = 1;
  }
  if (c.title) {
    ctx.fillStyle = foil;
    tracked(ctx, c.title, w / 2, y, w * 0.1, 800, f.font, 0.09, "center", w * 0.82);
  }
  y += w * 0.085;
  ctx.fillStyle = flat;
  ctx.fillRect(w * 0.09, y, w * 0.82, Math.max(1, h * 0.0016));
  if (facts.length) {
    y += w * 0.07;
    const col = (w * 0.82) / facts.length;
    facts.forEach((fact, i) => {
      const cx = w * 0.09 + col * (i + 0.5);
      ctx.fillStyle = flat;
      tracked(ctx, fact.value, cx, y, w * 0.05, 700, f.font, 0.06, "center", col * 0.9);
      ctx.fillStyle = S(f.ink);
      ctx.globalAlpha = 0.65;
      tracked(ctx, fact.label, cx, y + w * 0.05, w * 0.024, 600, f.font, 0.24, "center", col * 0.9);
      ctx.globalAlpha = 1;
    });
    y += w * 0.075;
  }
  if (c.text) {
    ctx.fillStyle = S(f.ink);
    ctx.globalAlpha = 0.82;
    ctx.font = `500 ${w * 0.03}px ${f.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    wrap(ctx, c.text, w / 2, y + w * 0.055, w * 0.78, w * 0.043, 2);
    ctx.globalAlpha = 1;
  }
};

const flagshipBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const color = f.layer === "color";
  const S = f.surface;
  if (color) {
    const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
    g.addColorStop(0, f.colors[1]);
    g.addColorStop(1, f.colors[0]);
    ctx.fillStyle = g;
  } else ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  const reach = Math.hypot(w, h);
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const wide = i % 4 === 0;
    ctx.globalAlpha = wide ? 0.5 : 0.22;
    ctx.strokeStyle = S(wide ? f.colors[3] : f.colors[2], wide ? "holo" : "print");
    ctx.lineWidth = w * (wide ? 0.006 : 0.0025);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * w * 0.2, cy + Math.sin(a) * w * 0.2);
    ctx.lineTo(cx + Math.cos(a) * reach, cy + Math.sin(a) * reach);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const foil = S(f.foil, "foil");
  ctx.strokeStyle = foil;
  ctx.lineWidth = w * 0.009;
  roundRect(ctx, w * 0.04, w * 0.04, w * 0.92, h - w * 0.08, w * 0.028);
  ctx.stroke();
  if (color) {
    const g = ctx.createLinearGradient(cx, cy - w * 0.3, cx, cy + w * 0.3);
    g.addColorStop(0, f.colors[0]);
    g.addColorStop(1, f.colors[1]);
    ctx.fillStyle = g;
  } else ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = w * 0.011;
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.27, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = w * 0.003;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r1 = w * (i % 6 === 0 ? 0.322 : 0.307);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * w * 0.292, cy + Math.sin(a) * w * 0.292);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  if (c.logo) drawLogo(ctx, c.logo, cx, cy, w * 0.3, foil);
};

/** Dark foil with stamped metal. The look the pack started with. */
export const flagship: Theme = {
  name: "flagship",
  colors: ["#0b0b10", "#2b2838", "#c9a45c", "#f1dfae"],
  ink: "#f3ead7",
  foil: "#e9c877",
  fontFamily: DEFAULT_FONT,
  pack: { pattern: "rays", finish: "metal" },
  card: {
    finish: { metal: 0.14, holo: 0, coat: 1, rough: 0.16 },
    holoPattern: "rays",
    texture: "none",
    corner: 0.045,
    byRarity: { rare: { holoPattern: "lines" }, epic: { holoPattern: "ice" }, legendary: { holoPattern: "ice", finish: { metal: 0.22, holo: 0.22, coat: 1, rough: 0.14 } } },
  },
  frame: flagshipFrame,
  back: flagshipBack,
};

// ---------------------------------------------------------------- Classic trading card

const CLASSIC_FONT = '"Avenir Next", "Trebuchet MS", "Segoe UI", system-ui, sans-serif';

const classicFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const color = f.layer === "color";
  const S = f.surface;
  const [border, panel, accent, paper] = f.colors;
  const m = w * 0.055;

  // Coloured border. Epic and legendary cards get holo across the whole border.
  if (color) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, border);
    g.addColorStop(0.5, panel);
    g.addColorStop(1, border);
    ctx.fillStyle = g;
  } else ctx.fillStyle = f.rarity >= 3 ? "#006600" : "#000";
  ctx.fillRect(0, 0, w, h);

  // Inner panel, raised a little from the border.
  ctx.fillStyle = S(panel);
  roundRect(ctx, m, m, w - m * 2, h - m * 2, w * 0.03);
  ctx.fill();
  ctx.strokeStyle = S(f.foil, "foil");
  ctx.lineWidth = w * 0.008;
  ctx.stroke();

  // Name bar.
  const barY = m + w * 0.02;
  const barH = h * 0.075;
  ctx.fillStyle = S(paper);
  roundRect(ctx, m + w * 0.02, barY, w - m * 2 - w * 0.04, barH, barH * 0.35);
  ctx.fill();
  ctx.fillStyle = S(f.ink);
  ctx.textBaseline = "middle";
  if (c.title) {
    let fs = w * 0.058;
    ctx.textAlign = "left";
    for (let i = 0; i < 8; i++) {
      ctx.font = `800 ${fs}px ${f.font}`;
      if (ctx.measureText(c.title).width <= w * 0.56) break;
      fs *= 0.92;
    }
    ctx.fillText(c.title, m + w * 0.05, barY + barH / 2 + fs * 0.04);
  }
  if (c.number) {
    ctx.font = `700 ${w * 0.034}px ${f.font}`;
    ctx.textAlign = "right";
    ctx.globalAlpha = 0.7;
    ctx.fillText(c.number, w - m - w * 0.05, barY + barH / 2 + w * 0.003);
    ctx.globalAlpha = 1;
  }

  // Picture window.
  const px = m + w * 0.035;
  const py = barY + barH + w * 0.025;
  const pw = w - px * 2;
  const ph = h * 0.4;
  ctx.save();
  roundRect(ctx, px, py, pw, ph, w * 0.012);
  ctx.clip();
  if (color) {
    const g = ctx.createLinearGradient(px, py, px + pw, py + ph);
    g.addColorStop(0, accent);
    g.addColorStop(1, border);
    ctx.fillStyle = g;
  } else ctx.fillStyle = !f.art && f.rarity >= 2 ? "#007700" : "#000";
  ctx.fillRect(px, py, pw, ph);
  if (f.art) cover(ctx, f.art, px, py, pw, ph);
  ctx.restore();
  ctx.strokeStyle = S(f.foil, "foil");
  ctx.lineWidth = w * 0.01;
  roundRect(ctx, px, py, pw, ph, w * 0.012);
  ctx.stroke();

  // Type line: kicker on the left, rarity marks on the right.
  const ty = py + ph + w * 0.02;
  const th = h * 0.05;
  ctx.fillStyle = S(accent);
  roundRect(ctx, px, ty, pw, th, th / 2);
  ctx.fill();
  ctx.fillStyle = S(paper);
  ctx.font = `700 ${w * 0.034}px ${f.font}`;
  ctx.textAlign = "left";
  if (c.kicker) ctx.fillText(c.kicker, px + w * 0.035, ty + th / 2 + w * 0.003);
  ctx.fillStyle = S(paper, f.rarity >= 2 ? "metal" : "print");
  pips(ctx, px + pw - w * 0.04, ty + th / 2, w * 0.022, f.rarity + 1, "right");

  // Text box: facts as rows with a dotted leader, then the sentence.
  const by = ty + th + w * 0.02;
  const bh = h - m - w * 0.075 - by;
  ctx.fillStyle = S(paper);
  roundRect(ctx, px, by, pw, bh, w * 0.02);
  ctx.fill();
  const facts = (c.facts ?? []).slice(0, 3);
  let y = by + w * 0.062;
  facts.forEach((fact) => {
    ctx.fillStyle = S(f.ink);
    ctx.font = `600 ${w * 0.041}px ${f.font}`;
    ctx.textAlign = "left";
    ctx.globalAlpha = 0.72;
    ctx.fillText(fact.label, px + w * 0.035, y);
    const lw = ctx.measureText(fact.label).width;
    ctx.globalAlpha = 1;
    ctx.font = `800 ${w * 0.046}px ${f.font}`;
    ctx.textAlign = "right";
    ctx.fillText(fact.value, px + pw - w * 0.035, y);
    const vw = ctx.measureText(fact.value).width;
    ctx.globalAlpha = 0.3;
    for (let dx = px + w * 0.05 + lw; dx < px + pw - w * 0.05 - vw; dx += w * 0.014) ctx.fillRect(dx, y + w * 0.008, w * 0.004, w * 0.004);
    ctx.globalAlpha = 1;
    y += w * 0.064;
  });
  if (c.text) {
    ctx.fillStyle = S(f.ink);
    ctx.globalAlpha = 0.85;
    ctx.font = `italic 500 ${w * 0.037}px ${f.font}`;
    ctx.textAlign = "left";
    wrap(ctx, c.text, px + w * 0.035, y + w * 0.008, pw - w * 0.07, w * 0.05, facts.length > 2 ? 2 : 3);
    ctx.globalAlpha = 1;
  }

  // Footer on the border: rarity in words, small logo.
  ctx.fillStyle = S(f.ink);
  ctx.globalAlpha = 0.75;
  ctx.font = `700 ${w * 0.026}px ${f.font}`;
  ctx.textAlign = "left";
  if (c.rarity) ctx.fillText(c.rarity.toUpperCase(), px, h - m - w * 0.036);
  ctx.globalAlpha = 1;
  if (c.logo) drawLogo(ctx, c.logo, w - px - w * 0.02, h - m - w * 0.036, w * 0.05, S(f.ink));
};

const classicBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const color = f.layer === "color";
  const S = f.surface;
  const [border, panel, accent, paper] = f.colors;
  const m = w * 0.055;
  ctx.fillStyle = S(border);
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  roundRect(ctx, m, m, w - m * 2, h - m * 2, w * 0.03);
  ctx.clip();
  ctx.fillStyle = S(accent);
  ctx.fillRect(0, 0, w, h);
  // Lattice of fine lines, holo.
  ctx.strokeStyle = S(panel, "holo");
  ctx.globalAlpha = color ? 0.45 : 0.8;
  ctx.lineWidth = w * 0.006;
  for (let i = -20; i < 40; i++) {
    for (const dir of [1, -1]) {
      ctx.beginPath();
      ctx.moveTo(i * w * 0.09, dir > 0 ? 0 : h);
      ctx.lineTo(i * w * 0.09 + h * 0.6, dir > 0 ? h : 0);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = S(f.foil, "foil");
  ctx.lineWidth = w * 0.008;
  roundRect(ctx, m, m, w - m * 2, h - m * 2, w * 0.03);
  ctx.stroke();
  // Medallion.
  ctx.fillStyle = S(paper);
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, w * 0.27, w * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = w * 0.014;
  ctx.stroke();
  ctx.strokeStyle = S(border);
  ctx.lineWidth = w * 0.01;
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, w * 0.235, w * 0.235, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h / 2, w * 0.28, S(f.ink));
};

/**
 * The feel of the collectible cards people grew up with: a bright border, a framed
 * picture, a name bar, facts and a rarity mark. Its own layout, not any real game's.
 */
export const classic: Theme = {
  name: "classic",
  colors: ["#f2b705", "#ffe08a", "#d9480f", "#fff8e6"],
  ink: "#1d1a16",
  foil: "#fff1b8",
  fontFamily: CLASSIC_FONT,
  pack: { pattern: "rays", finish: "gloss", colors: ["#b93207", "#f2640c", "#f2b705", "#ffe08a"], ink: "#fff8e6", foil: "#ffe9a8" },
  card: {
    finish: { metal: 0.04, holo: 0, coat: 0.9, rough: 0.22 },
    holoPattern: "dots",
    texture: "linen",
    edge: "#f4efe2",
    corner: 0.05,
    byRarity: { rare: { holoPattern: "dots" }, epic: { holoPattern: "ice" }, legendary: { holoPattern: "ice" } },
  },
  frame: classicFrame,
  back: classicBack,
};
