import { DEFAULT_FONT, cover, drawLogo, tracked } from "./art";
import { pips, wrap, type FrameDraw, type FrameInfo, type Theme } from "./theme";
import type { PackArtInfo } from "./types";

/**
 * The ticket style: a film wrapper printed like a cinema ticket. The print keeps its
 * colour everywhere (the "film" finish), the title is set as big as the pack allows,
 * and a torn-off stub carries who it is from. It began as the pack of another of the
 * author's projects and is offered here with its lettering made general.
 */

const HEAVY = 'Impact, Haettenschweiler, "Arial Narrow Bold", "Arial Black", sans-serif';

/** Sets a word as wide as `wide` allows, measured by its ink, and returns the height it took. */
function big(ctx: CanvasRenderingContext2D, text: string, cx: number, top: number, wide: number, font: string, fill: string, shadow: string | null, slant: number, draw = true) {
  ctx.font = `100px ${font}`;
  // Measured from the baseline the word is drawn on, whatever was set before.
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const m = ctx.measureText(text);
  const inkW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width || 1;
  const k = wide / inkW;
  const tall = 1.16;
  const rise = m.actualBoundingBoxAscent * k * tall;
  if (!draw) return rise;
  ctx.save();
  ctx.translate(cx - ((m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2) * k, top + rise);
  ctx.transform(1, 0, -slant, tall, 0, 0);
  ctx.font = `${100 * k}px ${font}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (shadow) {
    ctx.fillStyle = shadow;
    ctx.fillText(text, 0, wide * 0.011);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, 0, 0);
  ctx.restore();
  return rise;
}

/** The ground: a spot of light in the middle, and a projector's beam fanning out of it. */
function beam(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], ink: string, layer: string) {
  const color = layer === "color";
  if (color) {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.36, 0, w * 0.5, h * 0.4, h * 0.7);
    g.addColorStop(0, colors[1]);
    g.addColorStop(1, colors[0]);
    ctx.fillStyle = g;
  } else ctx.fillStyle = layer === "mask" ? "#000" : "transparent";
  ctx.fillRect(0, 0, w, h);
  if (layer === "text") return;
  ctx.save();
  ctx.translate(w / 2, h * 0.37);
  ctx.globalAlpha = color ? 0.09 : 1;
  ctx.fillStyle = color ? ink : "#003300";
  for (let i = 0; i < 40; i++) {
    ctx.rotate((Math.PI * 2) / 40);
    if (i % 2) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(h, -h * 0.038);
      ctx.lineTo(h, h * 0.038);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * The title as poster lines: capitals, so every line is one solid block with nothing
 * hanging below it. Two words or more are split over two lines; one word stays whole.
 */
function lines(title: string) {
  const caps = title.toUpperCase();
  if (caps.includes("\n")) return caps.split("\n").slice(0, 3);
  const words = caps.trim().split(/\s+/);
  if (words.length < 2) return [caps.trim()];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
}

function ticketPack(ctx: CanvasRenderingContext2D, info: PackArtInfo) {
  const { width: w, height: h, crimp, layer, design: d } = info;
  const color = layer === "color";
  const text = layer === "text";
  const u = w / 100;
  const paint = (c: string, m: string) => (text ? "transparent" : color ? c : m);
  const small = d.monoFamily ?? d.fontFamily ?? DEFAULT_FONT;
  const heavy = d.fontFamily ?? HEAVY;
  const slant = d.fontFamily ? 0 : 0.14;
  beam(ctx, w, h, info.colors, info.ink, layer);

  // The two sealed ends, in the foil colour.
  for (const y of [0, h - crimp]) {
    ctx.fillStyle = paint(info.foil, "#ff0000");
    ctx.fillRect(0, y, w, crimp);
    ctx.fillStyle = paint("rgba(0,0,0,.26)", "#000");
    ctx.fillRect(0, y ? y : crimp - u * 0.6, w, u * 0.6);
  }

  // Small words under the top end. On the text layer too, so they stay readable over the light.
  const top = crimp + h * 0.105;
  ctx.fillStyle = text ? info.ink : paint(info.ink, "#000");
  if (d.kicker) tracked(ctx, d.kicker, u * 9, top - u * 1.2, u * 3.5, 700, small, 0.03, "left", w * 0.5, false);
  if (d.edition) tracked(ctx, d.edition, w - u * 9, top - u * 1.2, u * 3.5, 700, small, 0.03, "right", w * 0.3, false);

  // The stub: who it is from, on white paper with a notch each side.
  const hasStub = Boolean(d.smallPrint || d.note);
  const y1 = h - crimp - h * 0.04;
  const y0 = hasStub ? h * 0.665 : y1;
  // The title, as big as it goes in the room between the top line and the stub.
  if (d.title) {
    const rows = lines(d.title);
    const gap = h * 0.018;
    const start = top + h * 0.035;
    const room = y0 - h * 0.04 - start;
    let wide = w * 0.82;
    const total = () => rows.reduce((sum, r) => sum + big(ctx, r, 0, 0, wide, heavy, "", null, slant, false), 0) + gap * (rows.length - 1);
    const need = total();
    if (need > room) wide *= room / need;
    let y = start + Math.max(0, (room - total()) / 2);
    for (const r of rows) y += big(ctx, r, w / 2, y, wide, heavy, paint(info.foil, "#ff00ff"), color ? "rgba(0,0,0,.42)" : null, slant) + gap;
  }
  if (!hasStub) return;
  const x0 = u * 8, x1 = w - u * 8, r = u * 2.6, mid = (y0 + y1) / 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y0);
  ctx.lineTo(x1, mid - r);
  ctx.arc(x1, mid, r, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x0, y1);
  ctx.lineTo(x0, mid + r);
  ctx.arc(x0, mid, r, Math.PI / 2, -Math.PI / 2, true);
  ctx.closePath();
  ctx.fillStyle = paint(info.colors[3], "#000");
  ctx.fill();
  if (layer === "mask") return;
  const x = x0 + u * 6;
  const wide = x1 - x0 - u * 12;
  ctx.fillStyle = "#0e0f13";
  if (d.smallPrint) tracked(ctx, d.smallPrint, x, y0 + u * 7.6, u * 7.2, 700, small, 0, "left", wide, false);
  if (d.note) {
    ctx.fillStyle = info.colors[2];
    ctx.font = `600 ${u * 4.1}px ${small}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    wrap(ctx, d.note, x, y0 + u * 16.6, wide, u * 5.4, 2);
  }
}

const ticketFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const color = f.layer === "color";
  const u = w / 100;
  beam(ctx, w, h, f.colors, f.ink, f.layer);
  // Picture across the top, fading into the ground.
  const ph = h * 0.56;
  if (f.art) {
    cover(ctx, f.art, 0, 0, w, ph);
    const fade = ctx.createLinearGradient(0, ph * 0.55, 0, ph);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, color ? f.colors[0] : "#000");
    ctx.fillStyle = fade;
    ctx.fillRect(0, ph * 0.55, w, ph * 0.46);
  } else if (!color && f.rarity >= 2) {
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(0, 0, w, ph);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = f.surface(f.ink);
  if (c.number) tracked(ctx, c.number, u * 8, u * 9, u * 3.6, 700, f.mono, 0.03, "left", w * 0.4, false);
  ctx.fillStyle = f.surface(f.foil, f.rarity >= 2 ? "holo" : "print");
  pips(ctx, w - u * 8, u * 9, u * 2.6, f.rarity + 1, "right");

  // Stub at the foot, and the title set big in the room above it.
  const facts = (c.facts ?? []).slice(0, 3);
  const hasStub = Boolean(c.kicker || c.text || facts.length);
  const y1 = h - u * 7;
  const y0 = hasStub ? h * 0.69 : y1;
  if (c.title) {
    const rows = lines(c.title);
    const gap = h * 0.014;
    let wide = w * 0.84;
    const total = () => rows.reduce((s, r) => s + big(ctx, r, 0, 0, wide, f.font, "", null, 0.14, false), 0) + gap * (rows.length - 1);
    const room = y0 - h * 0.03 - h * 0.36;
    if (total() > room) wide *= room / total();
    let y = y0 - h * 0.03 - total();
    for (const r of rows) y += big(ctx, r, w / 2, y, wide, f.font, f.surface(f.foil, "raised"), color ? "rgba(0,0,0,.42)" : null, 0.14) + gap;
  }
  if (!hasStub) return;
  const x0 = u * 7, x1 = w - u * 7, r = u * 2.6, mid = (y0 + y1) / 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y0);
  ctx.lineTo(x1, mid - r);
  ctx.arc(x1, mid, r, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x0, y1);
  ctx.lineTo(x0, mid + r);
  ctx.arc(x0, mid, r, Math.PI / 2, -Math.PI / 2, true);
  ctx.closePath();
  ctx.fillStyle = f.surface(f.colors[3]);
  ctx.fill();
  if (!color) return;
  const x = x0 + u * 6;
  const wide = x1 - x0 - u * 12;
  let y = y0 + u * 8.4;
  ctx.fillStyle = "#0e0f13";
  if (c.kicker) {
    tracked(ctx, c.kicker, x, y, u * 6.2, 700, f.mono, 0, "left", wide, false);
    y += u * 7.6;
  }
  if (c.text) {
    ctx.fillStyle = f.colors[2];
    ctx.font = `600 ${u * 3.9}px ${f.mono}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    wrap(ctx, c.text, x, y + u * 1.4, wide, u * 5.2, facts.length ? 1 : 2);
    y += u * (facts.length ? 6.6 : 11.8);
  }
  if (facts.length) {
    const col = wide / facts.length;
    facts.forEach((fact, i) => {
      ctx.fillStyle = "#0e0f13";
      tracked(ctx, fact.value, x + col * i, y + u * 2.6, u * 5, 700, f.mono, 0, "left", col * 0.92, false);
      ctx.fillStyle = f.colors[2];
      tracked(ctx, fact.label, x + col * i, y + u * 7.4, u * 3, 600, f.mono, 0.02, "left", col * 0.92, false);
    });
  }
};

const ticketBack: FrameDraw = (ctx, f: FrameInfo) => {
  const { width: w, height: h, content: c } = f;
  beam(ctx, w, h, f.colors, f.ink, f.layer);
  // The two foil-coloured bands of the wrapper, echoed on the card back.
  const band = h * 0.07;
  ctx.fillStyle = f.surface(f.foil, "metal");
  ctx.fillRect(0, 0, w, band);
  ctx.fillRect(0, h - band, w, band);
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h / 2, w * 0.4, f.surface(f.foil, "foil"));
};

// Shared by the three looks. Each look below is written out in full, with no function
// call or spread at the top of the file, so a bundler can drop the looks a page never uses.
const FINISH = { metal: 0, holo: 0, coat: 0.3, rough: 0.5 };
// Fewer creases over the top line and over the stub, so the small words stay readable.
const CALM: [number, number, number][] = [
  [0.14, 0.2, 0.85],
  [0.67, 0.8, 0.6],
];
// Ground at the edge, ground in the middle, the stub's second ink, the stub's paper.

/** The ticket style in its dark look: near-black film, lettering in acid lime. */
export const ticket: Theme = {
  name: "ticket",
  colors: ["#0b0c10", "#23242e", "#43444f", "#fdfcf5"],
  ink: "#fdfcf5",
  foil: "#dffb08",
  fontFamily: HEAVY,
  monoFamily: DEFAULT_FONT,
  // The pack's own lettering falls back to the heavy face unless a font is given.
  pack: { finish: "film", glow: "#dffb08", textLayer: true, calm: CALM, draw: ticketPack, fontFamily: undefined },
  card: { finish: FINISH, holoPattern: "lines", texture: "none", edge: "#dffb08", corner: 0.04 },
  frame: ticketFrame,
  back: ticketBack,
};

/** The ticket style the other way round: lime film, lettering in near-black. */
export const ticketLime: Theme = {
  name: "ticket-lime",
  colors: ["#b9d400", "#ecff4a", "#43444f", "#fdfcf5"],
  ink: "#0e0f13",
  foil: "#15161c",
  fontFamily: HEAVY,
  monoFamily: DEFAULT_FONT,
  pack: { finish: "film", glow: "#dffb08", textLayer: true, calm: CALM, draw: ticketPack, fontFamily: undefined },
  card: { finish: FINISH, holoPattern: "lines", texture: "none", edge: "#15161c", corner: 0.04 },
  frame: ticketFrame,
  back: ticketBack,
};

/** The ticket style in violet, for a third option. */
export const ticketViolet: Theme = {
  name: "ticket-violet",
  colors: ["#33246b", "#8d74e6", "#43444f", "#fdfcf5"],
  ink: "#fdfcf5",
  foil: "#fdf3c8",
  fontFamily: HEAVY,
  monoFamily: DEFAULT_FONT,
  pack: { finish: "film", glow: "#bca6ff", textLayer: true, calm: CALM, draw: ticketPack, fontFamily: undefined },
  card: { finish: FINISH, holoPattern: "lines", texture: "none", edge: "#fdf3c8", corner: 0.04 },
  frame: ticketFrame,
  back: ticketBack,
};
