// Every style and setting the library has, on one page made for a phone: one canvas at
// the top, everything else as buttons underneath. Also the looks of the two apps that
// use the library, where they have handed them over.
import { StrictMode, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Stage, StageCard, VERSION, arcade, chrome, classic, deal, defineTheme, fan, flagship, flip, paper, pile, playful, present, rise, stack, ticket, ticketLime, ticketViolet } from "foilpack";
import type { CardContent, CardPose, HoloPattern, MoveOptions, PackDesign, PackFinish, PackPattern, StageCardHandle, StageCardOptions, StageHandle, StageOptions, Theme } from "foilpack";
// @ts-ignore: plain JavaScript handed over by another project
import { LOOKS as FILM_LOOKS, draw as filmDraw } from "../reference/wtfsiw-film/art.js";
import cutFont from "../reference/wtfsiw-film/wtfsiw-cut.woff?url";
import groteskFont from "../reference/wtfsiw-film/space-grotesk-latin.woff2?url";
import manropeFont from "../reference/wtfsiw-film/manrope-latin.woff2?url";
import { CARDS, MARK, PICTURES, sceneMask } from "./sample";
import "./all.css";

// ---------------------------------------------------------------- what can be chosen

type Card = Pick<StageCardOptions, "content" | "art" | "artMask">;
type Look = {
  label: string;
  theme?: Theme;
  cards: Theme;
  design?: Partial<PackDesign>;
  needsFonts?: boolean;
  from: string;
  /** For a look that brings its own cards, page colour and settings. */
  deck?: Card[];
  page?: string;
  stage?: Partial<StageOptions>;
  card?: Partial<StageCardOptions>;
  rise?: { height?: number; stagger?: number };
  turn?: MoveOptions;
};

// The personal site's look, if its handed-over folder is on this machine. It holds real
// pictures that are not public yet, so the folder is kept out of git and may be missing.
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
  const themes = site.makeThemes({ flagship, defineTheme });
  return Object.entries(themes).map(([name, theme]) => ({
    label: `Unwrapped ${name}`,
    theme,
    cards: theme,
    design: site.design,
    from: "The personal site's own look: its colours, card faces and backs, five real cards, and its settings (no lacquer, more bend).",
    deck: site.cards,
    page: site.looks[name].page,
    stage: site.stageOptions,
    card: site.cardOptions,
    rise: site.riseOptions,
    turn: site.turn,
  }));
}
const film = (look: string): Partial<PackDesign> => ({
  finish: "film",
  glow: FILM_LOOKS[look].glow,
  textLayer: true,
  calm: [[0.14, 0.2, 0.85], [0.67, 0.8, 0.6]],
  draw: (ctx, info) => filmDraw(ctx, info, { look, name: "Sam", note: "Rainy Sunday, no excuses.", count: 5 }),
});
const BUILT_IN: Look[] = [
  { label: "Default", cards: flagship, from: "Built in: no theme, the pack's own design" },
  { label: "Flagship", theme: flagship, cards: flagship, from: "Built in" },
  { label: "Classic", theme: classic, cards: classic, from: "Built in" },
  { label: "Chrome", theme: chrome, cards: chrome, from: "Built in" },
  { label: "Arcade", theme: arcade, cards: arcade, from: "Built in" },
  { label: "Paper", theme: paper, cards: paper, from: "Built in" },
  { label: "Playful", theme: playful, cards: playful, from: "Built in" },
  { label: "Ticket", theme: ticket, cards: ticket, from: "Built in" },
  { label: "Ticket lime", theme: ticketLime, cards: ticketLime, from: "Built in" },
  { label: "Ticket violet", theme: ticketViolet, cards: ticketViolet, from: "Built in" },
  { label: "WTFSIW noir", cards: ticket, design: film("noir"), needsFonts: true, from: "WTFSIW's own pack printing, on the film finish. Cards are the built-in ticket style." },
  { label: "WTFSIW lime", cards: ticketLime, design: film("lime"), needsFonts: true, from: "WTFSIW's own pack printing, on the film finish. Cards are the built-in ticket style." },
  { label: "WTFSIW curtain", cards: ticketViolet, design: film("curtain"), needsFonts: true, from: "WTFSIW's own pack printing, on the film finish. Cards are the built-in ticket style." },
];

// Colours for the default design. "Page" leaves them out, so the pack follows the page.
const PALETTES: Record<string, Pick<PackDesign, "colors" | "ink" | "foil"> | null> = {
  Page: null,
  Royal: { colors: ["#071447", "#1c46c9", "#7dd3fc", "#e0f2fe"], ink: "#eaf2ff", foil: "#e6ebf5" },
  Crimson: { colors: ["#4a0611", "#c2122d", "#ff9aa5", "#ffd9c2"], ink: "#ffeedd", foil: "#f0cf85" },
  Emerald: { colors: ["#04281d", "#0c7a55", "#8ff0c6", "#e3fff2"], ink: "#e9fff5", foil: "#e8d48a" },
  Sunny: { colors: ["#ffc936", "#ff5b3a", "#f6a9c0", "#12805a"], ink: "#16141f", foil: "#fff4d6" },
  Lime: { colors: ["#0c0b12", "#1c1a27", "#dffb08", "#dffb08"], ink: "#dffb08", foil: "#dffb08" },
};
const FINISHES: ("Style's own" | PackFinish)[] = ["Style's own", "metal", "holo", "gloss", "satin", "film"];
const PATTERNS: PackPattern[] = ["plain", "band", "split", "stripe"];
const HOLOS: ("Style's own" | HoloPattern)[] = ["Style's own", "plain", "ice", "lines", "dots"];
const TEXTURES = ["Style's own", "none", "linen", "brushed", "etched"] as const;
const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"];
const TITLES = ["First Light", "Night Shift", "Summit", "Low Tide", "Encore", "Long Road", "Home", "Detour", "Overtime", "Reset", "Second Wind", "Afterglow"];

// Ready-made settings for the foil, the tear, the motion and the light. The page with a
// slider for each one is linked at the bottom.
const FEELS: Record<string, Pick<StageOptions, "creases" | "tear" | "motion" | "light" | "shape">> = {
  Standard: {},
  Smooth: { creases: { amount: 0.15, pleats: 0.3, ribs: 0.5 } },
  Crumpled: { creases: { amount: 2, size: 0.6, pleats: 2, ribs: 2 } },
  "Big folds": { creases: { amount: 1.4, size: 2 } },
  "Low clean cut": { tear: { at: 0.24, ragged: 0, curl: 1.6 } },
  "Ragged, slow": { tear: { ragged: 2, seconds: 2.2 } },
  Puffy: { shape: { puff: 0.26, waist: 0.12, teeth: 14 } },
  Flat: { shape: { puff: 0, waist: 0 } },
  "Light from left": { light: { angle: -110 } },
  Bright: { light: { exposure: 1.5, lip: 2 } },
  Lively: { motion: { tilt: 2, sway: 2, float: 2, spring: 1.6 } },
  Still: { motion: { tilt: 0, sway: 0, float: 0 } },
};

// ---------------------------------------------------------------- small pieces

function Chips<T extends string>({ label, options, value, onChange, note }: { label: string; options: readonly T[]; value: T; onChange: (v: T) => void; note?: ReactNode }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)}>{o}</button>
      ))}
      {note ? <p className="note" style={{ flexBasis: "100%" }}>{note}</p> : null}
    </fieldset>
  );
}

/** Frames per second as the page sees them, and the slowest frame of the last two seconds. */
function Meter() {
  const out = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0, last = performance.now(), from = last, n = 0, worst = 0;
    const tick = (t: number) => {
      const gap = t - last;
      last = t;
      n++;
      if (gap > worst) worst = gap;
      if (t - from >= 2000) {
        if (out.current) out.current.textContent = `${Math.round((n * 1000) / (t - from))} fps · slowest ${Math.round(worst)} ms`;
        from = t;
        n = 0;
        worst = 0;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <span className="meter" ref={out}>measuring…</span>;
}

/** Where cards go when they are laid out as a grid that fits the count. */
function grid(count: number, room: { width: number; height: number; card: number }): Partial<CardPose>[] {
  const cols = count > 6 ? 4 : count > 4 ? 3 : count;
  const rows = Math.ceil(count / cols);
  // As big as fits both ways, with a little air round each card.
  const scale = Math.min((room.width * 0.94) / (cols * room.card * 1.06), (room.height * 0.9) / (rows * room.card * 1.4 * 1.06), 0.7);
  const dx = room.card * scale * 1.06, dy = room.card * 1.4 * scale * 1.06;
  return Array.from({ length: count }, (_, i) => ({ x: ((i % cols) - (cols - 1) / 2) * dx, y: ((rows - 1) / 2 - Math.floor(i / cols)) * dy, z: 0, rotZ: 0, scale }));
}

// ---------------------------------------------------------------- the page

function App() {
  const stage = useRef<StageHandle>(null);
  const [look, setLook] = useState("Flagship");
  const [page, setPage] = useState<"Dark page" | "Light page">("Dark page");
  const [scheme, setScheme] = useState<"auto" | "dark" | "light">("auto");
  const [palette, setPalette] = useState("Page");
  const [pattern, setPattern] = useState<PackPattern>("plain");
  const [finish, setFinish] = useState<(typeof FINISHES)[number]>("Style's own");
  const [feel, setFeel] = useState("Standard");
  const [control, setControl] = useState<"tear" | "orbit">("tear");
  const [direction, setDirection] = useState<"ltr" | "rtl">("ltr");
  const [count, setCount] = useState<"5 cards" | "12 cards">("5 cards");
  const [holo, setHolo] = useState<(typeof HOLOS)[number]>("Style's own");
  const [texture, setTexture] = useState<(typeof TEXTURES)[number]>("Style's own");
  const [cardFinish, setCardFinish] = useState<(typeof FINISHES)[number]>("Style's own");
  const [rarity, setRarity] = useState<"Mixed" | "All common" | "All legendary">("Mixed");
  const [masks, setMasks] = useState<"Foil on the picture" | "Plain pictures">("Foil on the picture");
  const [motion, setMotion] = useState<"As the phone asks" | "Reduced" | "Full">("As the phone asks");
  const [idle, setIdle] = useState<"Idle sway" | "No idle sway">("Idle sway");
  const [drop, setDrop] = useState<"Wrapper drops" | "Wrapper stays">("Wrapper drops");
  const [fonts, setFonts] = useState(false);
  const [said, setSaid] = useState("Tear the pack along its top, or tap it.");
  const [shown, setShown] = useState(-1);
  const [extra, setExtra] = useState<Look[]>([]);
  useEffect(() => {
    siteLooks().then(setExtra, (err) => console.warn("The site's look could not be loaded", err));
  }, []);

  const LOOKS = useMemo(() => [...BUILT_IN, ...extra], [extra]);
  const L = LOOKS.find((l) => l.label === look) ?? BUILT_IN[1];
  const n = L.deck ? L.deck.length : count === "5 cards" ? 5 : 12;
  const cards = () => stage.current?.cards ?? [];

  // The page's own theme. The stage reads the background behind it and follows.
  // A look that brings its own page colour is shown on it.
  useEffect(() => {
    const root = document.documentElement;
    let light = page === "Light page";
    if (L.page) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(L.page!.slice(i, i + 2), 16));
      light = r * 0.3 + g * 0.6 + b * 0.1 > 140;
      root.style.setProperty("--bg", L.page);
    } else root.style.removeProperty("--bg");
    root.dataset.theme = light ? "light" : "dark";
  }, [page, L]);
  // The film looks print with their own typefaces.
  useEffect(() => {
    Promise.all([new FontFace("WTFSIW Cut", `url(${cutFont})`), new FontFace("Space Grotesk", `url(${groteskFont})`, { weight: "300 700" }), new FontFace("Manrope", `url(${manropeFont})`, { weight: "200 800" })].map((f) => f.load().then((l) => document.fonts.add(l)))).then(
      () => setFonts(true),
      () => setFonts(true),
    );
  }, []);

  const design = useMemo<PackDesign>(() => {
    const base: PackDesign = { title: "Unwrapped", kicker: "Series 01", edition: "2026", smallPrint: `${n} stories inside`, note: "Tear here. One year in cards.", logo: MARK };
    const own = L.design ?? (L.theme ? {} : { pattern, ...(PALETTES[palette] ?? {}) });
    return { ...base, ...own, ...(finish === "Style's own" ? {} : { finish }) };
    // `fonts` is here so the film printing is drawn again once its typefaces have arrived.
  }, [L, n, pattern, palette, finish, fonts]);

  const deck = useMemo<Card[]>(
    () =>
      L.deck ??
      Array.from({ length: n }, (_, i) => {
        const base = CARDS[i % CARDS.length];
        const content: CardContent = { ...base, title: TITLES[i], number: `${String(i + 1).padStart(2, "0")} / ${n}`, rarity: rarity === "Mixed" ? RARITIES[i % 5] : rarity === "All common" ? "common" : "legendary", logo: MARK };
        return { content, art: PICTURES[i % PICTURES.length] };
      }),
    [n, rarity, L],
  );

  const reducedMotion = motion === "As the phone asks" ? "auto" : motion === "Reduced";
  const layOut = async (how: "fan" | "wide" | "pile" | "grid") => {
    setShown(-1);
    const room = cards()[0]?.room ?? { width: 2.6, height: 3.5, card: 0.86 };
    // The plain fan fits the screen by itself. The others are sized here from the room there is.
    if (how === "fan") await fan(cards());
    if (how === "wide") await fan(cards(), { spread: 1.5 / Math.max(1, n - 1), radius: room.width * 0.42, scale: Math.min(0.5, room.width * 0.17), y: 0.1 });
    if (how === "pile") await pile(cards(), { scale: 0.5 });
    if (how === "grid") await deal(cards(), grid(n, room));
  };
  // A look may bring its own spring for turning a card over.
  const turnOver = (c: StageCardHandle) => (L.turn ? c.to({ rotY: (Math.round(c.pose.rotY / Math.PI) + 1) * Math.PI }, L.turn) : flip(c));
  const sealAgain = () => {
    setShown(-1);
    stage.current?.reset();
    stack(cards());
    setSaid("Sealed again.");
  };
  // A different number of cards is a different deck: start from a sealed pack.
  useEffect(() => {
    const t = setTimeout(sealAgain, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  return (
    <>
      <div className="top">
        <Stage
          ref={stage}
          className="view"
          theme={L.theme}
          scheme={scheme}
          design={design}
          control={control}
          tearDirection={direction}
          reducedMotion={reducedMotion}
          idle={idle === "Idle sway"}
          dropOnOpen={drop === "Wrapper drops"}
          fit={0.46}
          {...L.stage}
          {...FEELS[feel]}
          onTearStart={() => setSaid("Tearing…")}
          onTearEnd={(will) => setSaid(will ? "Let go far enough: it opens." : "Let go early: it springs shut.")}
          onOpen={async () => {
            setSaid("Open. The cards rise and fan out. Tap a card to bring it forward, tap again to turn it.");
            await rise(cards(), L.rise);
            await layOut("fan");
          }}
          onContext={(ok) => setSaid(ok ? "Graphics are back." : "No WebGL here: the pack falls back to a flat picture and cards are not drawn.")}
        >
          {deck.map((d, i) => (
            <StageCard
              key={i}
              theme={L.cards}
              content={d.content}
              art={d.art}
              artMask={L.deck ? (masks === "Foil on the picture" ? d.artMask : undefined) : masks === "Foil on the picture" && i % 3 === 0 ? sceneMask : undefined}
              {...L.card}
              holoPattern={holo === "Style's own" ? undefined : holo}
              texture={texture === "Style's own" ? undefined : texture}
              finish={cardFinish === "Style's own" || cardFinish === "film" ? undefined : cardFinish}
              interactive
            >
              <button
                type="button"
                className="tap"
                aria-label={d.content?.title ?? `Card ${i + 1}`}
                onClick={async () => {
                  const c = cards()[i];
                  if (shown === i) return void turnOver(c);
                  setShown(i);
                  setSaid(`${d.content?.title ?? "Card"}${d.content?.rarity ? `, ${d.content.rarity}` : ""}. Tap again to turn it over.`);
                  await present(c, { scale: 0.86 });
                }}
              />
            </StageCard>
          ))}
        </Stage>
        <div className="bar">
          <button type="button" className="go" onClick={() => stage.current?.open()}>Open</button>
          <button type="button" onClick={sealAgain}>Seal again</button>
          <button type="button" onClick={() => layOut("fan")}>Fan</button>
          <button type="button" onClick={() => layOut("wide")}>Wide fan</button>
          <button type="button" onClick={() => layOut("pile")}>Pile</button>
          <button type="button" onClick={() => layOut("grid")}>Grid</button>
          <button type="button" onClick={() => cards().forEach((c) => void turnOver(c))}>Turn all</button>
          <Meter />
        </div>
      </div>

      <div className="panel">
        <p className="note" aria-live="polite">{said}</p>
        <Chips label="Style" options={LOOKS.map((l) => l.label)} value={look} onChange={setLook} note={L.from + (L.needsFonts && !fonts ? " Loading its typefaces…" : "")} />
        {L.page ? null : <Chips label="Page behind it" options={["Dark page", "Light page"] as const} value={page} onChange={setPage} />}
        <Chips label="Follow the page?" options={["auto", "dark", "light"] as const} value={scheme} onChange={setScheme} note="Auto: styles that have a light look (Default, Flagship) use it on a light page." />
        {!L.theme && !L.design ? (
          <>
            <Chips label="Default design: colours" options={Object.keys(PALETTES)} value={palette} onChange={setPalette} />
            <Chips label="Default design: ground" options={PATTERNS} value={pattern} onChange={setPattern} />
          </>
        ) : null}
        <Chips label="Pack finish" options={FINISHES} value={finish} onChange={setFinish} />
        <Chips label="Foil, tear, motion and light" options={Object.keys(FEELS)} value={feel} onChange={setFeel} note="Each is a ready-made setting. The page with a slider for every number is linked below." />
        <Chips label="Dragging the pack" options={["tear", "orbit"] as const} value={control} onChange={setControl} note="Orbit: drag turns the pack right round, tap opens it." />
        <Chips label="Tear from" options={["ltr", "rtl"] as const} value={direction} onChange={setDirection} />
        <Chips label="After opening" options={["Wrapper drops", "Wrapper stays"] as const} value={drop} onChange={setDrop} />
        {L.deck ? null : (
          <>
            <Chips label="Cards" options={["5 cards", "12 cards"] as const} value={count} onChange={setCount} />
            <Chips label="Card rarity" options={["Mixed", "All common", "All legendary"] as const} value={rarity} onChange={setRarity} />
          </>
        )}
        <Chips label="Card finish" options={FINISHES.filter((f) => f !== "film")} value={cardFinish} onChange={setCardFinish} />
        <Chips label="Card rainbow" options={HOLOS} value={holo} onChange={setHolo} />
        <Chips label="Card surface" options={TEXTURES} value={texture} onChange={setTexture} />
        <Chips label="Pictures" options={["Foil on the picture", "Plain pictures"] as const} value={masks} onChange={setMasks} />
        <Chips label="Motion" options={["As the phone asks", "Reduced", "Full"] as const} value={motion} onChange={setMotion} />
        <Chips label="At rest" options={["Idle sway", "No idle sway"] as const} value={idle} onChange={setIdle} />
        <p className="links">
          <a href="./tune.html">A slider for every number</a>
          <a href="./card.html">Cards by themselves</a>
          <a href="./styles.html">All styles side by side</a>
          <a href="./index.html">Pack only</a>
        </p>
        <p className="note">foilpack {VERSION} · screen {window.innerWidth}×{window.innerHeight} at {window.devicePixelRatio}x</p>
      </div>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
