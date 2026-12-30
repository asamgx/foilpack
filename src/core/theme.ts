import { LIGHT_COLORS, LIGHT_FOIL, LIGHT_INK } from "./scheme";
import { DEFAULT_FONT, cover, drawLogo, tracked } from "./art";

export { cover };
import type { PackDesign, PackFinish, PackLogo } from "./types";

/**
 * A theme is one plain object that gives a pack and its cards a matching style.
 * Pass the object itself (`theme={flagship}`), so a bundler ships only the themes you import.
 * (The prop is not called `style` because in React that name belongs to CSS.)
 */

/** The words and picture that go on a card. The theme decides where they sit. */
export interface CardContent {
  /** The card's name. */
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
  /** A small mark, as SVG path data. */
  logo?: PackLogo;
}

/** What a frame is handed when it draws one layer of a card face. */
export interface FrameInfo {
  /** Width of the canvas being drawn on, in pixels. */
  width: number;
  /** Height of the canvas being drawn on, in pixels. */
  height: number;
  /** "color" is the print. "mask" says what the surface is made of (see `surface`). */
  layer: "color" | "mask";
  /** The theme's four colours, with CSS variables resolved. */
  colors: [string, string, string, string];
  /** The colour of small printed text, resolved. */
  ink: string;
  /** The colour of stamped metal, resolved. */
  foil: string;
  /** The theme's font family for titles. */
  font: string;
  /** The font for small technical text: numbers, codes. */
  mono: string;
  /** The card's words. */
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

/** Draws one layer of a card face. It is called once for the colours and once for the mask. */
export type FrameDraw = (ctx: CanvasRenderingContext2D, f: FrameInfo) => void;

/** How a theme finishes its cards. */
export interface CardLook {
  /** A named finish, or the four numbers behind one. */
  finish?: PackFinish | { metal?: number; holo?: number; coat?: number; rough?: number };
  /** The shape of the rainbow patches. */
  holoPattern?: "plain" | "ice" | "lines" | "dots";
  /** A fine texture on the surface. */
  texture?: "none" | "linen" | "brushed" | "etched";
  /** How deep `texture` is pressed in. A multiplier: 0 to 3, default 1. */
  textureDepth?: number;
  /** Colour of the card's cut edge. Default: the theme's foil colour. */
  edge?: string;
  /** Corner radius, as a share of the card's width. */
  corner?: number;
  /** Colour of the light behind a card on a stage, where its `glow` is above 0. Default: one for each rarity. */
  glowColor?: string;
}

/** A matching look for a pack and its cards. Make your own from an existing one with `defineTheme`. */
export interface Theme {
  /** A short name. Themes are told apart by it, so keep it unique. */
  name: string;
  /** Four colours. The first is the ground; what the others are used for is up to the theme's frame. */
  colors: string[];
  /** Colour of small printed text. */
  ink: string;
  /** Colour of stamped metal. */
  foil: string;
  /** CSS font-family for titles. */
  fontFamily?: string;
  /** Font for numbers and codes. */
  monoFamily?: string;
  /** Defaults for the pack. Anything in the pack's own `design` wins. */
  pack: Partial<PackDesign>;
  /** Defaults for every card, then extra settings by rarity. */
  card: CardLook & { byRarity?: Record<string, CardLook> };
  /** Draws a card front from its content. */
  frame: FrameDraw;
  /** Draws the card back. */
  back: FrameDraw;
  /**
   * What changes on a light page. A theme without this looks the same everywhere.
   * Used when `scheme` is "light", or "auto" (the default) on a light page.
   */
  light?: ThemeLight;
}

/** The parts of a theme that may differ on a light page. */
export type ThemeLight = Partial<Pick<Theme, "colors" | "ink" | "foil">> & { pack?: Partial<PackDesign>; card?: Theme["card"] };

/** A copy of a theme with some parts replaced. `pack` and `card` are merged, not replaced whole. */
export function defineTheme(base: Theme, changes: Partial<Omit<Theme, "pack" | "card">> & { pack?: Partial<PackDesign>; card?: Theme["card"] }): Theme {
  const recoloured = changes.colors || changes.ink || changes.foil;
  const light = "light" in changes ? changes.light : recoloured ? undefined : base.light;
  return { ...base, ...changes, pack: { ...base.pack, ...changes.pack }, card: { ...base.card, ...changes.card }, light };
}

/** The rarity names a card's content may use, from most to least common. */
export const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"];
/** A rarity name as a number from 0 (common) to 4 (legendary). A name it does not know is 0. */
export const rarityLevel = (r?: string) => Math.max(0, RARITIES.indexOf((r ?? "common").toLowerCase()));

const MASK = { print: "#000000", metal: "#ff0000", foil: "#ff00ff", holo: "#00ff00", raised: "#0000ff" } as const;
/** For a frame's own helpers: gives the function that returns a colour on the colour layer and the matching mask colour on the mask layer. */
export const surfaceFor =
  (layer: "color" | "mask"): FrameInfo["surface"] =>
  (color, kind = "print") =>
    layer === "color" ? color : MASK[kind];

/** Adds a rounded rectangle to the current path. */
export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Draws text wrapped to a width, on at most `maxLines` lines. The last line ends with an ellipsis if text is left over. */
export function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines: number) {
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
export function pips(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, count: number, align: "left" | "right") {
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

/** What a built-in frame measures its type and margins by: the card's width, or less when the card is too short for that. */
export const unit = (f: FrameInfo) => Math.min(f.width, (f.height + 0.5) / 1.4);

function ground(ctx: CanvasRenderingContext2D, f: FrameInfo) {
  const { width: w, height: h } = f;
  ctx.fillStyle = f.surface(f.colors[0]);
  ctx.fillRect(0, 0, w, h);
  if (f.layer !== "color") return;
  const tone = ctx.createLinearGradient(0, 0, 0, h);
  tone.addColorStop(0, "rgba(255,255,255,.045)");
  tone.addColorStop(1, "rgba(0,0,0,.16)");
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, w, h);
}

function strip(ctx: CanvasRenderingContext2D, f: FrameInfo, cx: number, cy: number, s: number) {
  const patches: [string, "print" | "metal"][] = [...f.colors.map((c): [string, "print"] => [c, "print"]), [f.foil, "metal"]];
  const x0 = cx - (patches.length * s) / 2;
  patches.forEach(([c, kind], i) => {
    ctx.fillStyle = f.surface(c, kind);
    ctx.fillRect(x0 + i * s, cy - s / 2, s, s);
  });
  if (f.layer !== "color") return;
  ctx.strokeStyle = f.ink;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = Math.max(1, f.width * 0.0018);
  ctx.strokeRect(x0, cy - s / 2, patches.length * s, s);
  ctx.globalAlpha = 1;
}

function hairline(ctx: CanvasRenderingContext2D, f: FrameInfo) {
  if (f.layer !== "color") return;
  const { width: w, height: h } = f;
  const u = unit(f);
  ctx.strokeStyle = f.ink;
  ctx.globalAlpha = 0.26;
  ctx.lineWidth = Math.max(1, u * 0.0025);
  roundRect(ctx, u * 0.045, u * 0.045, w - u * 0.09, h - u * 0.09, u * 0.02);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

const flagshipFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const u = unit(f);
  const color = f.layer === "color";
  const S = f.surface;
  ground(ctx, f);

  if (f.art) cover(ctx, f.art, 0, 0, w, h);
  else if (!color && f.rarity >= 2) {
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  const shade = color ? f.colors[0] : "#000000";
  const foot = ctx.createLinearGradient(0, h * 0.56, 0, h * 0.74);
  foot.addColorStop(0, "rgba(0,0,0,0)");
  foot.addColorStop(1, shade);
  ctx.fillStyle = foot;
  ctx.fillRect(0, h * 0.56, w, h * 0.44);
  const head = ctx.createLinearGradient(0, 0, 0, h * 0.14);
  head.addColorStop(0, shade);
  head.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = head;
  ctx.fillRect(0, 0, w, h * 0.14);
  ctx.globalAlpha = 1;
  hairline(ctx, f);

  const x0 = u * 0.09;
  const x1 = w - u * 0.09;
  const headY = u * 0.105;
  ctx.fillStyle = S(f.ink);
  ctx.globalAlpha = color ? 0.82 : 1;
  if (c.number) tracked(ctx, c.number, x0, headY, u * 0.03, 500, f.mono, 0.02, "left", u * 0.3, false);
  if (c.rarity) tracked(ctx, c.rarity[0].toUpperCase() + c.rarity.slice(1), x1, headY, u * 0.03, 500, f.font, 0.01, "right", u * 0.3, false);
  ctx.globalAlpha = 1;
  strip(ctx, f, w / 2, headY, u * 0.022);

  const facts = (c.facts ?? []).slice(0, 3);
  let y = h * (facts.length && c.text ? 0.775 : facts.length || c.text ? 0.815 : 0.87);
  if (c.kicker) {
    ctx.fillStyle = S(f.ink);
    ctx.globalAlpha = color ? 0.7 : 1;
    tracked(ctx, c.kicker, x0, y - u * 0.078, u * 0.03, 500, f.font, 0.01, "left", w - u * 0.18, false);
    ctx.globalAlpha = 1;
  }
  if (c.title) {
    ctx.fillStyle = S(f.foil, "foil");
    tracked(ctx, c.title, x0, y, u * 0.092, 600, f.font, 0.005, "left", w - u * 0.18, false);
  }
  if (facts.length) {
    y += u * 0.105;
    const col = (u * 0.82) / 3;
    facts.forEach((fact, i) => {
      ctx.fillStyle = S(f.ink);
      tracked(ctx, fact.value, x0 + col * i, y, u * 0.042, 500, f.mono, 0, "left", col * 0.92, false);
      ctx.globalAlpha = color ? 0.6 : 1;
      tracked(ctx, fact.label, x0 + col * i, y + u * 0.044, u * 0.026, 500, f.font, 0.01, "left", col * 0.92, false);
      ctx.globalAlpha = 1;
    });
    y += u * 0.044;
  }
  if (c.text) {
    ctx.fillStyle = S(f.ink);
    ctx.globalAlpha = color ? 0.78 : 1;
    ctx.font = `400 ${u * 0.031}px ${f.font}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    wrap(ctx, c.text, x0, y + u * 0.07, w - u * 0.18, u * 0.044, facts.length ? 1 : 2);
    ctx.globalAlpha = 1;
  }
};

const flagshipBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const u = unit(f);
  ground(ctx, f);
  hairline(ctx, f);
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h * 0.46, u * 0.44, f.surface(f.foil, "foil"));
  strip(ctx, f, w / 2, h - u * 0.16, u * 0.03);
};

/** One ink colour, the picture, quiet type and a single piece of stamped metal. */
export const flagship: Theme = {
  name: "flagship",
  colors: ["#111015", "#39364a", "#c9a45c", "#efe4c8"],
  ink: "#ece6d8",
  foil: "#e9c877",
  fontFamily: DEFAULT_FONT,
  light: { colors: LIGHT_COLORS, ink: LIGHT_INK, foil: LIGHT_FOIL, pack: { finish: "satin" } },
  pack: { pattern: "plain", finish: "metal" },
  card: {
    finish: { metal: 0.1, holo: 0, coat: 1, rough: 0.16 },
    holoPattern: "lines",
    texture: "none",
    corner: 0.045,
    byRarity: { epic: { holoPattern: "ice" }, legendary: { holoPattern: "plain", finish: { metal: 0.22, holo: 0.22, coat: 1, rough: 0.14 } } },
  },
  frame: flagshipFrame,
  back: flagshipBack,
};

const CLASSIC_FONT = '"Avenir Next", "Trebuchet MS", "Segoe UI", system-ui, sans-serif';

const classicFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const u = unit(f);
  const color = f.layer === "color";
  const S = f.surface;
  const [border, panel, accent, paper] = f.colors;
  const m = u * 0.055;

  if (color) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, border);
    g.addColorStop(0.5, panel);
    g.addColorStop(1, border);
    ctx.fillStyle = g;
  } else ctx.fillStyle = f.rarity >= 3 ? "#006600" : "#000";
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = S(panel);
  roundRect(ctx, m, m, w - m * 2, h - m * 2, u * 0.03);
  ctx.fill();
  ctx.strokeStyle = S(f.foil, "foil");
  ctx.lineWidth = u * 0.008;
  ctx.stroke();

  const barY = m + u * 0.02;
  const barH = h * 0.075;
  ctx.fillStyle = S(paper);
  roundRect(ctx, m + u * 0.02, barY, w - m * 2 - u * 0.04, barH, barH * 0.35);
  ctx.fill();
  ctx.fillStyle = S(f.ink);
  ctx.textBaseline = "middle";
  if (c.title) {
    let fs = u * 0.058;
    ctx.textAlign = "left";
    for (let i = 0; i < 8; i++) {
      ctx.font = `800 ${fs}px ${f.font}`;
      if (ctx.measureText(c.title).width <= w - u * 0.44) break;
      fs *= 0.92;
    }
    ctx.fillText(c.title, m + u * 0.05, barY + barH / 2 + fs * 0.04);
  }
  if (c.number) {
    ctx.font = `700 ${u * 0.034}px ${f.font}`;
    ctx.textAlign = "right";
    ctx.globalAlpha = 0.7;
    ctx.fillText(c.number, w - m - u * 0.05, barY + barH / 2 + u * 0.003);
    ctx.globalAlpha = 1;
  }

  const px = m + u * 0.035;
  const py = barY + barH + u * 0.025;
  const pw = w - px * 2;
  const ph = h * 0.4;
  ctx.save();
  roundRect(ctx, px, py, pw, ph, u * 0.012);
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
  ctx.lineWidth = u * 0.01;
  roundRect(ctx, px, py, pw, ph, u * 0.012);
  ctx.stroke();

  const ty = py + ph + u * 0.02;
  const th = h * 0.05;
  ctx.fillStyle = S(accent);
  roundRect(ctx, px, ty, pw, th, th / 2);
  ctx.fill();
  ctx.fillStyle = S(paper);
  ctx.font = `700 ${u * 0.034}px ${f.font}`;
  ctx.textAlign = "left";
  if (c.kicker) ctx.fillText(c.kicker, px + u * 0.035, ty + th / 2 + u * 0.003);
  ctx.fillStyle = S(paper, f.rarity >= 2 ? "metal" : "print");
  pips(ctx, px + pw - u * 0.04, ty + th / 2, u * 0.022, f.rarity + 1, "right");

  const by = ty + th + u * 0.02;
  const bh = h - m - u * 0.075 - by;
  ctx.fillStyle = S(paper);
  roundRect(ctx, px, by, pw, bh, u * 0.02);
  ctx.fill();
  const facts = (c.facts ?? []).slice(0, 3);
  let y = by + u * 0.062;
  facts.forEach((fact) => {
    ctx.fillStyle = S(f.ink);
    ctx.font = `600 ${u * 0.041}px ${f.font}`;
    ctx.textAlign = "left";
    ctx.globalAlpha = 0.72;
    ctx.fillText(fact.label, px + u * 0.035, y);
    const lw = ctx.measureText(fact.label).width;
    ctx.globalAlpha = 1;
    ctx.font = `800 ${u * 0.046}px ${f.font}`;
    ctx.textAlign = "right";
    ctx.fillText(fact.value, px + pw - u * 0.035, y);
    const vw = ctx.measureText(fact.value).width;
    ctx.globalAlpha = 0.3;
    for (let dx = px + u * 0.05 + lw; dx < px + pw - u * 0.05 - vw; dx += u * 0.014) ctx.fillRect(dx, y + u * 0.008, u * 0.004, u * 0.004);
    ctx.globalAlpha = 1;
    y += u * 0.064;
  });
  if (c.text) {
    ctx.fillStyle = S(f.ink);
    ctx.globalAlpha = 0.85;
    ctx.font = `italic 500 ${u * 0.037}px ${f.font}`;
    ctx.textAlign = "left";
    wrap(ctx, c.text, px + u * 0.035, y + u * 0.008, pw - u * 0.07, u * 0.05, facts.length > 2 ? 2 : 3);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = S(f.ink);
  ctx.globalAlpha = 0.75;
  ctx.font = `700 ${u * 0.026}px ${f.font}`;
  ctx.textAlign = "left";
  if (c.rarity) ctx.fillText(c.rarity.toUpperCase(), px, h - m - u * 0.036);
  ctx.globalAlpha = 1;
  if (c.logo) drawLogo(ctx, c.logo, w - px - u * 0.02, h - m - u * 0.036, u * 0.05, S(f.ink));
};

const classicBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const u = unit(f);
  const color = f.layer === "color";
  const S = f.surface;
  const [border, panel, accent, paper] = f.colors;
  const m = u * 0.055;
  ctx.fillStyle = S(border);
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  roundRect(ctx, m, m, w - m * 2, h - m * 2, u * 0.03);
  ctx.clip();
  ctx.fillStyle = S(accent);
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = S(panel, "holo");
  ctx.globalAlpha = color ? 0.45 : 0.8;
  ctx.lineWidth = u * 0.006;
  for (let i = -20; i < 40; i++) {
    for (const dir of [1, -1]) {
      ctx.beginPath();
      ctx.moveTo(i * u * 0.09, dir > 0 ? 0 : h);
      ctx.lineTo(i * u * 0.09 + h * 0.6, dir > 0 ? h : 0);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = S(f.foil, "foil");
  ctx.lineWidth = u * 0.008;
  roundRect(ctx, m, m, w - m * 2, h - m * 2, u * 0.03);
  ctx.stroke();
  ctx.fillStyle = S(paper);
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, u * 0.27, u * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = u * 0.014;
  ctx.stroke();
  ctx.strokeStyle = S(border);
  ctx.lineWidth = u * 0.01;
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, u * 0.235, u * 0.235, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h / 2, u * 0.28, S(f.ink));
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
  pack: { pattern: "band", finish: "gloss", colors: ["#b93207", "#f2640c", "#f2b705", "#ffe08a"], ink: "#fff8e6", foil: "#ffe9a8" },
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
