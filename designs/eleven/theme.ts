import { cover, defineTheme, flagship, surfaceFor, type FrameDraw, type PackDesign } from "@asamgx/foilpack";

type Ctx = CanvasRenderingContext2D;
type Face = Parameters<FrameDraw>[1];
type Grade = { dark: string; mid: string; light: string; ink: string; metal: string; foil: "holo" | "metal" };

const FONT = "'Saira Condensed', 'Arial Narrow', 'Helvetica Neue', Arial, sans-serif";
const GRADES: Grade[] = [
  { dark: "#2a1209", mid: "#8a4a26", light: "#e0a071", ink: "#ffe6d2", metal: "#e79d68", foil: "metal" },
  { dark: "#1c222b", mid: "#75818f", light: "#e6edf4", ink: "#ffffff", metal: "#e2e9f0", foil: "metal" },
  { dark: "#3a2502", mid: "#b57d12", light: "#ffe28a", ink: "#fff6d8", metal: "#ffd05a", foil: "metal" },
  { dark: "#3a2502", mid: "#b57d12", light: "#ffe28a", ink: "#fff6d8", metal: "#ffd05a", foil: "holo" },
  { dark: "#07040f", mid: "#3b1a8c", light: "#ff5a3c", ink: "#ffffff", metal: "#ffd9a0", foil: "holo" },
];

function burst(ctx: Ctx, f: Pick<Face, "width" | "height" | "layer" | "surface">, g: Grade, cx: number, cy: number) {
  const { width: w, height: h, layer } = f, n = 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.06, b = a + ((i % 3) + 1.2) * 0.055;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + h * 1.2 * Math.cos(a), cy + h * 1.2 * Math.sin(a));
    ctx.lineTo(cx + h * 1.2 * Math.cos(b), cy + h * 1.2 * Math.sin(b));
    ctx.closePath();
    if (layer === "color") {
      ctx.globalAlpha = 0.18 + 0.2 * ((i * 7) % 5) / 4;
      ctx.fillStyle = i % 2 ? g.light : g.dark;
    } else ctx.fillStyle = g.foil === "holo" ? (i % 2 ? "#00c800" : "#003c00") : i % 2 ? "#960000" : "#1e0000";
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 5; i++) {
    const x = w * (1.02 - i * 0.075), s = w * 0.018;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + s, 0);
    ctx.lineTo(x + s - h * 0.36, h);
    ctx.lineTo(x - h * 0.36, h);
    ctx.closePath();
    ctx.globalAlpha = layer === "color" ? 0.35 : 1;
    ctx.fillStyle = f.surface(g.light, "foil");
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

type Club = { shape: string; field: string; second: string; emblem: string; flag: [string, string, string]; bars: "across" | "down" };

const SHIELD = "M50 0 96 14V62Q96 96 50 118 4 96 4 62V14Z";
const CLUBS: Record<string, Club> = {
  "Ironbridge Athletic": {
    shape: "M8 6H92V70Q92 100 50 118 8 100 8 70Z",
    field: "#5b1420",
    second: "#7d2030",
    emblem: "M14 62H86V69H14ZM18 60Q50 16 82 60H75Q50 27 25 60ZM33 47H36V62H33ZM48.5 36H51.5V62H48.5ZM64 47H67V62H64ZM20 69H28V84H20ZM72 69H80V84H72ZM34 78Q42 73 50 78T66 78V82Q58 87 50 82T34 82Z",
    flag: ["#22303f", "#a8364a", "#22303f"],
    bars: "down",
  },
  "Northfell Rovers": {
    shape: "M50 2 94 24V78L50 118 6 78V24Z",
    field: "#123a36",
    second: "#1c564f",
    emblem: "M12 80 40 40 52 57 62 44 88 80H72L62 65 55 75 40 55 24 80ZM50 13 53.5 23H64L55.500 29.500 58.500 39.500 50 33.500 41.500 39.500 44.500 29.500 36 23H46.500Z",
    flag: ["#e9eef2", "#1f6b62", "#e9eef2"],
    bars: "across",
  },
  "Sol Meridian": {
    shape: "M50 4A54 54 0 0 1 50 114 54 54 0 0 1 50 4Z",
    field: "#8a2f0c",
    second: "#b0471a",
    emblem: "",
    flag: ["#e2683c", "#ffe2a0", "#4a2668"],
    bars: "across",
  },
  "Harbour Lights": {
    shape: SHIELD,
    field: "#10244f",
    second: "#1b3a7a",
    emblem: "M44 38H56L61 86H39ZM41 32H59V36H41ZM45 22H55V30H45ZM50 13 58 20H42ZM60 23 84 14V22L60 27ZM60 29 84 33V41L60 32ZM40 23 16 14V22L40 27ZM40 29 16 33V41L40 32ZM22 90Q36 83 50 90T78 90V95Q64 102 50 95T22 95Z",
    flag: ["#1c3f86", "#ff8a5c", "#1c3f86"],
    bars: "across",
  },
};
const clubOf = (name?: string) => CLUBS[name ?? ""] ?? CLUBS["Harbour Lights"];

const sun = (() => {
  let d = "M50 41A18 18 0 0 1 50 77 18 18 0 0 1 50 41Z";
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, r = i % 2 ? 35 : 43, at = (t: number, q: number) => `${(50 + q * Math.cos(t)).toFixed(1)} ${(59 + q * Math.sin(t)).toFixed(1)}`;
    d += `M${at(a - 0.12, 23)}L${at(a, r)}L${at(a + 0.12, 23)}Z`;
  }
  return d;
})();

function flag(ctx: Ctx, f: Face, club: Club, x: number, y: number, w: number) {
  const h = w * 0.66;
  club.flag.forEach((color, i) => {
    ctx.fillStyle = f.surface(color);
    if (club.bars === "down") ctx.fillRect(x + (w / 3) * i, y, w / 3 + 0.5, h);
    else ctx.fillRect(x, y + (h / 3) * i, w, h / 3 + 0.5);
  });
}

function crest(ctx: Ctx, f: Pick<Face, "surface" | "layer">, club: Club, metal: string, x: number, y: number, w: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 100, w / 100);
  const shape = new Path2D(club.shape);
  if (f.layer === "color") {
    ctx.shadowColor = "rgba(0,0,0,.55)";
    ctx.shadowBlur = w * 0.09;
  }
  ctx.fillStyle = f.surface(metal, "foil");
  ctx.fill(shape);
  ctx.shadowColor = "transparent";
  ctx.translate(50, 59);
  ctx.scale(0.87, 0.87);
  ctx.translate(-50, -59);
  ctx.fillStyle = f.surface(club.field);
  ctx.fill(shape);
  ctx.save();
  ctx.clip(shape);
  ctx.fillStyle = f.surface(club.second);
  for (let i = 0; i < 4; i++) ctx.fillRect(9 + i * 24, 0, 12, 118);
  ctx.restore();
  ctx.fillStyle = f.surface(metal, "foil");
  ctx.fill(new Path2D(club.emblem || sun));
  ctx.restore();
}

const front: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c, layer } = f, u = w / 100, g = GRADES[f.rarity], club = clubOf(c.text), color = layer === "color";
  const base = ctx.createLinearGradient(0, 0, w * 0.7, h);
  base.addColorStop(0, g.light);
  base.addColorStop(0.45, g.mid);
  base.addColorStop(1, g.dark);
  ctx.fillStyle = color ? base : g.foil === "holo" ? "#002800" : "#500000";
  ctx.fillRect(0, 0, w, h);
  burst(ctx, f, g, w * 0.63, h * 0.34);
  if (f.art) cover(ctx, f.art, 0, 0, w, h * 0.72);

  const foot = ctx.createLinearGradient(0, h * 0.58, 0, h * 0.72);
  foot.addColorStop(0, color ? `${g.dark}00` : "#00000000");
  foot.addColorStop(1, color ? g.dark : "#000");
  ctx.fillStyle = foot;
  ctx.fillRect(0, h * 0.58, w, h * 0.42);
  const side = ctx.createLinearGradient(0, 0, w * 0.42, 0);
  side.addColorStop(0, color ? `${g.dark}d9` : "#000000e6");
  side.addColorStop(1, color ? `${g.dark}00` : "#00000000");
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, w * 0.42, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = f.surface(g.metal, "foil");
  ctx.font = `700 ${27 * u}px ${FONT}`;
  ctx.fillText(c.number ?? "", 19 * u, 30 * u, 29 * u);
  ctx.fillStyle = f.surface(g.ink, "raised");
  ctx.font = `700 ${9.5 * u}px ${FONT}`;
  ctx.fillText(c.kicker ?? "", 19 * u, 41 * u, 26 * u);
  flag(ctx, f, club, 12 * u, 46.5 * u, 14 * u);
  if (f.art) crest(ctx, f, club, g.metal, 12 * u, 59 * u, 14 * u);
  else crest(ctx, f, club, g.metal, 38 * u, 16 * u, 53 * u);

  ctx.fillStyle = f.surface(g.ink, "raised");
  ctx.font = `700 ${14.5 * u}px ${FONT}`;
  ctx.fillText(c.title ?? "", w / 2, h - 34.5 * u, 86 * u);
  ctx.fillStyle = f.surface(g.metal, "foil");
  ctx.fillRect(9 * u, h - 30.5 * u, 82 * u, 0.6 * u);
  (c.facts ?? []).slice(0, 6).forEach((fact, i) => {
    const x = (14.5 + i * 14.2) * u;
    ctx.fillStyle = f.surface(g.metal, "foil");
    ctx.font = `700 ${10 * u}px ${FONT}`;
    ctx.fillText(fact.value, x, h - 17.5 * u, 13 * u);
    ctx.fillStyle = f.surface(g.ink);
    ctx.font = `700 ${4.6 * u}px ${FONT}`;
    ctx.fillText(fact.label, x, h - 11.5 * u, 13 * u);
  });

  ctx.lineWidth = 1.3 * u;
  ctx.strokeStyle = f.surface(g.metal, "foil");
  ctx.beginPath();
  ctx.roundRect(2.6 * u, 2.6 * u, w - 5.2 * u, h - 5.2 * u, 3.5 * u);
  ctx.stroke();
};

const ELEVEN = "M0 0H17L30 27 43 0H60L39 42 60 84H43L30 57 17 84H0L21 42ZM68 0H84V84H68Z";

function monogram(ctx: Ctx, surface: Face["surface"], metal: string, x: number, y: number, w: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 84, w / 84);
  ctx.fillStyle = surface(metal, "foil");
  ctx.fill(new Path2D(ELEVEN));
  ctx.restore();
}

const back: FrameDraw = (ctx, f) => {
  const { width: w, height: h } = f, g = GRADES[4], u = w / 100;
  ctx.fillStyle = f.layer === "color" ? g.dark : "#000";
  ctx.fillRect(0, 0, w, h);
  burst(ctx, f, g, w / 2, h / 2);
  monogram(ctx, f.surface, g.metal, w * 0.29, h / 2 - w * 0.21, w * 0.42);
  ctx.lineWidth = 1.3 * u;
  ctx.strokeStyle = f.surface(g.metal, "foil");
  ctx.beginPath();
  ctx.roundRect(2.6 * u, 2.6 * u, w - 5.2 * u, h - 5.2 * u, 3.5 * u);
  ctx.stroke();
};

const ground: Exclude<PackDesign["pattern"], string | undefined> = (ctx, { width: w, height: h, layer: asked, foil }) => {
  const layer: Face["layer"] = asked === "mask" ? "mask" : "color", surface = surfaceFor(layer), g = GRADES[4];
  const base = ctx.createLinearGradient(w, 0, 0, h);
  base.addColorStop(0, "#c8321f");
  base.addColorStop(0.45, g.mid);
  base.addColorStop(1, g.dark);
  ctx.fillStyle = layer === "color" ? base : "#001e00";
  ctx.fillRect(0, 0, w, h);
  burst(ctx, { width: w, height: h, layer, surface }, g, w / 2, h * 0.42);
  monogram(ctx, surface, foil, w * 0.2, h * 0.42 - w * 0.3, w * 0.6);
  const foot = ctx.createLinearGradient(0, h * 0.62, 0, h * 0.8);
  foot.addColorStop(0, layer === "color" ? `${g.dark}00` : "#00000000");
  foot.addColorStop(1, layer === "color" ? g.dark : "#000");
  ctx.fillStyle = foot;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);
};

export const eleven = defineTheme(flagship, {
  name: "eleven",
  colors: ["#07040f", "#3b1a8c", "#ff5a3c", "#ffffff"],
  ink: "#ffffff",
  foil: "#ffd9a0",
  fontFamily: FONT,
  pack: { pattern: ground, glow: "#ff5a3c", stamp: "title", lot: false },
  frame: front,
  back,
  card: { finish: { metal: 0.04, holo: 0, coat: 0.4, rough: 0.16 }, holoPattern: "lines", texture: "none", corner: 0.05, edge: "#ffd05a", byRarity: {} },
});
