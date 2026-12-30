import { cover, drawLogo, tracked } from "./art";
import { unit, wrap, type FrameDraw, type FrameInfo, type Theme } from "./theme";
import type { PackArtInfo } from "./types";

const FONT = '"Martian Mono Variable", "Martian Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace';

type Ctx = CanvasRenderingContext2D;

function dots(ctx: Ctx, w: number, cx: number, cy: number, reach: number, columns: number, ink: (band: number) => string) {
  const step = w / columns, down = step * 0.866, rows = Math.ceil(reach / down);
  for (let j = -rows; j <= rows; j++)
    for (let i = -columns; i <= columns; i++) {
      const x = (i + (j % 2 ? 0.5 : 0)) * step, y = j * down;
      const r = step * 0.56 * (1 - Math.hypot(x, y) / reach);
      if (r < step * 0.05) continue;
      ctx.fillStyle = ink(Math.min(3, Math.max(0, Math.floor(((x + y) / reach / 1.7 + 0.5) * 4))));
      ctx.beginPath();
      ctx.arc(cx + x, cy + y, r, 0, Math.PI * 2);
      ctx.fill();
    }
}

function heavy(ctx: Ctx, text: string, x: number, bottom: number, wide: number, most: number, font: string, lines: number) {
  const words = text.trim().split(/\s+/);
  const rows = lines > 1 && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [words.join(" ")];
  ctx.font = `800 100px ${font}`;
  const size = Math.min(most, (wide / Math.max(...rows.map((r) => ctx.measureText(r).width))) * 100);
  ctx.font = `800 ${size}px ${font}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  rows.forEach((r, i) => ctx.fillText(r, x, bottom - (rows.length - 1 - i) * size * 1.04));
  return bottom - (rows.length - 1) * size * 1.04 - size * 0.8;
}

function halftonePack(ctx: Ctx, info: PackArtInfo) {
  const { width: w, height: h, crimp, layer, design: d, ink, foil } = info;
  const [ground, ...rest] = info.colors;
  const inks = [...rest, foil];
  const color = layer === "color";
  const paint = (c: string, m: string) => (color ? c : m);
  const font = d.fontFamily ?? FONT;
  const u = Math.min(w, h / 1.4), m = w * 0.08;
  ctx.fillStyle = paint(ground, "#000");
  ctx.fillRect(0, 0, w, h);
  dots(ctx, w, w / 2, h * 0.42, Math.min(w * 0.62, h * 0.36), 15, (band) => paint(inks[band], "#00b000"));
  if (d.logo) {
    const at = [w / 2, h * 0.42, w * 0.24] as const;
    ctx.fillStyle = paint(ground, "#000");
    ctx.beginPath();
    ctx.arc(at[0], at[1], w * 0.21, 0, Math.PI * 2);
    ctx.fill();
    drawLogo(ctx, d.logo, ...at, paint(ink, "#0000ff"));
  }
  const small = u * 0.032, foot = h - crimp - u * 0.075;
  ctx.fillStyle = paint(ink, "#000");
  if (d.kicker) tracked(ctx, d.kicker, m, crimp + u * 0.075, small, 600, font, 0, "left", w * 0.5, false);
  if (d.edition) tracked(ctx, d.edition, w - m, crimp + u * 0.075, small, 600, font, 0, "right", w * 0.3, false);
  if (d.smallPrint) tracked(ctx, d.smallPrint, m, foot, small, 600, font, 0, "left", d.note ? w * 0.4 : w - m * 2, false);
  if (d.note) tracked(ctx, d.note, w - m, foot, small, 600, font, 0, "right", w * 0.4, false);
  ctx.fillStyle = paint(ink, "#0000ff");
  if (d.title) heavy(ctx, d.title, m, foot - u * (d.smallPrint || d.note ? 0.06 : 0), w - m * 2, u * 0.17, font, 2);
}

const inksOf = (f: FrameInfo) => [f.colors[1], f.colors[2], f.colors[3], f.foil];

const halftoneFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const u = unit(f), m = u * 0.075, inks = inksOf(f);
  ctx.fillStyle = f.surface(f.colors[0]);
  ctx.fillRect(0, 0, w, h);

  const end = h - u * 0.56, step = w / 22;
  if (f.hasArt) {
    if (f.art || f.layer === "mask") {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, Math.max(0, end - step * 3));
      for (let j = 0; j < 9; j++)
        for (let i = 0; i < 24; i++) {
          const x = (i + (j % 2 ? 0.5 : 0)) * step, y = end - step * 3 + j * step * 0.866, r = step * 0.74 * (1 - j / 9);
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, Math.PI * 2);
        }
      ctx.clip();
      if (f.art) cover(ctx, f.art, 0, 0, w, end + step * 5);
      else if (f.rarity >= 2) {
        ctx.fillStyle = "#006600";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    }
  } else dots(ctx, w, w / 2, Math.max(end * 0.5, u * 0.2) + u * 0.06, Math.max(u * 0.2, Math.min(w * 0.56, end * 0.62)), 17, (band) => f.surface(inks[band], f.rarity >= 2 ? "holo" : "print"));

  const small = u * 0.032, ink = f.surface(f.ink), top = u * 0.085;
  const chip = (text: string, align: "left" | "right") => {
    ctx.font = `700 ${small}px ${f.font}`;
    const wide = Math.min(w * 0.42, ctx.measureText(text).width) + small * 1.3;
    ctx.fillStyle = f.surface(f.colors[0]);
    ctx.fillRect(align === "left" ? m - small * 0.65 : w - m - wide + small * 0.65, top - small, wide, small * 2);
    ctx.fillStyle = ink;
    tracked(ctx, text, align === "left" ? m : w - m, top, small, 700, f.font, 0, align, w * 0.42, false);
  };
  if (c.kicker) chip(c.kicker, "left");
  if (c.number) chip(c.number, "right");

  for (let i = 0; i <= f.rarity; i++) {
    ctx.fillStyle = f.surface(inks[i % 4], f.rarity >= 2 ? "foil" : "print");
    ctx.beginPath();
    ctx.arc(m + u * 0.014 + i * u * 0.042, h - m, u * 0.014, 0, Math.PI * 2);
    ctx.fill();
  }
  if (c.logo) drawLogo(ctx, c.logo, w - m - u * 0.03, h - m, u * 0.06, ink);

  let y = h - m - u * 0.06;
  const facts = (c.facts ?? []).slice(0, 3);
  if (facts.length) {
    const col = (w - m * 2) / facts.length;
    facts.forEach((fact, i) => {
      ctx.fillStyle = ink;
      tracked(ctx, fact.value, m + col * i, y - u * 0.012, u * 0.046, 800, f.font, 0, "left", col * 0.92, false);
      tracked(ctx, fact.label, m + col * i, y - u * 0.058, u * 0.026, 500, f.font, 0, "left", col * 0.92, false);
    });
    y -= u * 0.1;
  }
  if (c.text) {
    ctx.fillStyle = ink;
    ctx.font = `500 ${u * 0.029}px ${f.font}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    wrap(ctx, c.text, m, y - u * 0.055, w - m * 2, u * 0.042, 2);
    y -= u * 0.1;
  }
  ctx.fillStyle = f.surface(f.ink, "raised");
  if (c.title) heavy(ctx, c.title, m, y - u * 0.02, w - m * 2, u * (facts.length && c.text ? 0.1 : 0.13), f.font, 2);
};

const halftoneBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f, inks = inksOf(f), least = Math.min(w, h);
  ctx.fillStyle = f.surface(f.colors[0]);
  ctx.fillRect(0, 0, w, h);
  dots(ctx, w, w / 2, h / 2, Math.max(w, h) * 0.58, 13, (band) => f.surface(inks[band], "holo"));
  if (!c.logo) return;
  ctx.fillStyle = f.surface(f.colors[0]);
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, least * 0.22, 0, Math.PI * 2);
  ctx.fill();
  drawLogo(ctx, c.logo, w / 2, h / 2, least * 0.24, f.surface(f.ink, "raised"));
};

/**
 * Halftone: pictures that break up into printed dots, four bright inks on black, heavy fixed-width lettering.
 * The inks are the last three colours and `foil`. Uses the Martian Mono font when the page has loaded it.
 */
export const halftone: Theme = {
  name: "halftone",
  colors: ["#000000", "#5b2be0", "#1296f0", "#f0386b"],
  ink: "#ffffff",
  foil: "#ff9f1c",
  fontFamily: FONT,
  monoFamily: FONT,
  light: { colors: ["#ffffff", "#5b2be0", "#1296f0", "#f0386b"], ink: "#000000", foil: "#ff9f1c" },
  pack: { finish: "gloss", glow: false, draw: halftonePack },
  card: {
    finish: { metal: 0, holo: 0, coat: 0.5, rough: 0.2 },
    holoPattern: "dots",
    texture: "none",
    edge: "#ffffff",
    corner: 0.04,
    byRarity: { legendary: { finish: { metal: 0.1, holo: 0.2, coat: 0.6, rough: 0.16 } } },
  },
  frame: halftoneFrame,
  back: halftoneBack,
};
