import type { Design } from "../design";
import eyeFoil from "./eye-foil.webp";
import eye from "./eye.webp";
import gateFoil from "./gate-foil.webp";
import gate from "./gate.webp";
import knotFoil from "./knot-foil.webp";
import knot from "./knot.webp";
import moonFoil from "./moon-foil.webp";
import moon from "./moon.webp";
import { relics } from "./theme";

export const look: Design = {
  label: "Relics",
  theme: relics,
  design: { art: eye, artMask: eyeFoil },
  words: { title: "Relics" },
  from: "Four things from no known temple, in gold frames. On three of them, part of the picture lies over the frame.",
  font: "Libre Caslon Condensed",
  deck: [
    { content: { title: "Tidekeeper", number: "I", rarity: "rare" }, art: moon, artMask: moonFoil },
    { content: { title: "The Witness", number: "II", rarity: "legendary" }, art: eye, artMask: eyeFoil },
    { content: { title: "Threshold", number: "III", rarity: "epic" }, art: gate, artMask: gateFoil },
    { content: { title: "The Coil", number: "IV", rarity: "legendary" }, art: knot, artMask: knotFoil },
  ],
  files: { "moon.webp": moon, "moon-foil.webp": moonFoil, "eye.webp": eye, "eye-foil.webp": eyeFoil, "gate.webp": gate, "gate-foil.webp": gateFoil, "knot.webp": knot, "knot-foil.webp": knotFoil },
};
