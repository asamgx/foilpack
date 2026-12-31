import { defineTheme, flagship, surfaceFor, wrap, type CardContent, type FrameDraw, type PackDesign } from "@asamgx/foilpack";

type Ctx = CanvasRenderingContext2D;
type Face = Parameters<FrameDraw>[1];
type Sheet = Pick<Face, "layer" | "surface">;
type Hue = { ground: string; deep: string; mark: string; ink: string };

const ROUND = "'Unbounded', 'Arial Rounded MT Bold', 'Helvetica Neue', Arial, sans-serif";
const PLAIN = "'Instrument Sans', 'Helvetica Neue', Arial, sans-serif";
const TAU = Math.PI * 2;
const HUES: Hue[] = [
  { ground: "#ffd23f", deep: "#f3ab1c", mark: "#1b2a6b", ink: "#1b2a6b" },
  { ground: "#ff8fb1", deep: "#f2668f", mark: "#5b0f2e", ink: "#5b0f2e" },
  { ground: "#2f6bff", deep: "#1740c4", mark: "#fff3d6", ink: "#ffffff" },
  { ground: "#0fae7b", deep: "#067a58", mark: "#fff3d6", ink: "#ffffff" },
  { ground: "#1a1b4b", deep: "#0b0c2a", mark: "#ffd98a", ink: "#fff6e0" },
];
const SUN = "#ff6b3d";

const amount = (text = "") => Number(text.replace(/[^\d.]/g, "")) || 0;
const data = (c: CardContent) => {
  const given = (c.facts ?? []).map((f) => amount(f.value));
  return given.length > 2 ? given : [4, 6, 5, 8, 7, 10, 9, 12, 8, 6, 7, 11];
};

function bars(ctx: Ctx, f: Sheet, hue: Hue, values: number[], labels: string[], r: number) {
  const most = Math.max(...values, 1);
  values.forEach((v, i) => {
    const a = (i / values.length) * TAU - Math.PI / 2, from = r * 0.27, to = from + r * 0.56 * Math.max(0.02, v / most);
    ctx.lineCap = "round";
    ctx.lineWidth = Math.min(r * 0.12, (r * 1.5) / values.length);
    ctx.strokeStyle = f.surface(hue.deep);
    ctx.beginPath();
    ctx.moveTo(from * Math.cos(a), from * Math.sin(a));
    ctx.lineTo(r * 0.83 * Math.cos(a), r * 0.83 * Math.sin(a));
    ctx.stroke();
    ctx.strokeStyle = f.surface(v === most ? SUN : hue.mark, v === most ? "foil" : "raised");
    ctx.beginPath();
    ctx.moveTo(from * Math.cos(a), from * Math.sin(a));
    ctx.lineTo(to * Math.cos(a), to * Math.sin(a));
    ctx.stroke();
    ctx.fillStyle = f.surface(hue.ink);
    ctx.font = `700 ${r * 0.095}px ${ROUND}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText((labels[i] ?? "").charAt(0), r * 1.02 * Math.cos(a), r * 1.02 * Math.sin(a));
  });
}

function days(ctx: Ctx, f: Sheet, hue: Hue, streak: number, r: number) {
  for (let i = 0; i < 365; i++) {
    const a = i * 2.39996, d = r * Math.sqrt((i + 6) / 371), on = i < Math.min(365, streak);
    ctx.beginPath();
    ctx.arc(d * Math.cos(a), d * Math.sin(a), r * (on ? 0.036 : 0.022), 0, TAU);
    ctx.fillStyle = f.surface(on ? hue.mark : hue.deep, on ? "foil" : "print");
    ctx.fill();
  }
}

function arcs(ctx: Ctx, f: Sheet, hue: Hue, values: number[], r: number) {
  const shown = values.slice(0, 5), most = Math.max(...shown, 1);
  shown.forEach((v, i) => {
    const d = r * (0.94 - i * 0.165);
    ctx.lineCap = "round";
    ctx.lineWidth = r * 0.105;
    ctx.strokeStyle = f.surface(hue.deep);
    ctx.beginPath();
    ctx.arc(0, 0, d, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = f.surface(i ? hue.mark : SUN, i ? "raised" : "foil");
    ctx.beginPath();
    ctx.arc(0, 0, d, -Math.PI / 2, -Math.PI / 2 + TAU * 0.86 * (v / most));
    ctx.stroke();
  });
}

function tide(ctx: Ctx, f: Sheet, hue: Hue, values: number[], r: number) {
  const most = Math.max(...values, 1), n = values.length;
  for (let ring = 6; ring >= 1; ring--) {
    const at = (i: number) => {
      const a = (i / n) * TAU - Math.PI / 2, d = r * (ring / 6) * (0.42 + 0.58 * (values[((i % n) + n) % n] / most));
      return [d * Math.cos(a), d * Math.sin(a)];
    };
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const [x, y] = at(i), [px, py] = at(i - 1), [nx, ny] = at(i + 1), [bx, by] = at(i - 2);
      if (!i) ctx.moveTo(x, y);
      else ctx.bezierCurveTo(px + (x - bx) / 6, py + (y - by) / 6, x - (nx - px) / 6, y - (ny - py) / 6, x, y);
    }
    ctx.closePath();
    ctx.fillStyle = ring === 1 ? f.surface(SUN, "foil") : ring % 2 ? f.surface(hue.deep) : f.surface(hue.mark, "holo");
    ctx.fill();
  }
}

function system(ctx: Ctx, f: Sheet, hue: Hue, r: number, kind: "foil" | "holo") {
  ctx.fillStyle = f.surface(SUN, "foil");
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, TAU);
  ctx.fill();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU, to = r * (i % 2 ? 0.46 : 0.53);
    ctx.lineCap = "round";
    ctx.lineWidth = r * 0.028;
    ctx.strokeStyle = f.surface(SUN, "foil");
    ctx.beginPath();
    ctx.moveTo(r * 0.37 * Math.cos(a), r * 0.37 * Math.sin(a));
    ctx.lineTo(to * Math.cos(a), to * Math.sin(a));
    ctx.stroke();
  }
  ctx.lineWidth = r * 0.014;
  ctx.strokeStyle = f.surface(hue.mark, "foil");
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU - Math.PI / 2, x = r * 0.86 * Math.cos(a), y = r * 0.86 * Math.sin(a), d = r * 0.095, lit = (i / 12) * TAU;
    ctx.beginPath();
    ctx.arc(x, y, d * 1.35, 0, TAU);
    ctx.fillStyle = f.surface(hue.ground);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, d, 0, TAU);
    ctx.fillStyle = f.surface(hue.deep);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, d, -Math.PI / 2, Math.PI / 2);
    ctx.ellipse(x, y, d * Math.abs(Math.cos(lit)), d, 0, Math.PI / 2, -Math.PI / 2, Math.cos(lit) > 0);
    ctx.fillStyle = f.surface(hue.mark, kind);
    ctx.fill();
  }
}

const front: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c, rarity } = f, u = w / 100, hue = HUES[rarity], r = 37 * u;
  ctx.fillStyle = f.surface(hue.ground);
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, 52 * u);
  if (rarity === 0) bars(ctx, f, hue, data(c), (c.facts ?? []).map((x) => x.label), r * 0.93);
  if (rarity === 1) days(ctx, f, hue, amount(c.number), r);
  if (rarity === 2) arcs(ctx, f, hue, data(c), r);
  if (rarity === 3) tide(ctx, f, hue, data(c), r);
  if (rarity === 4) system(ctx, f, hue, r, "holo");
  ctx.restore();

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = f.surface(hue.ink);
  ctx.font = `600 ${4.2 * u}px ${PLAIN}`;
  ctx.fillText(c.kicker ?? "", 8 * u, 11 * u, 84 * u);
  ctx.font = `700 100px ${ROUND}`;
  const size = Math.min(19 * u, ((84 * u) / Math.max(1, ctx.measureText(c.number ?? "").width)) * 100);
  ctx.font = `700 ${size}px ${ROUND}`;
  ctx.fillStyle = f.surface(hue.ink, rarity > 1 ? "raised" : "print");
  ctx.fillText(c.number ?? "", 7 * u, h - 28.5 * u);
  ctx.fillStyle = f.surface(hue.ink);
  ctx.font = `700 ${5.4 * u}px ${ROUND}`;
  ctx.fillText(c.title ?? "", 8 * u, h - 18.5 * u, 84 * u);
  ctx.font = `500 ${4.2 * u}px ${PLAIN}`;
  wrap(ctx, c.text ?? "", 8 * u, h - 12 * u, 84 * u, 5.4 * u, 2);
};

const back: FrameDraw = (ctx, f) => {
  const { width: w, height: h } = f, hue = HUES[4];
  ctx.fillStyle = f.surface(hue.ground);
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  system(ctx, f, hue, w * 0.4, "foil");
  ctx.restore();
};

const ground: Exclude<PackDesign["pattern"], string | undefined> = (ctx, { width: w, height: h, layer: asked, colors }) => {
  const layer: Face["layer"] = asked === "mask" ? "mask" : "color", surface = surfaceFor(layer);
  ctx.fillStyle = surface(colors[0]);
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h * 0.41);
  system(ctx, { layer, surface }, { ground: colors[0], deep: colors[1], mark: colors[2], ink: colors[3] }, w * 0.42, "holo");
  ctx.restore();
};

export const orbit = defineTheme(flagship, {
  name: "orbit",
  colors: ["#1a1b4b", "#0b0c2a", "#ffd98a", "#fff6e0"],
  ink: "#fff6e0",
  foil: "#ffd98a",
  fontFamily: ROUND,
  pack: { pattern: ground, finish: "satin", glow: "#ffd23f", stamp: "title", lot: false },
  frame: front,
  back,
  card: {
    finish: { metal: 0, holo: 0, coat: 0.35, rough: 0.28 },
    holoPattern: "plain",
    texture: "none",
    corner: 0.07,
    edge: "#fff6e0",
    byRarity: { legendary: { finish: { metal: 0, holo: 0.03, coat: 0.6, rough: 0.12 }, edge: "#ffd98a", glowColor: "#ffc54d" } },
  },
});
