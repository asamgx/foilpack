import { defineTheme, flagship, surfaceFor, type FrameDraw, type PackDesign } from "@asamgx/foilpack";

type Ctx = CanvasRenderingContext2D;
type Face = Parameters<FrameDraw>[1];
type Sheet = Pick<Face, "width" | "height" | "layer" | "surface">;
type Stock = { paper: string; sun: string; wave: string; ink: string; petals: number; swing: number; foil: "print" | "metal" | "holo" };

const POSTER = "'Bowlby One', 'Arial Black', Impact, sans-serif";
const MONO = "'Martian Mono', ui-monospace, Menlo, monospace";
const PAPER = "#f4ead3";
const STOCKS: Stock[] = [
  { paper: PAPER, sun: "#ff5a3d", wave: "#17616b", ink: "#14363b", petals: 3, swing: 0.5, foil: "print" },
  { paper: PAPER, sun: "#ffbe3b", wave: "#d8432b", ink: "#4a1710", petals: 5, swing: 0.62, foil: "print" },
  { paper: "#f7c9c0", sun: "#17616b", wave: "#e8e2f0", ink: "#14363b", petals: 6, swing: 0.7, foil: "metal" },
  { paper: "#9fd6cc", sun: "#ff5a3d", wave: "#fff3c9", ink: "#14363b", petals: 8, swing: 0.7, foil: "holo" },
  { paper: "#14292d", sun: "#ff5a3d", wave: "#fbe7b4", ink: "#f4ead3", petals: 12, swing: 0.8, foil: "holo" },
];

function rings(ctx: Ctx, cx: number, cy: number, step: number, count: number, petals: number, swing: number, turn: number) {
  ctx.beginPath();
  for (let i = 1; i <= count; i++) {
    const n = 160;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2, r = step * i + step * swing * 2.4 * Math.sin(a * petals + turn + i * 0.32) * Math.min(1, i / 7);
      const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
  }
}

function broadcast(ctx: Ctx, f: Sheet, s: Stock, cx: number, cy: number, size: number) {
  const color = f.layer === "color";
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.33, 0, Math.PI * 2);
  ctx.fillStyle = f.surface(s.sun);
  ctx.fill();
  ctx.save();
  ctx.lineWidth = size * 0.0135;
  ctx.lineJoin = "round";
  if (color && s.foil === "print") ctx.globalCompositeOperation = "multiply";
  ctx.strokeStyle = f.surface(s.wave, s.foil === "print" ? "print" : s.foil === "metal" ? "foil" : "holo");
  rings(ctx, cx, cy, size * 0.034, 34, s.petals, s.swing, 0);
  ctx.stroke();
  ctx.restore();
}

function bars(ctx: Ctx, code: string, x: number, y: number, w: number, h: number) {
  let seed = [...code].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), at = 0;
  const unit = w / 95;
  while (at < 94) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const wide = 1 + ((seed >>> 16) % 3);
    ctx.fillRect(x + at * unit, y, Math.min(wide, 95 - at) * unit, h);
    at += wide + 1 + ((seed >>> 20) % 3);
  }
}

function fitted(ctx: Ctx, text: string, x: number, y: number, wide: number, tall: number, font: string) {
  ctx.font = `400 100px ${font}`;
  const size = Math.min(tall, (wide / Math.max(1, ctx.measureText(text).width)) * 100);
  ctx.font = `400 ${size}px ${font}`;
  ctx.fillText(text, x, y);
  return size;
}

const front: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f, u = w / 100, s = STOCKS[f.rarity], tear = h - 58 * u, edge = 7 * u;
  ctx.fillStyle = f.surface(s.paper);
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, tear);
  ctx.clip();
  broadcast(ctx, f, s, w * 0.5, tear * 0.625, w * 1.05);
  ctx.restore();

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const words = (c.title ?? "").split(" "), lines = words.length > 1 ? [words[0], words.slice(1).join(" ")] : words;
  ctx.fillStyle = f.surface(s.paper);
  ctx.fillRect(0, 0, w, (lines.length > 1 ? 53 : 34) * u);
  ctx.fillStyle = f.surface(s.ink, s.foil === "print" ? "print" : "raised");
  let y = 6 * u;
  for (const line of lines) {
    y += 17.5 * u;
    fitted(ctx, line, edge - 0.8 * u, y, 87 * u, 20 * u, POSTER);
    y += 1.5 * u;
  }
  ctx.font = `500 ${3.5 * u}px ${MONO}`;
  ctx.fillText(c.kicker ?? "", edge, y + 4 * u, 86 * u);

  ctx.fillStyle = f.surface(s.paper);
  ctx.fillRect(0, tear - 13 * u, w, 13 * u);
  ctx.fillStyle = f.surface(s.ink);
  ctx.font = `500 ${3.5 * u}px ${MONO}`;
  ctx.fillText(c.text ?? "", edge, tear - 5 * u, 86 * u);

  for (let x = 9.5; x < 92; x += 3.4) {
    ctx.beginPath();
    ctx.arc(x * u, tear, 0.65 * u, 0, Math.PI * 2);
    ctx.fillStyle = f.surface(s.ink);
    ctx.fill();
  }
  for (const x of [0, w]) {
    ctx.beginPath();
    ctx.arc(x, tear, 5 * u, 0, Math.PI * 2);
    ctx.fillStyle = f.surface("#070d0f");
    ctx.fill();
    ctx.lineWidth = 0.5 * u;
    ctx.strokeStyle = f.surface(s.ink);
    ctx.stroke();
  }

  const facts = (c.facts ?? []).slice(0, 3);
  ctx.font = `400 100px ${POSTER}`;
  const size = Math.min(11 * u, ...facts.map((fact) => ((26 * u) / Math.max(1, ctx.measureText(fact.value).width)) * 100));
  facts.forEach((fact, i) => {
    const x = edge + i * 30 * u;
    ctx.fillStyle = f.surface(s.ink);
    ctx.font = `500 ${3.3 * u}px ${MONO}`;
    ctx.fillText(fact.label, x, tear + 10 * u, 27 * u);
    ctx.fillStyle = f.surface(s.ink, s.foil === "print" ? "print" : "raised");
    ctx.font = `400 ${size}px ${POSTER}`;
    ctx.fillText(fact.value, x - 0.4 * u, tear + 21.5 * u);
  });
  if (f.rarity === 4) {
    ctx.fillStyle = f.surface(PAPER);
    ctx.fillRect(edge - 1.5 * u, tear + 27 * u, 89 * u, 17 * u);
    ctx.fillStyle = f.surface("#14292d");
  }
  bars(ctx, `${c.title}${c.number}`, edge, tear + 28.5 * u, 86 * u, 14 * u);
  ctx.fillStyle = f.surface(s.ink);
  ctx.font = `500 ${3.3 * u}px ${MONO}`;
  ctx.fillText(c.number ?? "", edge, tear + 50 * u, 86 * u);
};

const back: FrameDraw = (ctx, f) => {
  const { width: w, height: h } = f, s = STOCKS[0];
  ctx.fillStyle = f.surface(s.sun);
  ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = w * 0.014;
  ctx.strokeStyle = f.surface(PAPER);
  rings(ctx, w / 2, h / 2, w * 0.036, 40, 3, 0.5, 0);
  ctx.stroke();
};

const ground: Exclude<PackDesign["pattern"], string | undefined> = (ctx, { width: w, height: h, layer: asked, colors }) => {
  const layer: Face["layer"] = asked === "mask" ? "mask" : "color", surface = surfaceFor(layer);
  ctx.fillStyle = surface(colors[0]);
  ctx.fillRect(0, 0, w, h);
  broadcast(ctx, { width: w, height: h, layer, surface }, { ...STOCKS[0], paper: colors[0], sun: colors[1], wave: colors[2], foil: "holo", petals: 5, swing: 0.62 }, w * 0.5, h * 0.6, w * 1.15);
  ctx.fillStyle = surface(colors[0]);
  ctx.fillRect(0, h * 0.08, w, h * 0.27);
};

export const longwave = defineTheme(flagship, {
  name: "longwave",
  colors: [PAPER, "#ff5a3d", "#17616b", "#ffbe3b"],
  ink: "#14363b",
  foil: "#17616b",
  fontFamily: POSTER,
  monoFamily: MONO,
  pack: { pattern: ground, finish: "satin", glow: "#ff5a3d", stamp: "none", lot: false },
  frame: front,
  back,
  card: {
    finish: { metal: 0, holo: 0, coat: 0.12, rough: 0.5 },
    holoPattern: "plain",
    texture: "none",
    corner: 0.03,
    edge: "#f4ead3",
    byRarity: { rare: { finish: { metal: 0, holo: 0, coat: 0.35, rough: 0.25 } }, epic: { finish: { metal: 0, holo: 0.05, coat: 0.5, rough: 0.16 } }, legendary: { finish: { metal: 0, holo: 0.06, coat: 0.6, rough: 0.12 }, edge: "#14292d" } },
  },
});
