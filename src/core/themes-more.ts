import { drawLogo, tracked } from "./art";
import { cover, pips, roundRect, unit, wrap, type FrameDraw, type FrameInfo, type Theme } from "./theme";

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

const CHROME_FONT = '"Arial Narrow", "Helvetica Neue", "Roboto Condensed", Arial, sans-serif';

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
  const u = unit(f);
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

  const px = u * 0.06, py = u * 0.06, pw = w - u * 0.12, ph = h * 0.66;
  ctx.save();
  cutBox(ctx, px, py, pw, ph, u * 0.09);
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
  ctx.lineWidth = u * 0.012;
  cutBox(ctx, px, py, pw, ph, u * 0.09);
  ctx.stroke();

  if (c.number) {
    fill(ctx, f, navy);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(u * 0.36, 0);
    ctx.lineTo(u * 0.28, u * 0.115);
    ctx.lineTo(0, u * 0.115);
    ctx.closePath();
    ctx.fill();
    fill(ctx, f, white, "metal");
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font = `italic 800 ${u * 0.05}px ${f.font}`;
    ctx.fillText(c.number, u * 0.05, u * 0.06);
  }

  const by = py + ph - u * 0.11;
  fill(ctx, f, accent);
  ctx.beginPath();
  ctx.moveTo(0, by + u * 0.03);
  ctx.lineTo(u * 0.86, by - u * 0.035);
  ctx.lineTo(u * 0.8, by + u * 0.135);
  ctx.lineTo(0, by + u * 0.17);
  ctx.closePath();
  ctx.fill();
  if (c.title) {
    ctx.save();
    ctx.translate(u * 0.06, by + u * 0.075);
    ctx.rotate(-0.075);
    fill(ctx, f, white, "foil");
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const fs = fitText(ctx, c.title.toUpperCase(), (s) => `italic 800 ${s}px ${f.font}`, u * 0.095, u * 0.68);
    ctx.font = `italic 800 ${fs}px ${f.font}`;
    ctx.fillText(c.title.toUpperCase(), 0, 0);
    ctx.restore();
  }

  let y = py + ph + u * 0.085;
  fill(ctx, f, navy);
  if (c.kicker) tracked(ctx, c.kicker, u * 0.07, y, u * 0.034, 700, f.font, 0.16, "left", u * 0.5);
  if (c.rarity) tracked(ctx, f.rarity >= 2 ? `${c.rarity} refractor` : c.rarity, w - u * 0.07, y, u * 0.03, 700, f.font, 0.14, "right", u * 0.42);
  y += u * 0.05;
  ctx.fillRect(u * 0.07, y, w - u * 0.14, Math.max(1, u * 0.004));
  const facts = (c.facts ?? []).slice(0, 3);
  if (facts.length) {
    const col = (w - u * 0.14) / facts.length;
    facts.forEach((fact, i) => {
      const cx = u * 0.07 + col * (i + 0.5);
      fill(ctx, f, navy);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `italic 800 ${u * 0.068}px ${f.font}`;
      ctx.fillText(fact.value, cx, y + u * 0.062);
      ctx.globalAlpha = 0.7;
      tracked(ctx, fact.label, cx, y + u * 0.115, u * 0.025, 700, f.font, 0.2, "center", col * 0.9);
      ctx.globalAlpha = 1;
    });
  }
  if (c.logo) drawLogo(ctx, c.logo, w - u * 0.1, u * 0.065, u * 0.075, f.surface(white, "metal"));
};

const chromeBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const u = unit(f);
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
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h / 2, u * 0.36, f.surface(white, "foil"));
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

const ARCADE_FONT = '"Courier New", "Menlo", monospace';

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
    const img = c.getImageData(0, 0, tw, 11);
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] > 110 ? 255 : 0;
    c.putImageData(img, 0, 0);
  });
}

const arcadeFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const n = Math.round((w / unit(f)) * 40);
  const color = f.layer === "color";
  const [dark, mid, hot, gold] = f.colors;
  const u = w / n;
  fill(ctx, f, dark);
  ctx.fillRect(0, 0, w, h);
  fill(ctx, f, mid);
  ctx.globalAlpha = color ? 0.35 : 0;
  for (let y = 0; y < h / u; y += 2) for (let x = y % 4 === 0 ? 0 : 2; x < n; x += 4) ctx.fillRect(x * u, y * u, u * 2, u * 2);
  ctx.globalAlpha = 1;

  fill(ctx, f, gold, "foil");
  for (const [x, y, bw, bh] of [
    [2, 1, n - 4, 1],
    [2, h / u - 2, n - 4, 1],
    [1, 2, 1, h / u - 4],
    [n - 2, 2, 1, h / u - 4],
  ])
    ctx.fillRect(x * u, y * u, bw * u, bh * u);

  const px = 4 * u, py = 9 * u, pw = (n - 8) * u, ph = 26 * u;
  if (f.art) pixelated(ctx, px, py, pw, ph, 2 * (n - 8), (sc, cw, ch) => cover(sc, f.art!, 0, 0, cw, ch));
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

  if (c.title) pixelText(ctx, c.title.toUpperCase(), 4 * u, 5 * u, 3.6 * u, f.surface(gold, "metal"), "left", f.font, (n - 16) * u);
  if (c.number) pixelText(ctx, c.number, (n - 4) * u, 5 * u, 2.2 * u, f.surface(f.ink), "right", f.font, 10 * u);

  let y = py + ph + 3.5 * u;
  if (c.kicker) pixelText(ctx, c.kicker.toUpperCase(), 4 * u, y, 2.2 * u, f.surface(hot), "left", f.font, 18 * u);
  fill(ctx, f, gold, f.rarity >= 2 ? "holo" : "print");
  for (let i = 0; i <= f.rarity; i++) ctx.fillRect((n - 5 - i * 2) * u, y - u * 0.75, u * 1.5, u * 1.5);

  y += 3.6 * u;
  const step = (n - 28) / 10;
  (c.facts ?? []).slice(0, 3).forEach((fact) => {
    pixelText(ctx, fact.label.toUpperCase(), 4 * u, y, 2 * u, f.surface(f.ink), "left", f.font, 11 * u);
    pixelText(ctx, fact.value, (n - 4) * u, y, 2 * u, f.surface(gold), "right", f.font, 8 * u);
    const digits = parseFloat(fact.value.replace(/[^\d.]/g, "")) || 0;
    const part = Math.min(10, Math.max(1, Math.round(((digits * 7.3) % 10) + 1)));
    for (let i = 0; i < 10; i++) {
      fill(ctx, f, i < part ? hot : mid);
      ctx.fillRect((16 + i * step) * u, y - u * 0.6, (step - 0.2) * u, u * 1.2);
    }
    y += 3 * u;
  });
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h - 4.2 * u, 3.4 * u, f.surface(gold, "metal"));
};

const arcadeBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const n = Math.round((w / unit(f)) * 40);
  const [dark, mid, hot, gold] = f.colors;
  const u = w / n;
  fill(ctx, f, dark);
  ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h / u; y += 2)
    for (let x = y % 4 === 0 ? 0 : 2; x < n; x += 4) {
      fill(ctx, f, (x + y) % 8 === 0 ? hot : mid, (x + y) % 8 === 0 ? "holo" : "print");
      ctx.fillRect(x * u, y * u, u * 2, u * 2);
    }
  fill(ctx, f, dark);
  ctx.fillRect(w / 2 - 10 * u, h / 2 - 10 * u, 20 * u, 20 * u);
  fill(ctx, f, gold, "foil");
  ctx.fillRect(w / 2 - 10 * u, h / 2 - 10 * u, 20 * u, u);
  ctx.fillRect(w / 2 - 10 * u, h / 2 + 9 * u, 20 * u, u);
  ctx.fillRect(w / 2 - 10 * u, h / 2 - 10 * u, u, 20 * u);
  ctx.fillRect(w / 2 + 9 * u, h / 2 - 10 * u, u, 20 * u);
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

const PAPER_FONT = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';

const paperFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const u = unit(f);
  const [paper, shade, dark, muted] = f.colors;
  fill(ctx, f, paper);
  ctx.fillRect(0, 0, w, h);
  const px = u * 0.16, py = u * 0.15, pw = w - px * 2, ph = u * 0.68;
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();
  fill(ctx, f, shade);
  ctx.fillRect(px, py, pw, ph);
  if (f.art) cover(ctx, f.art, px, py, pw, ph);
  ctx.restore();
  ctx.strokeStyle = f.surface(dark);
  ctx.lineWidth = Math.max(1, u * 0.003);
  ctx.strokeRect(px, py, pw, ph);

  fill(ctx, f, muted);
  if (c.number) tracked(ctx, c.number, px, u * 0.095, u * 0.028, 500, f.font, 0.22, "left", u * 0.4);
  if (c.rarity) tracked(ctx, c.rarity, px + pw, u * 0.095, u * 0.028, 500, f.font, 0.22, "right", u * 0.4);

  let y = py + ph + u * 0.105;
  fill(ctx, f, dark);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (c.title) {
    const fs = fitText(ctx, c.title, (s) => `500 ${s}px ${f.font}`, u * 0.088, pw);
    ctx.font = `500 ${fs}px ${f.font}`;
    ctx.fillText(c.title, w / 2, y);
  }
  y += u * 0.075;
  if (c.kicker) {
    fill(ctx, f, muted);
    tracked(ctx, c.kicker, w / 2, y, u * 0.027, 500, f.font, 0.3, "center", pw);
  }
  y += u * 0.05;
  fill(ctx, f, dark);
  ctx.fillRect(w / 2 - u * 0.06, y, u * 0.12, Math.max(1, u * 0.0025));
  if (c.text) {
    ctx.globalAlpha = 0.8;
    ctx.font = `italic 400 ${u * 0.034}px ${f.font}`;
    ctx.textAlign = "center";
    wrap(ctx, c.text, w / 2, y + u * 0.055, pw, u * 0.047, (c.facts ?? []).length ? 1 : 2);
    ctx.globalAlpha = 1;
  }
  const facts = (c.facts ?? []).slice(0, 3);
  if (facts.length) {
    const line = facts.map((x) => `${x.label} ${x.value}`).join("   ·   ");
    fill(ctx, f, muted);
    tracked(ctx, line, w / 2, h - u * 0.215, u * 0.024, 500, f.font, 0.16, "center", pw);
  }
  const stamp = f.surface(f.foil, f.rarity >= 2 ? "holo" : "foil");
  ctx.strokeStyle = stamp;
  ctx.lineWidth = u * 0.006;
  ctx.beginPath();
  ctx.arc(w / 2, h - u * 0.105, u * 0.045, 0, Math.PI * 2);
  ctx.stroke();
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h - u * 0.105, u * 0.055, stamp);
  if (f.layer === "mask" && f.rarity >= 2) {
    ctx.fillStyle = "#0000ff";
    ctx.globalCompositeOperation = "lighter";
    ctx.beginPath();
    ctx.arc(w / 2, h - u * 0.105, u * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
};

const paperBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const u = unit(f);
  const [paper, , dark] = f.colors;
  fill(ctx, f, paper);
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = f.surface(dark);
  ctx.lineWidth = Math.max(1, u * 0.003);
  ctx.strokeRect(u * 0.08, u * 0.08, w - u * 0.16, h - u * 0.16);
  const stamp = f.surface(f.foil, "foil");
  ctx.strokeStyle = stamp;
  ctx.lineWidth = u * 0.008;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, u * 0.13, 0, Math.PI * 2);
  ctx.stroke();
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h / 2, u * 0.16, stamp);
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

const PLAYFUL_FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", "Trebuchet MS", system-ui, sans-serif';

const playfulFrame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const u = unit(f);
  const color = f.layer === "color";
  const [yellow, coral, pink, green] = f.colors;
  fill(ctx, f, yellow);
  ctx.fillRect(0, 0, w, h);
  fill(ctx, f, pink);
  ctx.beginPath();
  ctx.arc(w * 0.95, h * 0.08, u * 0.42, 0, Math.PI * 2);
  ctx.fill();
  fill(ctx, f, green);
  ctx.beginPath();
  ctx.arc(w * 0.02, h * 0.97, u * 0.36, 0, Math.PI * 2);
  ctx.fill();

  const px = u * 0.08, py = u * 0.2, pw = w - u * 0.16, ph = h * 0.44;
  ctx.save();
  roundRect(ctx, px, py, pw, ph, u * 0.07);
  ctx.clip();
  ctx.fillStyle = color ? coral : !f.art && f.rarity >= 2 ? "#00aa00" : "#000";
  ctx.fillRect(px, py, pw, ph);
  if (f.art) cover(ctx, f.art, px, py, pw, ph);
  ctx.restore();
  ctx.strokeStyle = f.surface(f.ink, "raised");
  ctx.lineWidth = u * 0.016;
  roundRect(ctx, px, py, pw, ph, u * 0.07);
  ctx.stroke();

  if (c.number) {
    fill(ctx, f, coral);
    roundRect(ctx, u * 0.08, u * 0.065, u * 0.3, u * 0.095, u * 0.05);
    ctx.fill();
    fill(ctx, f, f.foil);
    ctx.font = `800 ${u * 0.042}px ${f.font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(c.number, u * 0.23, u * 0.115);
  }
  fill(ctx, f, f.ink, f.rarity >= 2 ? "holo" : "print");
  pips(ctx, w - u * 0.1, u * 0.112, u * 0.034, f.rarity + 1, "right");

  let y = py + ph + u * 0.1;
  if (c.title) {
    ctx.save();
    ctx.translate(w / 2, y);
    ctx.rotate(-0.03);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fs = fitText(ctx, c.title, (s) => `800 ${s}px ${f.font}`, u * 0.105, w - u * 0.3);
    ctx.font = `800 ${fs}px ${f.font}`;
    const tw = ctx.measureText(c.title).width;
    fill(ctx, f, f.foil, "raised");
    roundRect(ctx, -tw / 2 - u * 0.05, -fs * 0.72, tw + u * 0.1, fs * 1.44, fs * 0.4);
    ctx.fill();
    fill(ctx, f, f.ink);
    ctx.fillText(c.title, 0, fs * 0.04);
    ctx.restore();
  }
  y += u * 0.115;
  if (c.kicker) {
    fill(ctx, f, f.ink);
    ctx.globalAlpha = 0.75;
    ctx.font = `700 ${u * 0.036}px ${f.font}`;
    ctx.textAlign = "center";
    ctx.fillText(c.kicker, w / 2, y);
    ctx.globalAlpha = 1;
  }
  const facts = (c.facts ?? []).slice(0, 3);
  if (facts.length) {
    y += u * 0.085;
    const gap = u * 0.025;
    const cw = (w - u * 0.16 - gap * (facts.length - 1)) / facts.length;
    facts.forEach((fact, i) => {
      const x = u * 0.08 + i * (cw + gap);
      fill(ctx, f, f.foil);
      roundRect(ctx, x, y - u * 0.05, cw, u * 0.12, u * 0.035);
      ctx.fill();
      fill(ctx, f, f.ink);
      ctx.textAlign = "center";
      ctx.font = `800 ${u * 0.046}px ${f.font}`;
      ctx.fillText(fact.value, x + cw / 2, y - u * 0.008);
      ctx.globalAlpha = 0.65;
      ctx.font = `700 ${u * 0.026}px ${f.font}`;
      ctx.fillText(fact.label, x + cw / 2, y + u * 0.04);
      ctx.globalAlpha = 1;
    });
  }
  if (c.logo) drawLogo(ctx, c.logo, w - u * 0.12, h - u * 0.09, u * 0.075, f.surface(f.ink));
};

const playfulBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  const u = unit(f);
  const [yellow, coral, pink, green] = f.colors;
  fill(ctx, f, coral);
  ctx.fillRect(0, 0, w, h);
  const slots = [yellow, pink, green];
  for (let i = 0; i < 28; i++) {
    const r1 = Math.sin(i * 12.9898) * 43758.5453, r2 = Math.sin(i * 78.233) * 43758.5453, r3 = Math.sin(i * 39.425) * 43758.5453;
    fill(ctx, f, slots[i % 3], i % 4 === 0 ? "holo" : "print");
    ctx.beginPath();
    ctx.arc((r1 - Math.floor(r1)) * w, (r2 - Math.floor(r2)) * h, u * (0.03 + (r3 - Math.floor(r3)) * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
  fill(ctx, f, f.foil, "raised");
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, u * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = f.surface(f.ink);
  ctx.lineWidth = u * 0.016;
  ctx.stroke();
  if (c.logo) drawLogo(ctx, c.logo, w / 2, h / 2, u * 0.28, f.surface(f.ink));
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
