import type { Design } from "../design";
import { orbit } from "./theme";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const card = (rarity: string, kicker: string, number: string, title: string, text: string, facts: [string, number][] = []) => ({
  content: { rarity, kicker, number, title, text, facts: facts.map(([label, value]) => ({ label, value: String(value) })) },
});
const byMonth = (values: number[]) => values.map((v, i): [string, number] => [MONTHS[i], v]);

export const look: Design = {
  label: "Orbit",
  theme: orbit,
  design: { logo: undefined, layout: { title: { x: 0.5, y: 0.79, size: 0.15, align: "center" }, rule: false, strip: false, smallPrint: { x: 0.5, y: 0.86, align: "center" } } },
  words: { title: "One orbit", kicker: "Your year", edition: "2026", smallPrint: "Five cards, one year" },
  from: "A year in review: each card is one number, with a chart drawn from its facts. The rarity picks the chart. The numbers are made up, so put in your own.",
  font: "Unbounded",
  deck: [
    card("common", "Every month, on foot", "1,204 km", "Walked", "August took you furthest. February barely left the sofa.", byMonth([71, 38, 82, 96, 118, 131, 142, 176, 121, 94, 73, 62])),
    card("uncommon", "Your longest streak", "61 days", "Without missing one", "It started on a wet Tuesday in March."),
    card("rare", "On repeat", "412 plays", "One song did this", "The next four put together got you through autumn.", [["Song one", 412], ["Song two", 268], ["Song three", 197], ["Song four", 141], ["Song five", 96]]),
    card("epic", "Pages turned", "9,310", "Pages, 27 books", "Most of them in July, some of them twice.", byMonth([610, 420, 700, 540, 830, 760, 1490, 1210, 640, 880, 520, 710])),
    card("legendary", "The whole way round", "365", "Days, one orbit", "940 million km around the sun. You were here for all of it."),
  ],
};
