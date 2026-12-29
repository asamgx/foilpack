import { drawLogo, tracked } from "./art";
import { cover, pips, roundRect, wrap, type FrameDraw, type FrameInfo, type Theme } from "./theme";

/**
 * More styles. Each is a plain `Theme`, so importing one costs only that one.
 * They show how far a theme can go: different shapes, type, materials and even how
 * the picture itself is treated.
 */

const fill = (ctx: CanvasRenderingContext2D, f: FrameInfo, color: string, kind?: Parameters<FrameInfo["surface"]>[1]) => {
  ctx.fillStyle = f.surface(color, kind);
};

function fitText(ctx: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, max: number) {
  let fs = size;
  for (let i = 0; i < 10; i++) {
    ctx.font = font(fs);
    if (ctx.measureText(text).width <= max) break;
    fs *= 0.92;
  }
  return fs;
}

// ---------------------------------------------------------------- Chrome

const CHROME_FONT = '"Arial Narrow", "Helvetica Neue", "Roboto Condensed", Arial, sans-serif';

/** A picture window with its corners cut off at an angle. */
function cutBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: number) {
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

const chromeFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const color = f.layer === "color";
  const [navy, accent, silver, white] = f.colors;
  // The whole card is bare brushed metal, tinted silver.
  if (color) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, white);
    g.addColorStop(0.5, silver);
    g.addColorStop(1, white);
    ctx.fillStyle = g;
  } else ctx.fillStyle = "#8a0000";
  ctx.fillRect(0, 0, w, h);

  // Picture, with cut corners. Rare cards are refractors: holo lines across the picture.
  const px = w * 0.06, py = w * 0.06, pw = w * 0.88, ph = h * 0.66;
  ctx.save();
  cutBox(ctx, px, py, pw, ph, w * 0.09);
  ctx.clip();
  if (color) {
    const g = ctx.createLinearGradient(0, py, 0, py + ph);
    g.addColorStop(0, accent);
    g.addColorStop(1, navy);
    ctx.fillStyle = g;
  } else ctx.fillStyle = !f.art && f.rarity >= 2 ? "#00aa00" : "#000";
  ctx.fillRect(px, py, pw, ph);
  if (f.art) cover(ctx, f.art, px, py, pw, ph);
  ctx.restore();
  ctx.strokeStyle = f.surface(navy, "raised");
  ctx.lineWidth = w * 0.012;
  cutBox(ctx, px, py, pw, ph, w * 0.09);
  ctx.stroke();

  // Number tab, top left.
  if (c.number) {
    fill(ctx, f, navy);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.36, 0);
    ctx.lineTo(w * 0.28, w * 0.115);
    ctx.lineTo(0, w * 0.115);
    ctx.closePath();
    ctx.fill();
    fill(ctx, f, white, "metal");
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font = `italic 800 ${w * 0.05}px ${f.font}`;
    ctx.fillText(c.number, w * 0.05, w * 0.06);
  }

  // Name plate: a slanted band across the foot of the picture.
  const by = py + ph - w * 0.11;
  fill(ctx, f, accent);
  ctx.beginPath();
  ctx.moveTo(0, by + w * 0.03);
  ctx.lineTo(w * 0.86, by - w * 0.035);
  ctx.lineTo(w * 0.8, by + w * 0.135);
  ctx.lineTo(0, by + w * 0.17);
  ctx.closePath();
  ctx.fill();
  if (c.title) {
    ctx.save();
    ctx.translate(w * 0.06, by + w * 0.075);
    ctx.rotate(-0.075);
    fill(ctx, f, white, "foil");
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const fs = fitText(ctx, c.title.toUpperCase(), (s) => `italic 800 ${s}px ${f.font}`, w * 0.095, w * 0.68);
    ctx.font = `italic 800 ${fs}px ${f.font}`;
    ctx.fillText(c.title.toUpperCase(), 0, 0);
    ctx.restore();
  }

  // Foot: kicker and rarity, then the facts as a stat line.
  let y = py + ph + w * 0.085;
  fill(ctx, f, navy);
  if (c.kicker) tracked(ctx, c.kicker, w * 0.07, y, w * 0.034, 700, f.font, 0.16, "left", w * 0.5);
  if (c.rarity) tracked(ctx, f.rarity >= 2 ? `${c.rarity} refractor` : c.rarity, w * 0.93, y, w * 0.03, 700, f.font, 0.14, "right", w * 0.42);
  y += w * 0.05;
  ctx.fillRect(w * 0.07, y, w * 0.86, Math.max(1, w * 0.004));
  const facts = (c.facts ?? []).slice(0, 3);
  if (facts.length) {
    const col = (w * 0.86) / facts.length;
    facts.forEach((fact, i) => {
      const cx = w * 0.07 + col * (i + 0.5);
      fill(ctx, f, navy);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `italic 800 ${w * 0.068}px ${f.font}`;
      ctx.fillText(fact.value, cx, y + w * 0.062);
      ctx.globalAlpha = 0.7;
      tracked(ctx, fact.label, cx, y + w * 0.115, w * 0.025, 700, f.font, 0.2, "center", col * 0.9);
      ctx.globalAlpha = 1;
    });
  }
  if (c.logo) drawLogo(ctx, c.logo, w * 0.9, w * 0.065, w * 0.075, f.surface(white, "metal"));
};

const chromeBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const color = f.layer === "color";
  const [navy, accent, silver, white] = f.colors;
  if (color) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, white);
    g.addColorStop(0.5, silver);
    g.addColorStop(1, white);
    ctx.fillStyle = g;
  } else ctx.fillStyle = "#8a0000";
  ctx.fillRect(0, 0, w, h);
  fill(ctx, f, navy);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.3);
  ctx.lineTo(w, h * 0.22);
  ctx.lineTo(w, h * 0.7);
  ctx.lineTo(0, h * 0.78);
  ctx.closePath();
  ctx.fill();
  fill(ctx, f, accent, "holo");
  ctx.beginPath();
  ctx.moveTo(0, h * 0.78);
  ctx.lineTo(w, h * 0.7);
  ctx.lineTo(w, h * 0.73);
  ctx.lineTo(0, h * 0.81);
  ctx.closePath();
  ctx.fill();
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h / 2, w * 0.36, f.surface(white, "foil"));
};

/** Sports chrome: brushed metal, cut corners, a slanted name plate, refractor lines on rare cards. */
export const chrome: Theme = {
  name: "chrome",
  colors: ["#0e1a2b", "#c8102e", "#c9ced6", "#f4f6f9"],
  ink: "#0e1a2b",
  foil: "#f4f6f9",
  fontFamily: CHROME_FONT,
  pack: { pattern: "stripe", finish: "metal", colors: ["#0e1a2b", "#1d3557", "#c8102e", "#e63946"], ink: "#f4f6f9", foil: "#e6ebf2" },
  card: {
    finish: { metal: 0.2, holo: 0, coat: 0.5, rough: 0.5 },
    holoPattern: "lines",
    texture: "brushed",
    edge: "#c9ced6",
    corner: 0.035,
    byRarity: { epic: { finish: { metal: 0.25, holo: 0.15, coat: 0.5, rough: 0.48 } }, legendary: { finish: { metal: 0.3, holo: 0.28, coat: 0.5, rough: 0.45 } } },
  },
  frame: chromeFrame,
  back: chromeBack,
};

// ---------------------------------------------------------------- Arcade

const ARCADE_FONT = '"Courier New", "Menlo", monospace';

/** Draws something small and blows it up without smoothing, so it comes out as chunky pixels. */
function pixelated(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cells: number, draw: (c: CanvasRenderingContext2D, cw: number, ch: number) => void) {
  const cw = Math.max(2, Math.round(cells));
  const ch = Math.max(2, Math.round((cells * h) / w));
  const small = document.createElement("canvas");
  small.width = cw;
  small.height = ch;
  const sc = small.getContext("2d")!;
  sc.imageSmoothingEnabled = false;
  draw(sc, cw, ch);
  const was = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, x, y, w, h);
  ctx.imageSmoothingEnabled = was;
}

function pixelText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, height: number, color: string, align: "left" | "center" | "right", font: string, maxWidth: number) {
  // Set at 9 px and scaled up with hard edges.
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = `700 9px ${font}`;
  const tw = Math.ceil(probe.measureText(text).width) + 2;
  const scale = Math.min(height / 11, maxWidth / tw);
  const w = tw * scale;
  const left = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
  pixelated(ctx, left, y - (11 * scale) / 2, w, 11 * scale, tw, (c) => {
    c.font = `700 9px ${font}`;
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.fillText(text, 1, 6);
    // Force every pixel fully on or fully off.
    const img = c.getImageData(0, 0, tw, 11);
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] > 110 ? 255 : 0;
    c.putImageData(img, 0, 0);
  });
}

const arcadeFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const color = f.layer === "color";
  const [dark, mid, hot, gold] = f.colors;
  const u = w / 40; // one big pixel
  fill(ctx, f, dark);
  ctx.fillRect(0, 0, w, h);
  // Checker ground.
  fill(ctx, f, mid);
  ctx.globalAlpha = color ? 0.35 : 0;
  for (let y = 0; y < h / u; y += 2) for (let x = y % 4 === 0 ? 0 : 2; x < 40; x += 4) ctx.fillRect(x * u, y * u, u * 2, u * 2);
  ctx.globalAlpha = 1;

  // Stepped border, as drawn with square pixels.
  fill(ctx, f, gold, "foil");
  for (const [x, y, bw, bh] of [
    [2, 1, 36, 1],
    [2, h / u - 2, 36, 1],
    [1, 2, 1, h / u - 4],
    [38, 2, 1, h / u - 4],
  ])
    ctx.fillRect(x * u, y * u, bw * u, bh * u);

  // Picture, turned into pixel art, with scan lines.
  const px = 4 * u, py = 9 * u, pw = 32 * u, ph = 26 * u;
  if (f.art) pixelated(ctx, px, py, pw, ph, 64, (sc, cw, ch) => cover(sc, f.art!, 0, 0, cw, ch));
  else {
    ctx.fillStyle = color ? mid : f.rarity >= 2 ? "#00aa00" : "#000";
    ctx.fillRect(px, py, pw, ph);
  }
  if (color) {
    ctx.fillStyle = "rgba(0,0,0,.16)";
    for (let y = py; y < py + ph; y += u) ctx.fillRect(px, y, pw, u * 0.35);
  }
  fill(ctx, f, gold, "foil");
  ctx.fillRect(px - u, py - u, pw + 2 * u, u);
  ctx.fillRect(px - u, py + ph, pw + 2 * u, u);
  ctx.fillRect(px - u, py, u, ph);
  ctx.fillRect(px + pw, py, u, ph);

  // Title bar.
  if (c.title) pixelText(ctx, c.title.toUpperCase(), 4 * u, 5 * u, 3.6 * u, f.surface(gold, "metal"), "left", f.font, 24 * u);
  if (c.number) pixelText(ctx, c.number, 36 * u, 5 * u, 2.2 * u, f.surface(f.ink), "right", f.font, 10 * u);

  // Kicker and rarity as square pips.
  let y = py + ph + 3.5 * u;
  if (c.kicker) pixelText(ctx, c.kicker.toUpperCase(), 4 * u, y, 2.2 * u, f.surface(hot), "left", f.font, 18 * u);
  fill(ctx, f, gold, f.rarity >= 2 ? "holo" : "print");
  for (let i = 0; i <= f.rarity; i++) ctx.fillRect((35 - i * 2) * u, y - u * 0.75, u * 1.5, u * 1.5);

  // Facts as meters: the bar fills by a number taken from the value.
  y += 3.6 * u;
  (c.facts ?? []).slice(0, 3).forEach((fact) => {
    pixelText(ctx, fact.label.toUpperCase(), 4 * u, y, 2 * u, f.surface(f.ink), "left", f.font, 11 * u);
    pixelText(ctx, fact.value, 36 * u, y, 2 * u, f.surface(gold), "right", f.font, 8 * u);
    const digits = parseFloat(fact.value.replace(/[^\d.]/g, "")) || 0;
    const part = Math.min(10, Math.max(1, Math.round(((digits * 7.3) % 10) + 1)));
    for (let i = 0; i < 10; i++) {
      fill(ctx, f, i < part ? hot : mid);
      ctx.fillRect((16 + i * 1.2) * u, y - u * 0.6, u, u * 1.2);
    }
    y += 3 * u;
  });
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h - 4.2 * u, 3.4 * u, f.surface(gold, "metal"));
};

const arcadeBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const [dark, mid, hot, gold] = f.colors;
  const u = w / 40;
  fill(ctx, f, dark);
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h / u; y += 2)
    for (let x = y % 4 === 0 ? 0 : 2; x < 40; x += 4) {
      fill(ctx, f, (x + y) % 8 === 0 ? hot : mid, (x + y) % 8 === 0 ? "holo" : "print");
      ctx.fillRect(x * u, y * u, u * 2, u * 2);
    }
  fill(ctx, f, dark);
  ctx.fillRect(10 * u, h / 2 - 10 * u, 20 * u, 20 * u);
  fill(ctx, f, gold, "foil");
  ctx.fillRect(10 * u, h / 2 - 10 * u, 20 * u, u);
  ctx.fillRect(10 * u, h / 2 + 9 * u, 20 * u, u);
  ctx.fillRect(10 * u, h / 2 - 10 * u, u, 20 * u);
  ctx.fillRect(29 * u, h / 2 - 10 * u, u, 20 * u);
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h / 2, 13 * u, f.surface(gold, "foil"));
};

/** Arcade: square pixels everywhere. The picture is turned into pixel art and facts become meters. */
export const arcade: Theme = {
  name: "arcade",
  colors: ["#14122b", "#3b2a6b", "#ff7a45", "#ffd166"],
  ink: "#f4f1de",
  foil: "#ffd166",
  fontFamily: ARCADE_FONT,
  pack: { pattern: "stripe", finish: "gloss", colors: ["#14122b", "#3b2a6b", "#ff7a45", "#ffd166"], ink: "#f4f1de", foil: "#ffd166" },
  card: {
    finish: { metal: 0.06, holo: 0, coat: 0.7, rough: 0.3 },
    holoPattern: "dots",
    texture: "none",
    edge: "#ffd166",
    corner: 0.02,
  },
  frame: arcadeFrame,
  back: arcadeBack,
};

// ---------------------------------------------------------------- Paper

const PAPER_FONT = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';

const paperFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const [paper, shade, dark, muted] = f.colors;
  fill(ctx, f, paper);
  ctx.fillRect(0, 0, w, h);
  // A square picture with plenty of paper round it.
  const pw = w * 0.68, px = (w - pw) / 2, py = w * 0.15;
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, pw);
  ctx.clip();
  fill(ctx, f, shade);
  ctx.fillRect(px, py, pw, pw);
  if (f.art) cover(ctx, f.art, px, py, pw, pw);
  ctx.restore();
  ctx.strokeStyle = f.surface(dark);
  ctx.lineWidth = Math.max(1, w * 0.003);
  ctx.strokeRect(px, py, pw, pw);

  fill(ctx, f, muted);
  if (c.number) tracked(ctx, c.number, px, w * 0.095, w * 0.028, 500, f.font, 0.22, "left", w * 0.4);
  if (c.rarity) tracked(ctx, c.rarity, px + pw, w * 0.095, w * 0.028, 500, f.font, 0.22, "right", w * 0.4);

  let y = py + pw + w * 0.105;
  fill(ctx, f, dark);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (c.title) {
    const fs = fitText(ctx, c.title, (s) => `500 ${s}px ${f.font}`, w * 0.088, pw);
    ctx.font = `500 ${fs}px ${f.font}`;
    ctx.fillText(c.title, w / 2, y);
  }
  y += w * 0.075;
  if (c.kicker) {
    fill(ctx, f, muted);
    tracked(ctx, c.kicker, w / 2, y, w * 0.027, 500, f.font, 0.3, "center", pw);
  }
  y += w * 0.05;
  fill(ctx, f, dark);
  ctx.fillRect(w / 2 - w * 0.06, y, w * 0.12, Math.max(1, w * 0.0025));
  if (c.text) {
    ctx.globalAlpha = 0.8;
    ctx.font = `italic 400 ${w * 0.034}px ${f.font}`;
    ctx.textAlign = "center";
    wrap(ctx, c.text, w / 2, y + w * 0.055, pw, w * 0.047, (c.facts ?? []).length ? 1 : 2);
    ctx.globalAlpha = 1;
  }
  const facts = (c.facts ?? []).slice(0, 3);
  if (facts.length) {
    const line = facts.map((x) => `${x.label} ${x.value}`).join("   ·   ");
    fill(ctx, f, muted);
    tracked(ctx, line, w / 2, h - w * 0.215, w * 0.024, 500, f.font, 0.16, "center", pw);
  }
  // The one piece of metal on the card: a small stamped seal. Holo on rare cards.
  const stamp = f.surface(f.foil, f.rarity >= 2 ? "holo" : "foil");
  ctx.strokeStyle = stamp;
  ctx.lineWidth = w * 0.006;
  ctx.beginPath();
  ctx.arc(w / 2, h - w * 0.105, w * 0.045, 0, Math.PI * 2);
  ctx.stroke();
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h - w * 0.105, w * 0.055, stamp);
  if (f.layer === "mask" && f.rarity >= 2) {
    ctx.fillStyle = "#0000ff";
    ctx.globalCompositeOperation = "lighter";
    ctx.beginPath();
    ctx.arc(w / 2, h - w * 0.105, w * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
};

const paperBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const [paper, , dark] = f.colors;
  fill(ctx, f, paper);
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = f.surface(dark);
  ctx.lineWidth = Math.max(1, w * 0.003);
  ctx.strokeRect(w * 0.08, w * 0.08, w * 0.84, h - w * 0.16);
  const stamp = f.surface(f.foil, "foil");
  ctx.strokeStyle = stamp;
  ctx.lineWidth = w * 0.008;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, w * 0.13, 0, Math.PI * 2);
  ctx.stroke();
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h / 2, w * 0.16, stamp);
};

/** Minimal paper: matte stock, a serif, wide margins, and a single small foil stamp. */
export const paper: Theme = {
  name: "paper",
  colors: ["#f4f0e6", "#e3dccb", "#1f1d1a", "#857861"],
  ink: "#1f1d1a",
  foil: "#b8975a",
  fontFamily: PAPER_FONT,
  pack: { pattern: "plain", finish: "satin", colors: ["#e9e3d5", "#f4f0e6", "#b8975a", "#857861"], ink: "#1f1d1a", foil: "#b8975a" },
  card: {
    finish: { metal: 0, holo: 0, coat: 0.04, rough: 0.9 },
    holoPattern: "plain",
    texture: "linen",
    edge: "#e9e3d5",
    corner: 0.03,
  },
  frame: paperFrame,
  back: paperBack,
};

// ---------------------------------------------------------------- Playful

const PLAYFUL_FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", "Trebuchet MS", system-ui, sans-serif';

const playfulFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const color = f.layer === "color";
  const [yellow, coral, pink, green] = f.colors;
  fill(ctx, f, yellow);
  ctx.fillRect(0, 0, w, h);
  // Big soft shapes behind everything.
  fill(ctx, f, pink);
  ctx.beginPath();
  ctx.arc(w * 0.95, h * 0.08, w * 0.42, 0, Math.PI * 2);
  ctx.fill();
  fill(ctx, f, green);
  ctx.beginPath();
  ctx.arc(w * 0.02, h * 0.97, w * 0.36, 0, Math.PI * 2);
  ctx.fill();

  // Picture in a rounded window with a thick outline.
  const px = w * 0.08, py = w * 0.2, pw = w * 0.84, ph = h * 0.44;
  ctx.save();
  roundRect(ctx, px, py, pw, ph, w * 0.07);
  ctx.clip();
  ctx.fillStyle = color ? coral : !f.art && f.rarity >= 2 ? "#00aa00" : "#000";
  ctx.fillRect(px, py, pw, ph);
  if (f.art) cover(ctx, f.art, px, py, pw, ph);
  ctx.restore();
  ctx.strokeStyle = f.surface(f.ink, "raised");
  ctx.lineWidth = w * 0.016;
  roundRect(ctx, px, py, pw, ph, w * 0.07);
  ctx.stroke();

  // Number in a round badge.
  if (c.number) {
    fill(ctx, f, coral);
    roundRect(ctx, w * 0.08, w * 0.065, w * 0.3, w * 0.095, w * 0.05);
    ctx.fill();
    fill(ctx, f, f.foil);
    ctx.font = `800 ${w * 0.042}px ${f.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(c.number, w * 0.23, w * 0.115);
  }
  fill(ctx, f, f.ink, f.rarity >= 2 ? "holo" : "print");
  pips(ctx, w * 0.9, w * 0.112, w * 0.034, f.rarity + 1, "right");

  // Title on a tilted label.
  let y = py + ph + w * 0.1;
  if (c.title) {
    ctx.save();
    ctx.translate(w / 2, y);
    ctx.rotate(-0.03);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fs = fitText(ctx, c.title, (s) => `800 ${s}px ${f.font}`, w * 0.105, w * 0.7);
    ctx.font = `800 ${fs}px ${f.font}`;
    const tw = ctx.measureText(c.title).width;
    fill(ctx, f, f.foil, "raised");
    roundRect(ctx, -tw / 2 - w * 0.05, -fs * 0.72, tw + w * 0.1, fs * 1.44, fs * 0.4);
    ctx.fill();
    fill(ctx, f, f.ink);
    ctx.fillText(c.title, 0, fs * 0.04);
    ctx.restore();
  }
  y += w * 0.115;
  if (c.kicker) {
    fill(ctx, f, f.ink);
    ctx.globalAlpha = 0.75;
    ctx.font = `700 ${w * 0.036}px ${f.font}`;
    ctx.textAlign = "center";
    ctx.fillText(c.kicker, w / 2, y);
    ctx.globalAlpha = 1;
  }
  // Facts as rounded chips.
  const facts = (c.facts ?? []).slice(0, 3);
  if (facts.length) {
    y += w * 0.085;
    const gap = w * 0.025;
    const cw = (w * 0.84 - gap * (facts.length - 1)) / facts.length;
    facts.forEach((fact, i) => {
      const x = w * 0.08 + i * (cw + gap);
      fill(ctx, f, f.foil);
      roundRect(ctx, x, y - w * 0.05, cw, w * 0.12, w * 0.035);
      ctx.fill();
      fill(ctx, f, f.ink);
      ctx.textAlign = "center";
      ctx.font = `800 ${w * 0.046}px ${f.font}`;
      ctx.fillText(fact.value, x + cw / 2, y - w * 0.008);
      ctx.globalAlpha = 0.65;
      ctx.font = `700 ${w * 0.026}px ${f.font}`;
      ctx.fillText(fact.label, x + cw / 2, y + w * 0.04);
      ctx.globalAlpha = 1;
    });
  }
  if (c.logo) drawLogo(ctx, c.logo, w * 0.88, h - w * 0.09, w * 0.075, f.surface(f.ink));
};

const playfulBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const [yellow, coral, pink, green] = f.colors;
  fill(ctx, f, coral);
  ctx.fillRect(0, 0, w, h);
  const slots = [yellow, pink, green];
  for (let i = 0; i < 28; i++) {
    const r1 = Math.sin(i * 12.9898) * 43758.5453, r2 = Math.sin(i * 78.233) * 43758.5453, r3 = Math.sin(i * 39.425) * 43758.5453;
    fill(ctx, f, slots[i % 3], i % 4 === 0 ? "holo" : "print");
    ctx.beginPath();
    ctx.arc((r1 - Math.floor(r1)) * w, (r2 - Math.floor(r2)) * h, w * (0.03 + (r3 - Math.floor(r3)) * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
  fill(ctx, f, f.foil, "raised");
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, w * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = f.surface(f.ink);
  ctx.lineWidth = w * 0.016;
  ctx.stroke();
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h / 2, w * 0.28, f.surface(f.ink));
};

/** Playful: bright colours, round shapes, thick outlines. The opposite end from Flagship. */
export const playful: Theme = {
  name: "playful",
  colors: ["#ffc936", "#ff5b3a", "#f6a9c0", "#12805a"],
  ink: "#16141f",
  foil: "#fffaf0",
  fontFamily: PLAYFUL_FONT,
  pack: { pattern: "split", finish: "gloss", colors: ["#ffc936", "#ff5b3a", "#12805a", "#f6a9c0"], ink: "#16141f", foil: "#16141f" },
  card: {
    finish: { metal: 0.02, holo: 0, coat: 1, rough: 0.14 },
    holoPattern: "dots",
    texture: "none",
    edge: "#fffaf0",
    corner: 0.07,
  },
  frame: playfulFrame,
  back: playfulBack,
};
