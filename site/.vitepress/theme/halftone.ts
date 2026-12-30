import type { PackDesign } from "@asamgx/foilpack/core";

const COLOURS = ["#5b2be0", "#1296f0", "#12b886", "#ff9f1c", "#f0386b"];
export const TITLE_FONT = '"Martian Mono Variable"';

/** The pack on the front page: foilpack's own, printed in dots. Load `TITLE_FONT` before it is drawn. */
export const halftone: PackDesign = {
  title: "foilpack",
  finish: "gloss",
  glow: false,
  draw(ctx, { width: w, height: h, layer }) {
    const color = layer === "color";
    const ink = (printed: string, surface: string) => (ctx.fillStyle = color ? printed : surface);
    ink("#000", "#000");
    ctx.fillRect(0, 0, w, h);
    for (let j = 0; j < 25; j++)
      for (let i = -1; i < 17; i++) {
        const x = (i + 0.5 + (j % 2) / 2) / 17, y = 0.085 + j * 0.028;
        const r = 0.0315 * (1 - Math.hypot(x - 0.5, (y - 0.38) * 1.62) / 0.66);
        if (r < 0.002) continue;
        const band = Math.floor((x / 2 + (y - 0.08) / 1.36) * 5);
        ink(COLOURS[Math.min(4, Math.max(0, band))], "#00b000");
        ctx.beginPath();
        ctx.arc(x * w, y * h, r * w, 0, Math.PI * 2);
        ctx.fill();
      }
    ink("#fff", "#0000ff");
    ctx.font = `800 ${w * 0.145}px ${TITLE_FONT}, monospace`;
    ctx.fillText("foilpack", w * 0.08, h * 0.86);
  },
};
