import type { Design } from "../design";
import { longwave } from "./theme";

const ticket = (rarity: string, kicker: string, text: string, number: string, section: string, row: string, seat: string) => ({
  content: { title: "Signal Coast", kicker, text, number, rarity, facts: [{ label: "Section", value: section }, { label: "Row", value: row }, { label: "Seat", value: seat }] },
});

export const look: Design = {
  label: "Longwave",
  theme: longwave,
  design: { logo: undefined, layout: { title: { x: 0.08, y: 0.23, size: 0.17, align: "left" }, rule: false, strip: false, smallPrint: { x: 0.08, y: 0.31, align: "left" } } },
  words: { title: "Longwave", kicker: "Signal Coast", edition: "On tour", smallPrint: "Four nights, four tickets" },
  from: "Concert tickets for an invented band, upright, with a stub to tear off. A ticket's rarity picks its inks, from plain paper to rainbow foil.",
  font: "Bowlby One",
  stage: { cardAspect: 1.9, cardWidth: 0.7 },
  deck: [
    ticket("common", "The Longwave tour, night one", "Harbour Hall, doors 19:00", "SC-0412-7731", "Floor", "GA", "412"),
    ticket("uncommon", "The Longwave tour, night two", "The Old Exchange, doors 19:30", "SC-1108-2046", "Circle", "C", "18"),
    ticket("rare", "The Longwave tour, night three", "Meridian Rooms, doors 19:00", "SC-0009-5512", "Front", "A", "9"),
    ticket("legendary", "The Longwave tour, last night", "Lighthouse Park, doors 17:00", "SC-0001-0001", "Stage", "All", "1"),
  ],
};
