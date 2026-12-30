import type { Design } from "../design";
import bloomFoil from "./bloom-foil.webp";
import bloom from "./bloom.webp";
import coreFoil from "./core-foil.webp";
import core from "./core.webp";
import fieldFoil from "./field-foil.webp";
import field from "./field.webp";
import fluxFoil from "./flux-foil.webp";
import flux from "./flux.webp";
import { machines } from "./theme";

const card = (title: string, number: string, rarity: string, label: string, value: string, art: string, artMask: string) => ({ content: { title, number, rarity, facts: [{ label, value }] }, art, artMask });

export const look: Design = {
  label: "Machines",
  theme: machines,
  design: { art: core, artMask: coreFoil },
  words: { title: "Machines" },
  from: "Four engines nobody has the manual for. The pictures fill the card, with no frame.",
  font: "Martian Mono",
  deck: [
    card("Engine Zero", "01", "legendary", "Output", "9.4 PW", core, coreFoil),
    card("Quicksilver", "02", "epic", "State", "Liquid", flux, fluxFoil),
    card("Glass Garden", "03", "rare", "Petals", "62", bloom, bloomFoil),
    card("Still Point", "04", "epic", "Range", "0.0 m", field, fieldFoil),
  ],
  files: { "core.webp": core, "core-foil.webp": coreFoil, "flux.webp": flux, "flux-foil.webp": fluxFoil, "bloom.webp": bloom, "bloom-foil.webp": bloomFoil, "field.webp": field, "field-foil.webp": fieldFoil },
};
