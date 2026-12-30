import type { Design } from "../design";
import koi from "./tidehorn.webp";
import koiFoil from "./tidehorn-foil.webp";
import { tidehorn } from "./theme";

const card = (rarity: string, kicker: string, number: string) => ({
  content: { title: "Tidehorn", text: "It swam up the waterfall and kept going.", kicker, number, rarity },
  art: koi,
  artMask: koiFoil,
});

export const look: Design = {
  label: "Tidehorn",
  theme: tidehorn,
  design: { art: koi, artMask: koiFoil, logo: undefined, layout: { title: { x: 0.5, y: 0.845, size: 0.2, align: "center" }, rule: false, strip: false, smallPrint: { x: 0.5, y: 0.895, align: "center" } } },
  words: { title: "Tidehorn", kicker: "First series", edition: "2026", smallPrint: "One creature, four printings" },
  from: "A collector's set: one creature in four printings. A card's rarity picks its printing.",
  font: "Libre Caslon Condensed",
  deck: [card("uncommon", "First printing", "012/180"), card("rare", "Full art", "181/180"), card("epic", "Gold secret", "194/180"), card("legendary", "Spiral refractor", "1/1")],
  files: { "tidehorn.webp": koi, "tidehorn-foil.webp": koiFoil },
};
