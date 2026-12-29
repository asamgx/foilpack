// Your own card: a theme with its own `frame` (the face) and `back`. Start from a built-in
// theme with defineTheme and change what you need. `light` says what differs on a light page.
import { cover, defineTheme, flagship, type FrameDraw } from "@asamgx/foilpack";

const face: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content, layer } = f;
  const u = w / 100;
  // f.surface(colour, kind) gives the colour on the colour layer and the right mask
  // colour on the mask layer. Kinds: "print", "metal", "foil", "holo", "raised".
  ctx.fillStyle = f.surface(f.colors[0]);
  ctx.fillRect(0, 0, w, h);

  // The picture as a postcard photo with a white border, cropped to fill its window.
  const x = 7 * u, y = 7 * u, pw = w - 14 * u, ph = h * 0.6;
  ctx.fillStyle = f.surface("#ffffff");
  ctx.fillRect(x - 2 * u, y - 2 * u, pw + 4 * u, ph + 4 * u);
  if (f.art) cover(ctx, f.art, x, y, pw, ph);
  else {
    ctx.fillStyle = f.surface(f.colors[1], f.rarity >= 2 ? "holo" : "print");
    ctx.fillRect(x, y, pw, ph);
  }

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = f.surface(f.foil, "raised");
  ctx.font = `700 ${9 * u}px ${f.font}`;
  ctx.fillText(content.title ?? "", x, y + ph + 15 * u, pw);
  if (layer !== "color") return;
  ctx.fillStyle = f.ink;
  ctx.font = `500 ${4 * u}px ${f.font}`;
  ctx.fillText(content.kicker ?? "", x, y + ph + 22 * u, pw);
  ctx.textAlign = "right";
  ctx.fillText(content.number ?? "", w - x, h - 7 * u);
};

const back: FrameDraw = (ctx, f) => {
  const { width: w, height: h } = f;
  ctx.fillStyle = f.surface(f.colors[1]);
  ctx.fillRect(0, 0, w, h);
  // A frame of bare metal round the back.
  ctx.lineWidth = w * 0.03;
  ctx.strokeStyle = f.surface(f.foil, "metal");
  ctx.strokeRect(w * 0.08, w * 0.08, w * 0.84, h - w * 0.16);
};

export const postcard = defineTheme(flagship, {
  name: "postcard",
  colors: ["#1f3a5f", "#16304f", "#f2c14e", "#f7f3e8"],
  ink: "#f7f3e8",
  foil: "#f2c14e",
  light: { colors: ["#f7f3e8", "#e8e1cf", "#1f3a5f", "#1f3a5f"], ink: "#1f3a5f", foil: "#c9962a" },
  card: { finish: { metal: 0.05, holo: 0, coat: 0.6, rough: 0.3 }, corner: 0.03 },
  frame: face,
  back,
});
