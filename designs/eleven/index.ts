import type { Design } from "../design";
import { eleven, walkout } from "./theme";

const STATS = ["Pace", "Shot", "Vision", "Touch", "Press", "Power"];
const card = (rarity: string, title: string, kicker: string, number: string, text: string, stats: number[]) => ({
  content: { title, kicker, number, rarity, text, facts: STATS.map((label, i) => ({ label, value: String(stats[i]) })) },
});

export const look: Design = {
  label: "Eleven",
  theme: eleven,
  design: { logo: undefined, layout: { title: { x: 0.5, y: 0.8, size: 0.2, align: "center" }, rule: false, strip: false, smallPrint: { x: 0.5, y: 0.87, align: "center" } } },
  words: { title: "Eleven", kicker: "Season one", edition: "2026", smallPrint: "Four cards inside" },
  from: "Football cards with a rating and six stats. A card's rarity picks bronze, silver, gold or the special edition, and its text names its club: Ironbridge Athletic, Northfell Rovers, Sol Meridian or Harbour Lights.",
  font: "Saira Condensed",
  opening: { name: "walkout", label: "Walkout", what: "The best card comes last. If it is epic or legendary, its flag, position and crest show one after another before it turns over.", run: walkout },
  deck: [
    card("common", "Oren Tarrick", "CB", "64", "Ironbridge Athletic", [58, 41, 55, 60, 72, 77]),
    card("uncommon", "Ilsa Brandvold", "CM", "74", "Northfell Rovers", [70, 66, 80, 78, 73, 62]),
    card("rare", "Rafa Solano", "LW", "88", "Sol Meridian", [94, 84, 83, 91, 52, 68]),
    card("legendary", "Teo Varga", "ST", "97", "Harbour Lights", [98, 97, 93, 98, 74, 90]),
  ],
};
