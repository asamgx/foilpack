// No theme at all: give a card its two faces yourself. Each face is a colour layer and,
// if you want foil, a mask layer. A face can be a function, a picture, or SVG markup.
import type { StageCardOptions } from "@asamgx/foilpack";

const stripes = (a: string, b: string) => (ctx: CanvasRenderingContext2D, info: { width: number; height: number }) => {
  const { width: w, height: h } = info;
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = b;
  for (let i = -h; i < w; i += w / 5) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + w / 10, 0);
    ctx.lineTo(i + w / 10 + h, h);
    ctx.lineTo(i + h, h);
    ctx.fill();
  }
};

export const ownFaces: Pick<StageCardOptions, "front" | "back" | "frame" | "finish"> = {
  frame: false,
  // On the mask, the green stripes become rainbow foil and the black ones stay plain ink.
  front: { color: stripes("#ff5b3a", "#ffc936"), mask: stripes("#000000", "#00ff00") },
  back: { color: stripes("#16141f", "#2c2542"), mask: stripes("#000000", "#ff0000") },
  finish: { metal: 0, holo: 0, coat: 0.8, rough: 0.2 },
};
