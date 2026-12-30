import { cover, defineTheme, flagship, type CardContent, type FrameDraw, type PackDesign, type Theme } from "@asamgx/foilpack/core";

const SERIF = '"Libre Caslon Condensed Variable"';
export const MONO = '"Martian Mono Variable"';
const GOLD = "#f3c878";
const NIGHT = "#05030d";
export const LOGO = "M20 6H80V28L20 64ZM80 42V94H20V78Z";

type Ctx = CanvasRenderingContext2D;
type Picture = HTMLImageElement | HTMLCanvasElement;

export interface CardSet {
  theme: Theme;
  design: PackDesign;
  cards: { content: CardContent; pictures: string[] }[];
  /** What the sealed pack is printed with. */
  pictures: string[];
  fonts: string[];
}

/** The pictures that are here, by name. */
export const arrived = new Map<string, Picture>();
const loading = new Map<string, Promise<void>>();

/** The address of a picture in `pictures/`, by its name. */
export const pictureUrl = (name: string) => new URL(`./pictures/${name}.webp`, import.meta.url).href;

/** Settles when the pictures are here or have failed. What is printed before that has no picture. */
export const loadPictures = (names: string[]) => Promise.all(names.map((name) => {
  if (!loading.has(name)) {
    const img = new Image();
    img.src = pictureUrl(name);
    loading.set(name, img.decode().then(() => void arrived.set(name, img), () => void loading.delete(name)));
  }
  return loading.get(name);
}));

export const loadFonts = (names: string[]) => Promise.all(names.map((name) => document.fonts.load(name).catch(() => [])));

function picture(name: string, color: boolean) {
  const art = arrived.get(name), foil = arrived.get(`${name}-foil`);
  return art && foil && (color ? art : foil);
}

function cutOut(name: string, color: boolean) {
  const key = `${name}-${color}`, shape = arrived.get(`${name}-shape`), from = picture(name, color);
  if (arrived.has(key) || !shape || !from) return arrived.get(key);
  const c = document.createElement("canvas");
  c.width = shape.width;
  c.height = shape.height;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(shape, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.drawImage(from, 0, 0, c.width, c.height);
  arrived.set(key, c);
  return c;
}

function shade(ctx: Ctx, w: number, h: number, clear: number, full: number, color: string) {
  const g = ctx.createLinearGradient(0, h * clear, 0, h * full);
  g.addColorStop(0, `${color}00`);
  g.addColorStop(1, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, h * Math.min(clear, full), w, h);
}

function star(ctx: Ctx, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, q = i % 2 ? r * 0.33 : r;
    ctx.lineTo(x + q * Math.sin(a), y - q * Math.cos(a));
  }
  ctx.fill();
}

function border(ctx: Ctx, w: number, h: number, m: number, r: number) {
  const q = Math.PI / 2;
  ctx.beginPath();
  ctx.arc(w - m, m, r, 2 * q, q, true);
  ctx.arc(w - m, h - m, r, -q, 2 * q, true);
  ctx.arc(m, h - m, r, 0, -q, true);
  ctx.arc(m, m, r, q, 0, true);
  ctx.closePath();
  ctx.stroke();
}

function spaced(ctx: Ctx, size: number) {
  ctx.font = `800 ${size}px ${MONO}`;
  ctx.letterSpacing = `${-0.07 * size}px`;
}

const relicFront: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content, layer } = f, u = w / 100, color = layer === "color";
  const name = RELICS.find(([, title]) => title === content.title)![0];
  const art = picture(name, color), shape = cutOut(name, color);
  ctx.fillStyle = f.surface("#0b0722");
  ctx.fillRect(0, 0, w, h);
  if (art) cover(ctx, art, 0, 0, w, h);
  if (color) shade(ctx, w, h, 0.17, 0, NIGHT);
  shade(ctx, w, h, color ? 0.66 : 0.72, color ? 1 : 0.9, color ? NIGHT : "#000000");

  ctx.strokeStyle = ctx.fillStyle = f.surface(GOLD, "foil");
  ctx.lineWidth = 0.9 * u;
  border(ctx, w, h, 5 * u, 7 * u);
  ctx.lineWidth = 0.32 * u;
  border(ctx, w, h, 7 * u, 7 * u);
  for (const x of [6.6 * u, w - 6.6 * u]) for (const y of [6.6 * u, h - 6.6 * u]) star(ctx, x, y, 2.3 * u);

  if (shape) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h * 0.74);
    ctx.clip();
    cover(ctx, shape, 0, 0, w, h);
    ctx.restore();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = f.surface(GOLD, "foil");
  ctx.font = `600 ${7 * u}px ${SERIF}`;
  ctx.fillText(content.number ?? "", w / 2, 14.5 * u);
  for (let i = 0; i <= f.rarity; i++) star(ctx, w / 2 + (i - f.rarity / 2) * 5 * u, h - 11 * u, 1.7 * u);
  ctx.fillStyle = f.surface("#fff6e2", "raised");
  ctx.font = `400 ${16.5 * u}px ${SERIF}`;
  ctx.fillText(content.title ?? "", w / 2, h - 16.5 * u, 78 * u);
};

export const relicBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h } = f, u = w / 100;
  ctx.fillStyle = f.surface("#0b0722");
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = ctx.fillStyle = f.surface(GOLD, "raised");
  ctx.lineWidth = 0.7 * u;
  border(ctx, w, h, 5 * u, 7 * u);
  ctx.lineWidth = 0.35 * u;
  ctx.translate(w / 2, h / 2);
  ctx.beginPath();
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18, r = (i % 3 ? 27 : 36) * u;
    ctx.moveTo(17 * u * Math.cos(a), 17 * u * Math.sin(a));
    ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  for (const r of [15, 17, 38]) {
    ctx.moveTo(r * u, 0);
    ctx.arc(0, 0, r * u, 0, Math.PI * 2);
  }
  ctx.stroke();
  star(ctx, 0, 0, 12 * u);
};

function logo(ctx: Ctx, x: number, y: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fill(new Path2D(LOGO));
  ctx.restore();
}

const machineFront: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content, layer } = f, u = w / 100, color = layer === "color";
  const [name, , , , , ink, ground] = MACHINES.find(([, title]) => title === content.title)!;
  const art = picture(name, color);
  ctx.fillStyle = f.surface(name === "bloom" ? "#c9c4ec" : "#000");
  ctx.fillRect(0, 0, w, h);
  if (art) cover(ctx, art, -6 * u, -h * (name === "field" ? 0.06 : 0.1), w * 1.12, h * 1.12);
  if (!color) shade(ctx, w, h, 0.66, 0.8, "#000000");
  else if (ground) shade(ctx, w, h, 0.62, 1.02, ground);

  ctx.fillStyle = f.surface(ink, "raised");
  ctx.textBaseline = "alphabetic";
  const lines = (content.title ?? "").split(" ");
  let size = 14.5 * u;
  spaced(ctx, size);
  size *= Math.min(1, (86 * u) / Math.max(...lines.map((t) => ctx.measureText(t).width)));
  spaced(ctx, size);
  lines.forEach((t, i) => ctx.fillText(t, 6.5 * u, h - 15.5 * u - (lines.length - 1 - i) * size * 1.02));
  logo(ctx, 5.3 * u, 5.7 * u, 0.085 * u);
  ctx.letterSpacing = "0px";
  ctx.textAlign = "right";
  ctx.font = `800 ${6.4 * u}px ${MONO}`;
  ctx.fillText(content.number ?? "", w - 7 * u, 12 * u);

  ctx.fillStyle = f.surface(ink);
  ctx.font = `500 ${3.5 * u}px ${MONO}`;
  ctx.fillText((content.rarity ?? "").replace(/^./, (c) => c.toUpperCase()), w - 7 * u, h - 7.5 * u);
  ctx.textAlign = "left";
  const fact = content.facts?.[0];
  if (fact) ctx.fillText(`${fact.label} ${fact.value}`, 7 * u, h - 7.5 * u);
};

const machineBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h } = f, s = w / 180;
  ctx.fillStyle = f.surface("#000");
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = f.surface("#e9ebf5", "raised");
  logo(ctx, w / 2 - 50 * s, h / 2 - 50 * s, s);
};

const printed = (title: string, name: string, stamped: boolean): PackDesign => ({
  title,
  finish: "gloss",
  glow: false,
  draw(ctx, { width: w, height: h, layer }) {
    const color = layer === "color", art = picture(name, color);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    if (art) cover(ctx, art, -w * 0.12, -h * 0.02, w * 1.24, h * 0.98);
    if (color) {
      shade(ctx, w, h, 0.58, 0.98, NIGHT);
      shade(ctx, w, h, 0.2, 0, NIGHT);
    }
    ctx.fillStyle = stamped ? (color ? GOLD : "#ff00ff") : color ? "#fff" : "#0000ff";
    ctx.textAlign = "center";
    const set = (size: number) => (stamped ? (ctx.font = `400 ${size}px ${SERIF}`) : spaced(ctx, size));
    set(w * 0.3);
    set((w * 0.3 * w * (stamped ? 0.72 : 0.82)) / ctx.measureText(title).width);
    ctx.fillText(title, w / 2, h * 0.84);
  },
});

const finish = { metal: 0, holo: 0.03, coat: 0.38, rough: 0.14 };

const relics = defineTheme(flagship, {
  name: "relics",
  colors: ["#0b0722", "#2a1a66", GOLD, "#fff6e2"],
  ink: "#fff6e2",
  foil: GOLD,
  frame: relicFront,
  back: relicBack,
  card: { finish, holoPattern: "ice", texture: "none", corner: 0.05, edge: GOLD, byRarity: {} },
});

const machines = defineTheme(flagship, {
  name: "machines",
  colors: ["#000000", "#1a5aff", "#ffffff", "#ffffff"],
  ink: "#ffffff",
  foil: "#e9ebf5",
  frame: machineFront,
  back: machineBack,
  card: { finish, holoPattern: "lines", texture: "none", corner: 0.05, edge: "#cfd6ea", byRarity: {} },
});

const RELICS: [string, string, string, string][] = [
  ["moon", "Tidekeeper", "I", "rare"],
  ["eye", "The Witness", "II", "legendary"],
  ["gate", "Threshold", "III", "epic"],
  ["knot", "The Coil", "IV", "legendary"],
];

const MACHINES: [string, string, string, string, string, string, string?][] = [
  ["core", "Engine Zero", "legendary", "Output", "9.4 PW", "#ffffff", "#01040f"],
  ["flux", "Quicksilver", "epic", "State", "Liquid", "#ffffff", "#6b0638"],
  ["bloom", "Glass Garden", "rare", "Petals", "62", "#1b0f5c"],
  ["field", "Still Point", "epic", "Range", "0.0 m", "#ffffff", "#01040f"],
];

const LEAVES_FRAME = ["moon", "eye", "knot"];
const files = (name: string) => [name, `${name}-foil`, ...(LEAVES_FRAME.includes(name) ? [`${name}-shape`] : [])];

/** Two packs with their cards. The pictures were modelled for foilpack. */
export const SETS: CardSet[] = [
  {
    theme: relics,
    design: printed("Relics", "eye", true),
    pictures: ["eye", "eye-foil"],
    fonts: [`400 40px ${SERIF}`, `600 40px ${SERIF}`],
    cards: RELICS.map(([name, title, number, rarity]) => ({ content: { title, number, rarity }, pictures: files(name) })),
  },
  {
    theme: machines,
    design: printed("Machines", "core", false),
    pictures: ["core", "core-foil"],
    fonts: [`500 40px ${MONO}`, `800 40px ${MONO}`],
    cards: MACHINES.map(([name, title, rarity, label, value], i) => ({ content: { title, rarity, number: `0${i + 1}`, facts: [{ label, value }] }, pictures: files(name) })),
  },
];
