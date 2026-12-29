import { mountPack } from "../src/core/index";
// @ts-ignore: plain JavaScript reference file
import { LOOKS, draw } from "../reference/wtfsiw-film/art.js";
import cutFont from "../reference/wtfsiw-film/wtfsiw-cut.woff?url";
import groteskFont from "../reference/wtfsiw-film/space-grotesk-latin.woff2?url";
import manropeFont from "../reference/wtfsiw-film/manrope-latin.woff2?url";

const faces = [
  new FontFace("WTFSIW Cut", `url(${cutFont})`),
  new FontFace("Space Grotesk", `url(${groteskFont})`, { weight: "300 700" }),
  new FontFace("Manrope", `url(${manropeFont})`, { weight: "200 800" }),
];
await Promise.all(faces.map((f) => f.load().then((l) => document.fonts.add(l))));

const params = new URLSearchParams(location.search);
const still = params.has("still");
const row = document.getElementById("row")!;
const packs = Object.keys(LOOKS).map((look) => {
  const host = document.createElement("div");
  row.appendChild(host);
  return mountPack(host, {
    seed: 1,
    idle: !still,
    hint: !still,
    open: params.has("open") ? Number(params.get("open")) : undefined,
    design: {
      finish: "film",
      glow: LOOKS[look].glow,
      calm: [
        [0.14, 0.2, 0.85],
        [0.67, 0.8, 0.6],
      ],
      textLayer: true,
      draw: (ctx, info) => draw(ctx, info, { look, name: "Sam", note: "Rainy Sunday, no excuses.", count: 5 }),
    },
  });
});
(window as any).packs = packs;
export {};
