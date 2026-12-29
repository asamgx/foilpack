// Your own printing for the whole pack: `design.draw` replaces the built-in artwork.
// It receives the colours after CSS variables are resolved, the rest of the design
// (title, small print and so on), and the seed.
import type { PackDesign } from "@asamgx/foilpack";

export const posterPrinting: PackDesign["draw"] = (ctx, info) => {
  const { width: w, height: h, crimp, colors, ink, foil, layer, design } = info;
  const print = layer === "color";
  ctx.fillStyle = print ? colors[0] : "#000";
  ctx.fillRect(0, 0, w, h);

  // A big disc of bare metal behind the words. Red on the mask means bare metal.
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.4, w * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = print ? foil : "#ff0000";
  ctx.fill();

  // The title, one word to a line, as large as the pack is wide.
  const words = (design.title ?? "Your title").toUpperCase().split(/\s+/);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  words.forEach((word, i) => {
    let size = w * 0.3;
    do ctx.font = `900 ${size}px ${design.fontFamily ?? "Arial Black, Arial, sans-serif"}`;
    while (ctx.measureText(word).width > w * 0.84 && (size -= 2) > 10);
    // Blue on the mask raises the letters, so they catch the light like embossing.
    ctx.fillStyle = print ? ink : "#0000ff";
    ctx.fillText(word, w / 2, h * 0.62 + i * w * 0.24);
  });

  if (!print) return;
  ctx.font = `600 ${w * 0.034}px ${design.fontFamily ?? "Arial, sans-serif"}`;
  ctx.fillStyle = ink;
  ctx.fillText(design.smallPrint ?? "", w / 2, h - crimp - w * 0.06);
};
