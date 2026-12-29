// The "film" finish with another project's own artwork, to compare against their reference pictures.
import { mountPack } from "../src/core/index";
// @ts-ignore: plain JavaScript reference file
import { LOOKS, draw } from "../reference/wtfsiw-film/art.js";

const ref = "/@fs/Users/andrewsam/code/packui/reference/wtfsiw-film/";
const faces = [
  new FontFace("WTFSIW Cut", `url(${ref}wtfsiw-cut.woff)`),
  new FontFace("Space Grotesk", `url(${ref}space-grotesk-latin.woff2)`, { weight: "300 700" }),
  new FontFace("Manrope", `url(${ref}manrope-latin.woff2)`, { weight: "200 800" }),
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
      // Fewer creases over the small line at the top and over the stub.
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
