import { defineTheme, flagship, ticket, ticketLime, ticketViolet } from "@asamgx/foilpack";
import type { MoveOptions, PackDesign, StageCardOptions, StageOptions, Theme } from "@asamgx/foilpack";
// @ts-ignore: plain JavaScript handed over by another project
import { LOOKS as FILM_LOOKS, draw as filmDraw } from "../reference/wtfsiw-film/art.js";
import cutFont from "../reference/wtfsiw-film/wtfsiw-cut.woff?url";
import groteskFont from "../reference/wtfsiw-film/space-grotesk-latin.woff2?url";
import manropeFont from "../reference/wtfsiw-film/manrope-latin.woff2?url";
import type { Card, Look } from "./looks";

const film = (look: string): Partial<PackDesign> => ({
  finish: "film",
  glow: FILM_LOOKS[look].glow,
  textLayer: true,
  calm: [[0.14, 0.2, 0.85], [0.67, 0.8, 0.6]],
  draw: (ctx, info) => filmDraw(ctx, info, { look, name: "Sam", note: "Rainy Sunday, no excuses.", count: 5 }),
});
const WTFSIW = "WTFSIW's own pack printing, on the film finish. Cards are the built-in ticket style. Words, colours and layout are part of its printing, so those controls are greyed out here.";
const FILM: Look[] = [
  { label: "WTFSIW noir", cards: ticket, design: film("noir"), from: WTFSIW },
  { label: "WTFSIW lime", cards: ticketLime, design: film("lime"), from: WTFSIW },
  { label: "WTFSIW curtain", cards: ticketViolet, design: film("curtain"), from: WTFSIW },
];

interface SiteLook {
  loadFonts(): Promise<void>;
  makeThemes(with_: { flagship: Theme; defineTheme: typeof defineTheme }): Record<string, Theme>;
  design: PackDesign;
  cards: Card[];
  stageOptions: Partial<StageOptions>;
  cardOptions: Partial<StageCardOptions>;
  turn: MoveOptions;
  riseOptions: { height?: number; stagger?: number };
  looks: Record<string, { page: string }>;
}
const siteLook = Object.values(import.meta.glob("../reference/site-look/look.js"))[0] as (() => Promise<SiteLook>) | undefined;
async function siteLooks(): Promise<Look[]> {
  if (!siteLook) return [];
  const site = await siteLook();
  await site.loadFonts();
  return Object.entries(site.makeThemes({ flagship, defineTheme })).map(([name, theme]) => ({
    label: `Unwrapped ${name}`,
    theme,
    cards: theme,
    design: site.design,
    from: "The personal site's own look: its colours, card faces and backs, five real cards, and its settings (no lacquer, more bend). Its cards print their own words, so the card word controls do nothing here.",
    deck: site.cards,
    page: site.looks[name].page,
    stage: site.stageOptions,
    card: site.cardOptions,
    rise: site.riseOptions,
    turn: site.turn,
  }));
}

export async function extraLooks(): Promise<Look[]> {
  const faces = [new FontFace("WTFSIW Cut", `url(${cutFont})`), new FontFace("Space Grotesk", `url(${groteskFont})`, { weight: "300 700" }), new FontFace("Manrope", `url(${manropeFont})`, { weight: "200 800" })];
  await Promise.all(faces.map((f) => f.load().then((l) => document.fonts.add(l)))).catch(() => {});
  const site = await siteLooks().catch((err) => {
    console.warn("The site's look could not be loaded", err);
    return [];
  });
  return [...FILM, ...site];
}
