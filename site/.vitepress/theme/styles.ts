import { arcade, chrome, classic, flagship, halftone, paper, playful, ticket, type CardContent, type Theme } from "@asamgx/foilpack/core";
import { ridges } from "./ridges";

export const MARK = { path: "M50 6 5 75 50 94 95 75ZM41 20 50 26 59 20M50 26V94M5 75 50 54 95 75" };

const STYLES: [Theme, string, string, string[]][] = [
  [paper, "Paper", "uncommon", ["#d9cfb8", "#efe6d0", "#b9a988", "#8c7a5a", "#4d4336"]],
  [classic, "Classic", "rare", ["#1f6fb2", "#ffe9a8", "#3f9bc9", "#e2711d", "#7a2508"]],
  [arcade, "Arcade", "common", ["#241a52", "#ffd166", "#6a3fa0", "#d1495b", "#1a1433"]],
  [flagship, "Flagship", "legendary", ["#1a1c33", "#f0d49a", "#5a4a63", "#33293f", "#15131c"]],
  [chrome, "Chrome", "epic", ["#0e1a2b", "#f4f6f9", "#c8102e", "#6d1023", "#0b1420"]],
  [halftone, "Halftone", "epic", ["#000000", "#ffffff", "#5b2be0", "#f0386b", "#ff9f1c"]],
  [playful, "Playful", "uncommon", ["#ff8f6b", "#fff3c4", "#f6a9c0", "#12805a", "#0b4d37"]],
  [ticket, "Ticket", "rare", ["#1b1d2a", "#dffb08", "#4d5a22", "#2a3018", "#0b0c10"]],
];

export const CARDS = STYLES.map(([theme, title, rarity, colors], i) => {
  const content: CardContent = {
    title,
    rarity,
    kicker: "Built-in style",
    number: `0${i + 1} / 08`,
    logo: MARK,
    facts: [
      { label: "Holo", value: theme.card.holoPattern ?? "plain" },
      { label: "Surface", value: theme.card.texture === "none" ? "smooth" : (theme.card.texture ?? "smooth") },
    ],
  };
  return { theme, content, art: ridges(colors, i + 1) };
});
