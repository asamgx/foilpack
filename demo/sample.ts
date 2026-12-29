// Stand-in words and pictures shared by the demo pages.
import type { CardContent } from "foilpack";

export const MARK = { path: "M50 6 5 75 50 94 95 75ZM41 20 50 26 59 20M50 26V94M5 75 50 54 95 75" };

// Stand-in pictures, as SVG markup. Real cards bring their own art.
export const scene = (sky: [string, string], sun: string, far: string, near: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 700" width="500" height="700">
    <defs>
      <linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>
      <radialGradient id="g" cx=".64" cy=".3" r=".5"><stop offset="0" stop-color="${sun}" stop-opacity=".9"/><stop offset="1" stop-color="${sun}" stop-opacity="0"/></radialGradient>
      <linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${far}"/><stop offset="1" stop-color="${near}"/></linearGradient>
    </defs>
    <rect width="500" height="700" fill="url(#s)"/><rect width="500" height="700" fill="url(#g)"/>
    <circle cx="320" cy="210" r="58" fill="${sun}"/>
    <path d="M0 400 90 310 170 370 290 240 400 350 500 290V700H0Z" fill="url(#f)" opacity=".75"/>
    <path d="M0 480 130 390 240 470 360 380 500 470V700H0Z" fill="${near}"/>
  </svg>`;
// The matching mask: the sun and its glow are holo, the far ridge line is raised metal.
export const sceneMask = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 700" width="500" height="700">
    <rect width="500" height="700" fill="#000"/><circle cx="320" cy="210" r="150" fill="#030"/><circle cx="320" cy="210" r="58" fill="#0f0"/>
    <path d="M0 400 90 310 170 370 290 240 400 350 500 290" fill="none" stroke="#f0f" stroke-width="4"/>
  </svg>`;

export const PICTURES = [
  scene(["#1b2a55", "#e58a5c"], "#ffd9a0", "#5b3d6b", "#1c1630"),
  scene(["#0b1026", "#24476e"], "#cfe6ff", "#27456a", "#0a0f1e"),
  scene(["#3a0d2e", "#f2a03d"], "#fff1c9", "#8a2f3f", "#240a1c"),
];

export const CARDS: CardContent[] = [
  { title: "First Light", kicker: "Milestone", number: "01 / 12", rarity: "common", facts: [{ label: "Year", value: "2026" }, { label: "Commits", value: "1,204" }, { label: "Stack", value: "TS" }], text: "The year it all started, one small commit at a time.", logo: MARK },
  { title: "Night Shift", kicker: "Project", number: "07 / 12", rarity: "rare", facts: [{ label: "Nights", value: "41" }, { label: "Shipped", value: "3" }], text: "Built after hours and shipped before anyone asked for it.", logo: MARK },
  { title: "Summit", kicker: "Highlight", number: "12 / 12", rarity: "legendary", facts: [{ label: "Users", value: "10k" }, { label: "Uptime", value: "99.9" }, { label: "Stars", value: "2.1k" }], text: "The one that made the rest worth doing.", logo: MARK },
];

