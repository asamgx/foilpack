import { cover, defineTheme, flagship, surfaceFor, type FrameDraw, type PackDesign } from "@asamgx/foilpack";

type Ctx = CanvasRenderingContext2D;
type Face = Parameters<FrameDraw>[1];
type Sheet = Pick<Face, "width" | "height" | "layer" | "surface">;

const SERIF = "'Libre Caslon Condensed', Didot, Georgia, serif";
const INK = "#fff1d6";
const TAU = Math.PI * 2;
const GOLD = "#e9b850";

const shades = {
  night: { sky: ["#0a2f4f", "#04101f"], sea: ["#0f5d78", "#0a3a5c", "#072744"], line: "#bfe9ee", sun: "#e23a1c" },
  print: { sky: ["#e9dcc0", "#d9c49a"], sea: ["#2b6f83", "#1f566d", "#163f57"], line: "#f3e8cf", sun: "#d8402a" },
  gold: { sky: ["#c98f2c", "#8a5512"], sea: ["#d9a13a", "#c08727", "#a56d1a"], line: "#ffe9ac", sun: "#f3cf77" },
  one: { sky: ["#3a1020", "#0a0208"], sea: ["#7a1230", "#560c28", "#36081d"], line: "#ffd98a", sun: "#ffcf6a" },
};
type Shade = (typeof shades)["night"];

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function fall(ctx: Ctx, y0: number, y1: number, from: string, to: string) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  return g;
}

function sea(ctx: Ctx, f: Sheet, s: Shade, top: number, foil: "holo" | "metal") {
  const { width: w, height: h } = f, u = w / 100, r = 12.5 * u;
  for (let row = 0; top + row * r * 0.42 < h + r; row++) {
    const y = top + row * r * 0.42;
    for (let i = -1; i <= 9; i++) {
      const x = (i + (row % 2) / 2) * r * 2 * 0.98;
      for (let k = 0; k < 5; k++) {
        const q = r * (1 - k * 0.19);
        ctx.beginPath();
        ctx.arc(x, y, q, Math.PI, TAU);
        ctx.closePath();
        if (f.layer === "color") ctx.fillStyle = s.sea[(k + row) % 3];
        else ctx.fillStyle = k % 2 ? "#000" : foil === "holo" ? "#009a00" : "#8c0000";
        ctx.fill();
        ctx.lineWidth = (k ? 0.28 : 0.6) * u;
        ctx.strokeStyle = f.surface(s.line, k ? "raised" : "foil");
        ctx.stroke();
      }
    }
  }
}

function rays(ctx: Ctx, x: number, y: number, r0: number, r1: number, n: number, share = 0.5) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + share) / n) * TAU;
    ctx.moveTo(x + r0 * Math.cos(a), y + r0 * Math.sin(a));
    ctx.lineTo(x + r1 * Math.cos(a), y + r1 * Math.sin(a));
    ctx.lineTo(x + r1 * Math.cos(b), y + r1 * Math.sin(b));
    ctx.lineTo(x + r0 * Math.cos(b), y + r0 * Math.sin(b));
    ctx.closePath();
  }
}

function spirals(ctx: Ctx, f: Face, x: number, y: number) {
  const reach = f.height * 0.95, u = f.width / 100;
  for (const way of [-1, 1]) {
    for (let i = 0; i < 44; i++) {
      ctx.beginPath();
      for (let k = 0; k <= 60; k++) {
        const q = k / 60, a = (i / 44) * TAU + way * q * 2.1, r = 3 * u + reach * q ** 1.25;
        ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
      }
      ctx.lineWidth = (way > 0 ? 0.8 : 2.2) * u;
      ctx.strokeStyle = f.layer === "color" ? (way > 0 ? "#ffd27a" : "#e2453a") : way > 0 ? "#c800a0" : "#00f000";
      ctx.stroke();
    }
  }
}

function animal(ctx: Ctx, f: Face, x: number, y: number, w: number, h: number, tint?: [string, string]) {
  if (!f.art) return;
  if (f.layer === "color") {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.55)";
    ctx.shadowBlur = 5 * (f.width / 100);
    ctx.shadowOffsetY = 1.6 * (f.width / 100);
    if (!tint) cover(ctx, f.art, x, y, w, h);
    else {
      const c = document.createElement("canvas");
      c.width = Math.round(w);
      c.height = Math.round(h);
      const g = c.getContext("2d")!;
      cover(g, f.art, 0, 0, c.width, c.height);
      if (tint[1] === INK) {
        g.globalCompositeOperation = "difference";
        g.fillStyle = "#fff";
        g.fillRect(0, 0, c.width, c.height);
      }
      g.globalCompositeOperation = "color";
      g.fillStyle = tint[0];
      g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = "multiply";
      g.fillStyle = tint[1];
      g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = "destination-in";
      cover(g, f.art, 0, 0, c.width, c.height);
      ctx.drawImage(c, x, y);
    }
    ctx.restore();
  } else cover(ctx, f.art, x, y, w, h);
}

function words(ctx: Ctx, f: Face, ink: string, foil: string, plate: boolean) {
  const { width: w, height: h, content: c } = f, u = w / 100;
  if (f.layer === "color" && !plate) {
    ctx.fillStyle = fall(ctx, h * 0.7, h, "rgba(3,8,18,0)", "rgba(3,8,18,.88)");
    ctx.fillRect(0, h * 0.7, w, h * 0.3);
  } else if (!plate) {
    ctx.fillStyle = fall(ctx, h * 0.72, h * 0.88, "rgba(0,0,0,0)", "rgba(0,0,0,.92)");
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
  }
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = f.surface(foil, "foil");
  ctx.font = `700 ${13.5 * u}px ${SERIF}`;
  ctx.fillText(c.title ?? "", 7.5 * u, h - 16.5 * u, 85 * u);
  if (f.layer !== "color") return;
  ctx.fillStyle = ink;
  ctx.font = `italic 400 ${4.1 * u}px ${SERIF}`;
  ctx.fillText(c.text ?? "", 8 * u, h - 10.4 * u, 84 * u);
  ctx.font = `400 ${3.3 * u}px ${SERIF}`;
  ctx.fillText(c.kicker ?? "", 8 * u, h - 5.6 * u, 56 * u);
  ctx.textAlign = "right";
  ctx.fillText(c.number ?? "", w - 8 * u, h - 5.6 * u);
}

function edge(ctx: Ctx, f: Face, color: string) {
  const { width: w, height: h } = f, u = w / 100;
  ctx.strokeStyle = f.surface(color, "foil");
  ctx.lineWidth = 1.1 * u;
  rounded(ctx, 3 * u, 3 * u, w - 6 * u, h - 6 * u, 3.4 * u);
  ctx.stroke();
}

const firstPrinting: FrameDraw = (ctx, f) => {
  const { width: w, height: h } = f, u = w / 100, s = shades.print;
  ctx.fillStyle = f.surface("#efe4cb");
  ctx.fillRect(0, 0, w, h);
  const x = 7 * u, y = 7 * u, pw = w - 14 * u, ph = h * 0.655;
  ctx.save();
  rounded(ctx, x, y, pw, ph, 1.5 * u);
  ctx.clip();
  ctx.fillStyle = f.layer === "color" ? fall(ctx, y, y + ph, "#274d73", "#0d2039") : "#00b400";
  ctx.fillRect(x, y, pw, ph);
  const cx = x + pw * 0.52, cy = y + ph * 0.38;
  rays(ctx, cx, cy, 0, h, 36);
  ctx.fillStyle = f.layer === "color" ? "rgba(150,205,225,.20)" : "#005a00";
  ctx.fill();
  sea(ctx, f, s, y + ph * 0.86, "metal");
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, y + ph + 2 * u);
  ctx.clip();
  animal(ctx, f, x + pw * 0.05, y - 1 * u, pw * 0.98, ph * 1.06);
  ctx.restore();
  ctx.strokeStyle = f.surface("#b98a3a", "foil");
  ctx.lineWidth = 0.9 * u;
  rounded(ctx, x, y, pw, ph, 1.5 * u);
  ctx.stroke();
  words(ctx, f, "#3a2f22", "#7c2413", true);
};

const fullArt: FrameDraw = (ctx, f) => {
  const { width: w, height: h } = f, u = w / 100, s = shades.night, cx = w * 0.53, cy = h * 0.33;
  ctx.fillStyle = f.layer === "color" ? fall(ctx, 0, h, s.sky[0], s.sky[1]) : "#003c00";
  ctx.fillRect(0, 0, w, h);
  rays(ctx, cx, cy, 34 * u, h, 60);
  ctx.fillStyle = f.layer === "color" ? "rgba(120,215,225,.16)" : "#00b400";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 33 * u, 0, TAU);
  ctx.fillStyle = f.layer === "color" ? fall(ctx, cy - 33 * u, cy + 33 * u, "#ff6a3a", "#b0161c") : "#003200";
  ctx.fill();
  ctx.lineWidth = 0.8 * u;
  ctx.strokeStyle = f.surface(GOLD, "foil");
  ctx.stroke();
  sea(ctx, f, s, h * 0.6, "holo");
  animal(ctx, f, -3 * u, -3 * u, w * 1.06, h);
  words(ctx, f, "#e8f4f2", GOLD, false);
  edge(ctx, f, GOLD);
};

const allGold: FrameDraw = (ctx, f) => {
  const { width: w, height: h } = f, u = w / 100, s = shades.gold, cx = w * 0.53, cy = h * 0.33;
  ctx.fillStyle = f.layer === "color" ? fall(ctx, 0, h, s.sky[0], s.sky[1]) : "#a00000";
  ctx.fillRect(0, 0, w, h);
  rays(ctx, cx, cy, 30 * u, h, 90, 0.4);
  ctx.fillStyle = f.surface("#f0c566", "foil");
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 29 * u, 0, TAU);
  ctx.fillStyle = f.layer === "color" ? "#f6d583" : "#960000";
  ctx.fill();
  for (let k = 1; k < 7; k++) {
    ctx.beginPath();
    ctx.arc(cx, cy, (29 - k * 3.4) * u, 0, TAU);
    ctx.lineWidth = 0.35 * u;
    ctx.strokeStyle = f.surface("#a8701c", "raised");
    ctx.stroke();
  }
  sea(ctx, f, s, h * 0.6, "metal");
  animal(ctx, f, -3 * u, -3 * u, w * 1.06, h, ["#e2a02c", "#ffe9b8"]);
  words(ctx, f, "#fff0c4", "#ffe08a", false);
  edge(ctx, f, "#ffe6a0");
};

const oneOfOne: FrameDraw = (ctx, f) => {
  const { width: w, height: h } = f, u = w / 100, s = shades.one, cx = w * 0.46, cy = h * 0.42;
  ctx.fillStyle = f.layer === "color" ? "#5a0f1e" : "#003c00";
  ctx.fillRect(0, 0, w, h);
  spirals(ctx, f, cx, cy);
  if (f.layer === "color") {
    const g = ctx.createRadialGradient(cx, cy, 10 * u, cx, cy, h * 0.75);
    g.addColorStop(0, "rgba(40,4,12,.05)");
    g.addColorStop(1, "rgba(40,4,12,.45)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  animal(ctx, f, -3 * u, -3 * u, w * 1.06, h, ["#e0a23c", INK]);
  words(ctx, f, "#ffe9c0", s.sun, false);
  edge(ctx, f, s.line);
};

const GRADES = [firstPrinting, firstPrinting, fullArt, allGold, oneOfOne];
const front: FrameDraw = (ctx, f) => GRADES[f.rarity](ctx, f);

const back: FrameDraw = (ctx, f) => {
  const { width: w, height: h } = f, u = w / 100;
  ctx.fillStyle = f.surface("#071a30");
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = 0.5;
  sea(ctx, f, shades.night, 0, "holo");
  ctx.restore();
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 25 * u, 0, TAU);
  ctx.fillStyle = f.surface("#071a30");
  ctx.fill();
  ctx.strokeStyle = f.surface(GOLD, "foil");
  ctx.lineWidth = 1 * u;
  ctx.stroke();
  ctx.fillStyle = f.surface(GOLD, "foil");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${30 * u}px ${SERIF}`;
  ctx.fillText("T", w / 2, h / 2 + 1.5 * u);
  edge(ctx, f, GOLD);
};

const base = { metal: 0, coat: 0.4, rough: 0.16 };

const ground: Exclude<PackDesign["pattern"], string | undefined> = (ctx, { width: w, height: h, layer: asked, colors, foil }) => {
  const layer: Face["layer"] = asked === "mask" ? "mask" : "color";
  const sheet = { width: w, height: h, layer, surface: surfaceFor(layer) }, u = w / 100, cx = w * 0.53, cy = h * 0.39;
  ctx.fillStyle = layer === "color" ? fall(ctx, 0, h, colors[1], colors[0]) : "#000";
  ctx.fillRect(0, 0, w, h);
  rays(ctx, cx, cy, 30 * u, h, 60);
  ctx.fillStyle = layer === "color" ? "rgba(120,215,225,.14)" : "#006400";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 31 * u, 0, TAU);
  ctx.fillStyle = sheet.surface(colors[2]);
  ctx.fill();
  ctx.lineWidth = 0.9 * u;
  ctx.strokeStyle = sheet.surface(foil, "foil");
  ctx.stroke();
  sea(ctx, sheet, { ...shades.night, sea: [colors[1], shades.night.sea[1], colors[0]] }, h * 0.62, "holo");
  ctx.fillStyle = layer === "color" ? fall(ctx, h * 0.66, h * 0.9, "rgba(3,8,18,0)", "rgba(3,8,18,.85)") : fall(ctx, h * 0.66, h * 0.82, "rgba(0,0,0,0)", "#000");
  ctx.fillRect(0, h * 0.66, w, h * 0.34);
};

export const tidehorn = defineTheme(flagship, {
  name: "tidehorn",
  colors: ["#071a30", "#0f5d78", "#d8391f", "#e8f4f2"],
  ink: "#e8f4f2",
  foil: GOLD,
  fontFamily: SERIF,
  pack: {
    pattern: ground,
    finish: "satin",
    glow: "#3fb8c4",
    stamp: "title",
    lot: false,
  },
  frame: front,
  back,
  card: {
    finish: { ...base, holo: 0.04 },
    holoPattern: "plain",
    texture: "none",
    corner: 0.045,
    edge: GOLD,
    byRarity: {
      uncommon: { texture: "linen", finish: { metal: 0, holo: 0, coat: 0.3, rough: 0.3 }, edge: "#efe4cb" },
      rare: { holoPattern: "ice" },
      epic: { finish: { metal: 0.12, holo: 0, coat: 0.3, rough: 0.2 } },
      legendary: { finish: { metal: 0.05, holo: 0.1, coat: 0.5, rough: 0.12 } },
    },
  },
});
