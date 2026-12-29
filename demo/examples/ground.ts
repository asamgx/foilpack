// Your own ground: a function instead of a pattern name. It is called once for the
// colours and once for the mask, and the pack's words and mark are printed on top of it.
import type { PackDesign } from "@asamgx/foilpack";

export const dotGround: PackDesign["pattern"] = (ctx, info) => {
  const { width: w, height: h, colors, layer } = info;
  // On the mask, black is plain ink. Green would be rainbow foil, red bare metal.
  ctx.fillStyle = layer === "color" ? colors[0] : "#000";
  ctx.fillRect(0, 0, w, h);
  const step = w / 9;
  for (let row = 0; row * step < h; row++)
    for (let col = 0; col <= 9; col++) {
      const big = (row + col) % 3 === 0;
      ctx.beginPath();
      ctx.arc(col * step + (row % 2 ? step / 2 : 0), row * step, step * (big ? 0.3 : 0.16), 0, Math.PI * 2);
      // Every third dot is rainbow foil; the rest are a second ink colour.
      ctx.fillStyle = layer === "color" ? colors[big ? 2 : 1] : big ? "#00ff00" : "#000";
      ctx.fill();
    }
};
