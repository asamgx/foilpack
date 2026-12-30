import { StrictMode, createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { DEFAULT_COLORS, DEFAULT_FIT, DEFAULT_FOIL, DEFAULT_INK, DEFAULT_LAYOUT, Stage, StageCard, VERSION, arcade, chrome, classic, deal, defineTheme, fan, finishOf, flagship, flip, paper, pile, playful, present, reveal, rise, stack, ticket, ticketLime, ticketViolet } from "@asamgx/foilpack";
import type { CardContent, CardPose, MoveOptions, PackDesign, StageCardHandle, StageCardOptions, StageHandle, StageOptions, Theme } from "@asamgx/foilpack";
import { dotGround } from "./examples/ground";
import groundSource from "./examples/ground.ts?raw";
import { posterPrinting } from "./examples/printing";
import printingSource from "./examples/printing.ts?raw";
import { postcard } from "./examples/frame";
import frameSource from "./examples/frame.ts?raw";
import { ownFaces } from "./examples/faces";
import facesSource from "./examples/faces.ts?raw";
import { carousel } from "./examples/moves";
import movesSource from "./examples/moves.ts?raw";
import { CARDS, MARK, PICTURES, sceneMask } from "./sample";
import { drawFlat, picture, printed, resolved, samePrint } from "./probe";
import { fromAddress, toAddress, type Changes } from "./address";
import type { Card, Look } from "./looks";
import "./customize.css";

const BUILT_IN: Look[] = [
  { label: "Default", cards: flagship, from: "No theme: the pack's own built-in design. Cards use Flagship." },
  { label: "Flagship", theme: flagship, cards: flagship, from: "Built in" },
  { label: "Classic", theme: classic, cards: classic, from: "Built in" },
  { label: "Chrome", theme: chrome, cards: chrome, from: "Built in" },
  { label: "Arcade", theme: arcade, cards: arcade, from: "Built in" },
  { label: "Paper", theme: paper, cards: paper, from: "Built in" },
  { label: "Playful", theme: playful, cards: playful, from: "Built in" },
  { label: "Ticket", theme: ticket, cards: ticket, from: "Built in" },
  { label: "Ticket lime", theme: ticketLime, cards: ticketLime, from: "Built in" },
  { label: "Ticket violet", theme: ticketViolet, cards: ticketViolet, from: "Built in" },
];

const PACKAGED = import.meta.env.MODE === "package";

const EXAMPLES: Record<string, { what: string; source: string }> = {
  None: { what: "", source: "" },
  "Own ground": { what: "design.pattern as a function: your own ground under the built-in words and mark.", source: groundSource },
  "Own printing": { what: "design.draw: your own printing for the whole pack, replacing the built-in artwork.", source: printingSource },
  "Own card theme": { what: "defineTheme with your own frame and back: a new card design, with a light-page variant.", source: frameSource },
  "Own card faces": { what: "front and back given directly, with no theme and no frame.", source: facesSource },
  "Own move": { what: "card.to() and card.room: your own lay-out. Open the pack, then press Run the move.", source: movesSource },
};

const Settings = createContext<{ set: Changes; put: (k: string, v: string | number | boolean | undefined) => void }>({ set: {}, put: () => {} });

function group<T>(set: Changes, prefix: string): T | undefined {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(set)) if (k.startsWith(prefix + ".") && !k.slice(prefix.length + 1).includes(".")) out[k.slice(prefix.length + 1)] = v;
  return Object.keys(out).length ? (out as T) : undefined;
}

const WHY = {
  own: "The pack is printed by one function here, and it does not use this.",
  fixed: "This style sets its own.",
  noLayout: "The built-in pieces are turned off under Layout.",
  removed: "This piece is removed under Layout.",
  note: "Only styles with a place for a note print one, such as Ticket.",
  noLogo: "There is no logo.",
  noPicture: "Needs a picture first.",
  unseen: "Nothing in this design shows it.",
  numbers: "The numbers below have taken over.",
  glowOff: "The light is switched off below.",
  shadowOff: "Shadows are switched off below.",
  onePage: "This style has one look for every page.",
  still: "Reduced motion keeps the pack still.",
  idleOff: "Idle motion is off.",
  orbit: "In orbit a drag turns the pack and a tap opens it.",
  fixedPack: "The visitor cannot tear this pack.",
  faces: "The example gives finished faces, so no frame prints this.",
};
const REASONS = Object.values(WHY);
const ONCE = REASONS.map((_, i) => `[data-why="${i}"] + [data-why="${i}"] .why`).join(",") + "{display:none}";
const Why = createContext<(k: string) => string | undefined>(() => undefined);

function useWhy(k: string) {
  const why = useContext(Why)(k);
  const row = why ? { "data-why": REASONS.indexOf(why) } : {};
  const told = why ? <small className="why" id={`${k}-why`}>{why}</small> : null;
  return { off: !!why, row, told, describedBy: why ? `${k}-why` : undefined };
}

function Num({ k, label, min, max, step, def }: { k: string; label: string; min: number; max: number; step?: number; def: number }) {
  const { set, put } = useContext(Settings);
  const { off, row, told, describedBy } = useWhy(k);
  const on = k in set;
  const v = on ? (set[k] as number) : def;
  const st = step ?? (max - min) / 200;
  return (
    <div className={`num${on ? " set" : ""}${off ? " off" : ""}`} {...row}>
      <label htmlFor={k}>{label}</label>
      <input id={k} type="range" min={min} max={max} step={st} value={v} disabled={off} aria-describedby={describedBy} onChange={(e) => put(k, Number(e.target.value))} />
      <output>{st >= 1 ? v : v.toFixed(2)}</output>
      {on ? <button type="button" className="undo" aria-label={`Reset ${label}`} onClick={() => put(k, undefined)}>×</button> : <span />}
      {told}
    </div>
  );
}
function Text({ k, label, def }: { k: string; label: string; def: string }) {
  const { set, put } = useContext(Settings);
  const { off, row, told, describedBy } = useWhy(k);
  const on = k in set;
  return (
    <div className={`row${on ? " set" : ""}${off ? " off" : ""}`} {...row}>
      <label htmlFor={k}>{label}</label>
      <input id={k} type="text" value={on ? String(set[k]) : def} disabled={off} aria-describedby={describedBy} onChange={(e) => put(k, e.target.value)} />
      {on ? <button type="button" className="undo" aria-label={`Reset ${label}`} onClick={() => put(k, undefined)}>×</button> : <span />}
      {told}
    </div>
  );
}
function Colour({ k, label, def }: { k: string; label: string; def: string }) {
  const { set, put } = useContext(Settings);
  const { off, row, told, describedBy } = useWhy(k);
  const on = k in set;
  return (
    <div className={`row${on ? " set" : ""}${off ? " off" : ""}`} {...row}>
      <label htmlFor={k}>{label}</label>
      <input id={k} type="color" value={on ? String(set[k]) : def} disabled={off} aria-describedby={describedBy} onChange={(e) => put(k, e.target.value)} />
      {on ? <button type="button" className="undo" aria-label={`Reset ${label}`} onClick={() => put(k, undefined)}>×</button> : <span />}
      {told}
    </div>
  );
}
function Pick({ k, label, options, note }: { k: string; label: string; options: readonly string[]; note?: ReactNode }) {
  const { set, put } = useContext(Settings);
  const { off, row, told, describedBy } = useWhy(k);
  const now = k in set ? String(set[k]) : options[0];
  return (
    <fieldset className={off ? "off" : undefined} disabled={off} aria-describedby={describedBy} {...row}>
      <legend>{label}</legend>
      {options.map((o, i) => (
        <button key={o} type="button" aria-pressed={o === now} onClick={() => put(k, i === 0 ? undefined : o)}>{o}</button>
      ))}
      {told}
      {note && !off ? <p className="note" style={{ flexBasis: "100%" }}>{note}</p> : null}
    </fieldset>
  );
}
const THUMB = 56;
function Thumb({ look, light }: { look: Look; light: boolean }) {
  const at = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = at.current!;
    const design = { title: "Unwrapped", kicker: "Series 01", edition: "2026", smallPrint: "5 stories inside", note: "Tear here. One year in cards.", logo: MARK, ...look.design };
    drawFlat(canvas, design, look.theme, light, THUMB * Math.min(2, window.devicePixelRatio || 1));
  }, [look, light]);
  return <canvas ref={at} aria-hidden="true" />;
}

type Scene = "sealed" | "torn" | "cards";
const Show = createContext<(scene: Scene) => void>(() => {});

function Section({ title, hint, open, scene, children }: { title: string; hint?: string; open?: boolean; scene?: Scene; children: ReactNode }) {
  const show = useContext(Show);
  const bring = () => scene && show(scene);
  return (
    <details open={open}>
      <summary><span>{title}{hint ? <small>{hint}</small> : null}</span></summary>
      <div className="body" onInputCapture={bring} onClickCapture={bring}>{children}</div>
    </details>
  );
}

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

const WIDE = "(min-width: 900px) and (min-height: 480px)";
function useWide() {
  const [wide, setWide] = useState(() => matchMedia(WIDE).matches);
  useEffect(() => {
    const query = matchMedia(WIDE);
    const read = () => setWide(query.matches);
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);
  return wide;
}

const NEAR_WIDTH = 380;
function nearScale(c: StageCardHandle, tall: number, stageWidth: number) {
  const { width, height, card } = c.room;
  return Math.min((height * 0.8) / (card * tall), (width * 0.86) / card, (NEAR_WIDTH * width) / (stageWidth * card));
}

function grid(count: number, room: { width: number; height: number; card: number }, tall: number): Partial<CardPose>[] {
  const cols = count > 6 ? 4 : count > 4 ? 3 : count;
  const rows = Math.ceil(count / cols);
  const scale = Math.min((room.width * 0.94) / (cols * room.card * 1.06), (room.height * 0.9) / (rows * room.card * tall * 1.06), 0.7);
  const dx = room.card * scale * 1.06, dy = room.card * tall * scale * 1.06;
  return Array.from({ length: count }, (_, i) => ({ x: ((i % cols) - (cols - 1) / 2) * dx, y: ((rows - 1) / 2 - Math.floor(i / cols)) * dy, z: 0, rotZ: 0, scale }));
}

function asCode(value: unknown, depth = 1): string {
  const pad = "  ".repeat(depth);
  if (typeof value === "function") return "/* your function: see the examples */";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value !== "object" || value === null) return String(value);
  if (Array.isArray(value)) return `[${value.map((v) => asCode(v, depth)).join(", ")}]`;
  if ("frame" in value && "back" in value && "name" in value) return String((value as Theme).name).replace(/-(\w)/g, (_m, c: string) => c.toUpperCase());
  const rows = Object.entries(value).filter(([, v]) => v !== undefined);
  if (!rows.length) return "{}";
  const flat = rows.map(([k, v]) => `${k}: ${asCode(v, depth + 1)}`);
  return flat.join(", ").length < 70 && !flat.some((f) => f.includes("\n")) ? `{ ${flat.join(", ")} }` : `{\n${flat.map((f) => `${pad}  ${f}`).join(",\n")}\n${pad}}`;
}
const asProps = (o: Record<string, unknown>) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => (typeof v === "string" ? `  ${k}=${JSON.stringify(v)}` : `  ${k}={${asCode(v)}}`))
    .join("\n");

const SLOTS = Object.keys(DEFAULT_LAYOUT) as (keyof typeof DEFAULT_LAYOUT)[];
const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"];
const TITLES = ["First Light", "Night Shift", "Summit", "Low Tide", "Encore", "Long Road", "Home", "Detour", "Overtime", "Reset", "Second Wind", "Afterglow"];
const SWATCHES = ["Ground", "Ground 2", "Accent", "Accent 2"];
const WORDS = ["title", "kicker", "edition", "smallPrint", "note", "lot"];
const LOGOS = ["Sample mark", "None"];
const LOGO_MODES = ["stroke", "fill"];
const STAMPS = ["Style's own", "mark", "title", "both", "none"];
const PATTERNS = ["Style's own", "plain", "band", "split", "stripe"];
const ARTS = ["None", "Sample picture"];
const MASKS = ["None", "Sample foil"];
const LAYOUTS = ["As set below", "None of it"];
const ALIGNS = ["Style's own", "left", "center", "right"];

type Value = string | number | boolean | undefined;
function probes(s: Changes, slot: (typeof SLOTS)[number]): [string, Value[]][] {
  const other = <T extends Value>(k: string, a: T, b: T): [string, Value[]] => [k, [s[k] === a ? b : a]];
  const choice = (k: string, options: readonly string[]): [string, Value[]] => [k, options.map((o, i) => (i === 0 ? undefined : o)).filter((v) => v !== s[k])];
  const at = (k: "x" | "y" | "size") => (s[`layout.${slot}.${k}`] as number | undefined) ?? DEFAULT_LAYOUT[slot][k];
  const shift = (v: number) => (v < 0.5 ? v + 0.3 : v - 0.3);
  return [
    ...WORDS.map((w) => other(`words.${w}`, "Qq", "Zz")),
    other("fontFamily", "Georgia, serif", "Courier New, monospace"),
    other("monoFamily", "Georgia, serif", "Courier New, monospace"),
    ...[0, 1, 2, 3].map((i) => other(`colors.${i}`, "#ff00ff", "#00ff00")),
    other("ink", "#ff00ff", "#00ff00"),
    other("foil", "#ff00ff", "#00ff00"),
    choice("logo", LOGOS),
    choice("logo.mode", LOGO_MODES),
    other("logo.strokeWidth", 14, 2),
    choice("stamp", STAMPS),
    choice("pattern", PATTERNS),
    choice("art", ARTS),
    choice("artMask", MASKS),
    choice("layout", LAYOUTS),
    [`layout.${slot}.off`, [s[`layout.${slot}.off`] ? undefined : true]],
    [`layout.${slot}.x`, [shift(at("x"))]],
    [`layout.${slot}.y`, [shift(at("y"))]],
    [`layout.${slot}.size`, [at("size") > 0.03 ? at("size") * 0.5 : at("size") * 2]],
    choice(`layout.${slot}.align`, ALIGNS),
  ];
}
const PRINTED = /^(words\.|logo|stamp$|fontFamily$|monoFamily$|colors\.|ink$|foil$|glow|pattern$|finish|art$|artMask$|layout|aspect$|seed$|control$)/;
const FINE = /^(layout|creases\.|seed$|control$|tear|openThreshold$|open$|dropOnOpen$|shape\.|aspect$|fit$|motion\.|reducedMotion$|idle$|hint$|interactive$|paused$|hidden$|light\.|move\.)/;
function whenIdle(step: (left: () => number) => void) {
  const budget = () => {
    const from = performance.now();
    return () => 6 - (performance.now() - from);
  };
  if ("requestIdleCallback" in window) requestIdleCallback((d) => step(d.didTimeout ? budget() : () => d.timeRemaining()), { timeout: 100 });
  else setTimeout(() => step(budget()), 30);
}
const changedBy = (s: Changes, k: string, v: Value): Changes => {
  const next = { ...s };
  if (v === undefined) delete next[k];
  else next[k] = v;
  return next;
};

const HOW = "Tear the pack along its top, or tap it.";

function App() {
  const stage = useRef<StageHandle>(null);
  const [first] = useState(() => fromAddress(location.hash));
  const [set, setSet] = useState<Changes>(first.set);
  const put = (k: string, v: Value) => setSet((old) => changedBy(old, k, v));
  const has = (k: string) => k in set;
  const str = (k: string) => (k in set ? String(set[k]) : undefined);
  const num = (k: string) => (k in set ? (set[k] as number) : undefined);

  const [look, setLook] = useState(first.look);
  const [page, setPage] = useState(first.page);
  const [example, setExample] = useState(first.example in EXAMPLES ? first.example : "None");
  const [slot, setSlot] = useState<(typeof SLOTS)[number]>("title");
  const [said, setSaid] = useState(HOW);
  const [shown, setShown] = useState(-1);
  const [extra, setExtra] = useState<Look[]>([]);
  const [fonts, setFonts] = useState(false);
  const [upload, setUpload] = useState<{ pack?: string; card?: string }>({});
  const [copied, setCopied] = useState(false);
  const [held, setHeld] = useState(false);
  const [loadedPictures, setLoadedPictures] = useState(0);
  const opened = useRef(false);
  const fanned = useRef(false);
  const onceOpen = useRef<(() => unknown) | null>(null);

  useEffect(() => {
    import("./extra-looks").then((m) => m.extraLooks()).then((looks) => (setExtra(looks), setFonts(true)), (err) => console.warn("The other projects' looks could not be loaded", err));
  }, []);

  const address = toAddress({ look, page, example, set });
  const keepAddress = () => {
    if (address !== location.hash.slice(1)) history.replaceState(null, "", address ? `#${address}` : location.pathname + location.search);
  };
  useEffect(() => {
    const t = setTimeout(keepAddress, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);
  useEffect(() => {
    const read = () => {
      const s = fromAddress(location.hash);
      setSet(s.set);
      setLook(s.look);
      setPage(s.page);
      setExample(s.example in EXAMPLES ? s.example : "None");
    };
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  const copyLink = () => {
    keepAddress();
    const left = Object.values(set).includes("Your picture") ? " A picture chosen from this device is not part of it." : "";
    navigator.clipboard?.writeText(location.href).then(() => setSaid(`Link to this design copied.${left}`), () => setSaid("The link is in the address bar; it could not be copied from here."));
  };

  const LOOKS = useMemo(() => [...BUILT_IN, ...extra], [extra]);
  const L = LOOKS.find((l) => l.label === look) ?? BUILT_IN[1];
  const n = L.deck ? L.deck.length : (num("count") ?? 5);
  const cards = () => stage.current?.cards ?? [];
  const previewFit = useWide() ? DEFAULT_FIT : 0.46;

  const pageLight = useMemo(() => {
    if (!L.page) return page === "Light page";
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(L.page!.slice(i, i + 2), 16));
    return r * 0.3 + g * 0.6 + b * 0.1 > 140;
  }, [page, L]);
  useEffect(() => {
    const root = document.documentElement;
    if (L.page) root.style.setProperty("--bg", L.page);
    else root.style.removeProperty("--bg");
    root.dataset.theme = pageLight ? "light" : "dark";
  }, [pageLight, L]);

  const baseColours = L.theme?.colors ?? DEFAULT_COLORS;
  const designFrom = (set: Changes): PackDesign => {
    const has = (k: string) => k in set;
    const str = (k: string) => (k in set ? String(set[k]) : undefined);
    const num = (k: string) => (k in set ? (set[k] as number) : undefined);
    const words: PackDesign = {
      title: str("words.title") ?? "Unwrapped",
      kicker: str("words.kicker") ?? "Series 01",
      edition: str("words.edition") ?? "2026",
      smallPrint: str("words.smallPrint") ?? `${n} stories inside`,
      note: str("words.note") ?? "Tear here. One year in cards.",
    };
    const d: PackDesign = { ...words, logo: str("logo") === "None" ? undefined : { ...MARK, mode: (str("logo.mode") as "stroke" | "fill") ?? undefined, strokeWidth: num("logo.strokeWidth") }, ...L.design };
    if (has("words.lot")) d.lot = set["words.lot"] === "" ? false : String(set["words.lot"]);
    if (has("stamp")) d.stamp = str("stamp") as PackDesign["stamp"];
    if (has("fontFamily")) d.fontFamily = str("fontFamily");
    if (has("monoFamily")) d.monoFamily = str("monoFamily");
    if ([0, 1, 2, 3].some((i) => has(`colors.${i}`))) d.colors = [0, 1, 2, 3].map((i) => str(`colors.${i}`) ?? baseColours[i] ?? baseColours[0]);
    if (has("ink")) d.ink = str("ink");
    if (has("foil")) d.foil = str("foil");
    if (str("glow") === "Off") d.glow = false;
    else if (has("glow.color")) d.glow = str("glow.color");
    if (has("pattern")) d.pattern = str("pattern") as PackDesign["pattern"];
    const numbers = group<NonNullable<Exclude<PackDesign["finish"], string>>>(set, "finish");
    if (numbers) d.finish = numbers;
    else if (has("finishName")) d.finish = str("finishName") as PackDesign["finish"];
    if (str("art") === "Sample picture") d.art = PICTURES[0];
    if (str("art") === "Your picture" && upload.pack) d.art = upload.pack;
    if (d.art && str("artMask") === "Sample foil") d.artMask = sceneMask;
    if (str("layout") === "None of it") d.layout = false;
    else {
      const layout: Record<string, object | false> = {};
      for (const s of SLOTS) {
        if (set[`layout.${s}.off`]) layout[s] = false;
        else {
          const moved = group<object>(set, `layout.${s}`);
          if (moved) layout[s] = moved;
        }
      }
      if (Object.keys(layout).length) d.layout = { ...(typeof L.design?.layout === "object" ? L.design.layout : {}), ...layout };
    }
    if (example === "Own ground") d.pattern = dotGround;
    if (example === "Own printing") d.draw = posterPrinting;
    return d;
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const design = useMemo(() => designFrom(set), [set, L, n, upload.pack, example, fonts]);

  const stageProps: Partial<StageOptions> = {
    theme: L.theme,
    scheme: str("scheme") as StageOptions["scheme"],
    control: str("control") as StageOptions["control"],
    tearDirection: str("tearDirection") as StageOptions["tearDirection"],
    reducedMotion: str("reducedMotion") === "Reduced" ? true : str("reducedMotion") === "Full" ? false : undefined,
    idle: str("idle") === "Off" ? false : undefined,
    hint: str("hint") === "Off" ? false : undefined,
    interactive: str("interactive") === "Off" ? false : undefined,
    paused: str("paused") === "On" ? true : undefined,
    hidden: str("hidden") === "On" ? true : undefined,
    dropOnOpen: str("dropOnOpen") === "Wrapper stays" ? false : undefined,
    label: str("label"),
    seed: num("seed"),
    open: num("open") ?? (held ? 0.55 : undefined),
    openThreshold: num("openThreshold"),
    aspect: num("aspect"),
    fit: num("fit") ?? previewFit,
    ...L.stage,
    cardWidth: num("cardWidth") ?? L.stage?.cardWidth,
    cardAspect: num("cardAspect") ?? L.stage?.cardAspect,
    cardResolution: num("cardResolution") ?? L.stage?.cardResolution,
    creases: group(set, "creases"),
    tear: group(set, "tear"),
    motion: group(set, "motion"),
    light: group(set, "light"),
    shape: group(set, "shape"),
  };
  if (has("fit")) stageProps.fit = num("fit");
  if (has("aspect")) stageProps.aspect = num("aspect");

  const cardTheme = example === "Own card theme" ? postcard : L.cards;
  const cardProps: Partial<StageCardOptions> = {
    ...L.card,
    holoPattern: str("card.holoPattern") as StageCardOptions["holoPattern"],
    texture: str("card.texture") as StageCardOptions["texture"],
    finish: group<NonNullable<Exclude<StageCardOptions["finish"], string>>>(set, "cardFinish") ?? (str("card.finishName") as StageCardOptions["finish"]),
    edge: str("card.edge"),
    corner: num("card.corner"),
    thickness: num("card.thickness") ?? L.card?.thickness,
    bend: num("card.bend") ?? L.card?.bend,
    shadow: str("card.shadowOff") === "Off" ? false : num("card.shadow"),
    seed: num("card.seed"),
    lazy: str("card.lazy") === "On" ? true : undefined,
    ...(example === "Own card faces" ? ownFaces : {}),
  };
  const deck = useMemo<Card[]>(() => {
    if (L.deck) return L.deck;
    const rarity = str("card.rarity");
    const picture = str("card.art");
    return Array.from({ length: n }, (_, i) => {
      const base = CARDS[i % CARDS.length];
      const content: CardContent = {
        ...base,
        title: i === 0 ? (str("card.title") ?? TITLES[0]) : TITLES[i],
        kicker: i === 0 ? (str("card.kicker") ?? base.kicker) : base.kicker,
        text: i === 0 ? (str("card.text") ?? base.text) : base.text,
        number: `${String(i + 1).padStart(2, "0")} / ${n}`,
        rarity: rarity && rarity !== "Mixed" ? rarity : RARITIES[i % 5],
        logo: MARK,
      };
      const art = picture === "No pictures" ? undefined : picture === "Your picture" && upload.card ? upload.card : PICTURES[i % PICTURES.length];
      return { content, art, artMask: art && str("card.artMask") !== "Off" && picture !== "Your picture" && i % 3 === 0 ? sceneMask : undefined };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, L, set, upload.card]);

  const tall = num("cardAspect") ?? 1.4;

  const lit = str("scheme") === "light" || (str("scheme") !== "dark" && pageLight);
  const [ignored, setIgnored] = useState<ReadonlySet<string>>(new Set());
  const printedFrom = JSON.stringify(Object.entries(set).filter(([k]) => PRINTED.test(k)));
  useEffect(() => {
    const on = { theme: L.theme, aspect: num("aspect") ?? L.stage?.aspect ?? 1.62, seed: num("seed") ?? 1, back: str("control") === "orbit" };
    const loaded = () => setLoadedPictures((c) => c + 1);
    const shot = (s: Changes, light = lit) => {
      const d = designFrom(s);
      return printed(d, { ...on, light, pictures: { art: picture(d.art, loaded), artMask: picture(d.artMask, loaded) } });
    };
    const jobs = probes(set, slot);
    const out = new Set<string>();
    let base: Uint8ClampedArray[] | undefined;
    let next = 0;
    let stopped = false;
    const step = (left: () => number) => {
      if (stopped) return;
      base ??= shot(set);
      do {
        const [k, tries] = jobs[next++];
        if (tries.every((v) => samePrint(base!, shot(changedBy(set, k, v))))) out.add(k);
      } while (next < jobs.length && left() > 3);
      if (next < jobs.length) return whenIdle(step);
      const d = designFrom(set);
      const finish = (light: boolean) => JSON.stringify(finishOf(resolved(d, L.theme, light).finish));
      if (!cardTheme.light && finish(true) === finish(false) && samePrint(shot(set, true), shot(set, false))) out.add("scheme");
      setIgnored(out);
    };
    whenIdle(step);
    return () => {
      stopped = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printedFrom, L, n, upload.pack, example, fonts, slot, lit, cardTheme, loadedPictures]);

  const why = (k: string): string | undefined => {
    if (ignored.has(k)) {
      const d = resolved(design, L.theme, lit);
      const word = k.startsWith("words.") ? k.slice(6) : k.startsWith("layout.") ? k.split(".")[1] : "";
      if (k === "scheme") return WHY.onePage;
      if (d.draw) return WHY.own;
      if (L.design && !k.startsWith("layout") && (word || k.split(".")[0]) in L.design) return WHY.fixed;
      if (k.startsWith("logo.") && !d.logo) return WHY.noLogo;
      if (k === "artMask" && !d.art) return WHY.noPicture;
      if (d.layout === false && k !== "layout") return WHY.noLayout;
      if (word && typeof d.layout === "object" && d.layout[word as (typeof SLOTS)[number]] === false && !k.endsWith(".off")) return WHY.removed;
      if (k === "words.note") return WHY.note;
      return WHY.unseen;
    }
    const still = str("reducedMotion") === "Reduced" || (!has("reducedMotion") && matchMedia("(prefers-reduced-motion: reduce)").matches);
    const idleOff = str("idle") === "Off";
    const fixedPack = str("interactive") === "Off";
    const orbit = str("control") === "orbit";
    if (k === "finishName" && group(set, "finish")) return WHY.numbers;
    if (k === "card.finishName" && group(set, "cardFinish")) return WHY.numbers;
    if (k === "glow.color" && str("glow") === "Off") return WHY.glowOff;
    if (k === "card.shadow" && str("card.shadowOff") === "Off") return WHY.shadowOff;
    if (still && ["motion.tilt", "motion.sway", "motion.float", "motion.spring", "idle", "hint", "openThreshold"].includes(k)) return WHY.still;
    if (idleOff && ["motion.sway", "motion.float", "hint"].includes(k)) return WHY.idleOff;
    if (fixedPack && ["hint", "openThreshold"].includes(k)) return WHY.fixedPack;
    if (orbit && ["motion.tilt", "openThreshold"].includes(k)) return WHY.orbit;
    if (example === "Own card faces" && ["card.title", "card.kicker", "card.text", "card.art", "card.artMask"].includes(k)) return WHY.faces;
    return undefined;
  };
  const move: MoveOptions = { stiffness: num("move.stiffness"), damping: num("move.damping") };
  const layOut = async (how: "fan" | "wide" | "pile" | "grid" | "own") => {
    setShown(-1);
    fanned.current = true;
    const room = cards()[0]?.room ?? { width: 2.6, height: 3.5, card: 0.86 };
    if (how === "fan") await fan(cards(), { stagger: num("move.stagger") });
    if (how === "wide") await fan(cards(), { spread: 1.5 / Math.max(1, n - 1), radius: room.width * 0.42, scale: Math.min(0.5, room.width * 0.17), y: 0.1, stagger: num("move.stagger") });
    if (how === "pile") await pile(cards(), { scale: 0.5, stagger: num("move.stagger") });
    if (how === "grid") await deal(cards(), grid(n, room, tall), { stagger: num("move.stagger") });
    if (how === "own") await carousel(cards());
  };
  const turnOver = (c: StageCardHandle) => {
    const spring = L.turn ?? (move.stiffness || move.damping ? move : undefined);
    return spring ? c.to({ rotY: (Math.round(c.pose.rotY / Math.PI) + 1) * Math.PI }, spring) : flip(c);
  };
  const withCards = (run: () => unknown) => {
    if (opened.current) return void run();
    onceOpen.current = run;
    setHeld(false);
    stage.current?.open();
  };
  const show = (scene: Scene) => void setTimeout(() => bringTo(scene));
  const bringTo = (scene: Scene) => {
    if (scene === "torn") {
      if (opened.current) sealAgain();
      setHeld(true);
      setSaid("Held half torn so tear settings show. Press Seal again to let go.");
    } else if (held) {
      setHeld(false);
    }
    if (scene === "cards" && !opened.current) {
      setHeld(false);
      stage.current?.open();
    }
    if (scene === "sealed" && opened.current) sealAgain();
  };
  const sealAgain = (message = HOW) => {
    onceOpen.current = null;
    fanned.current = false;
    setShown(-1);
    setHeld(false);
    opened.current = false;
    stage.current?.reset();
    stack(cards());
    setSaid(message);
  };
  useEffect(() => {
    const t = setTimeout(() => sealAgain(), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);

  const pickFile = (which: "pack" | "card") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpload((u) => ({ ...u, [which]: URL.createObjectURL(file) }));
    put(which === "pack" ? "art" : "card.art", "Your picture");
  };

  const code = useMemo(() => {
    const { fit: _f, ...rest } = stageProps;
    const shownDesign = { ...design };
    if (typeof shownDesign.art === "string" && shownDesign.art.length > 60) shownDesign.art = "/your-picture.jpg";
    if (typeof shownDesign.artMask === "string") shownDesign.artMask = "/your-picture-foil.png";
    const cardShown = Object.fromEntries(Object.entries(cardProps).filter(([, v]) => v !== undefined));
    return `<Stage\n${asProps({ ...rest, fit: has("fit") ? num("fit") : undefined, design: shownDesign })}\n>\n  <StageCard\n${asProps({ theme: cardTheme, content: "{ title, kicker, number, rarity, text, facts }", art: "/card-picture.jpg", ...cardShown })
      .split("\n")
      .map((l) => "  " + l)
      .join("\n")
      .replace('content="{ title, kicker, number, rarity, text, facts }"', "content={{ title, kicker, number, rarity, text, facts }}")}\n  />\n</Stage>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set, design, L, example]);

  const changed = Object.keys(set).length;
  const fineChanged = Object.keys(set).filter((k) => FINE.test(k)).length + (example === "None" ? 0 : 1);
  const slotDefault = DEFAULT_LAYOUT[slot];

  return (
    <Settings.Provider value={{ set, put }}>
      <Show.Provider value={show}>
      <Why.Provider value={why}>
      <style>{ONCE}</style>
      <div className="split">
      <div className="top">
        <Stage
          ref={stage}
          className="view"
          {...stageProps}
          design={design}
          onTearStart={() => setSaid("Keep pulling across to tear it open.")}
          onTearEnd={(will) => setSaid(will ? "Far enough: it opens by itself." : "Let go too early, so it closed again. Pull further across.")}
          onOpen={async () => {
            opened.current = true;
            setSaid("Open. Tap a card to bring it forward, tap again to turn it.");
            await rise(cards(), L.rise);
            const next = onceOpen.current;
            onceOpen.current = null;
            await (next ? next() : layOut("fan"));
          }}
          onContext={(ok) => setSaid(ok ? "Graphics are back." : "This browser cannot draw the pack in 3D right now, so it shows a flat picture and no cards.")}
        >
          {deck.map((d, i) => (
            <StageCard key={i} theme={cardTheme} content={d.content} art={d.art} artMask={d.artMask} {...cardProps} interactive={str("card.interactive") !== "Off"}>
              <button
                type="button"
                className="tap"
                aria-label={d.content?.title ?? `Card ${i + 1}`}
                onClick={async () => {
                  const c = cards()[i];
                  if (shown === i) return void turnOver(c);
                  setShown(i);
                  setSaid(`${d.content?.title ?? "Card"}${d.content?.rarity ? `, ${d.content.rarity}` : ""}. Tap again to turn it over.`);
                  const scale = nearScale(c, stageProps.cardAspect ?? 1.4, document.querySelector(".view")!.clientWidth);
                  await (str("move.bring") === "reveal" ? reveal(c, { scale }) : present(c, { scale }));
                }}
              />
            </StageCard>
          ))}
        </Stage>
        <div className="bar">
          <button type="button" className="go" onClick={() => stage.current?.open()}>Open</button>
          <button type="button" onClick={() => sealAgain("Sealed again. Tear it along its top, or tap it.")}>Seal again</button>
          <button type="button" onClick={() => withCards(() => layOut("fan"))}>Fan</button>
          <button type="button" onClick={() => withCards(() => layOut("wide"))}>Wide fan</button>
          <button type="button" onClick={() => withCards(() => layOut("pile"))}>Pile</button>
          <button type="button" onClick={() => withCards(() => layOut("grid"))}>Grid</button>
          <button type="button" onClick={() => withCards(async () => {
            if (!fanned.current) await layOut("fan");
            cards().forEach((c) => void turnOver(c));
          })}>Turn all</button>
          <Meter />
        </div>
      </div>

      <div className="panel">
        <h1>foilpack playground</h1>
        <p className="note" aria-live="polite">{said}</p>
        <p className="note" style={{ marginTop: 6 }}>
          {changed ? `${changed} setting${changed === 1 ? "" : "s"} changed (shown in colour). ` : "Nothing changed yet: this is what the library does by itself. "}
          {changed ? <button type="button" className="undo" onClick={() => setSet({})}>Reset all</button> : null}{" "}
          <button type="button" className="undo" onClick={copyLink}>Copy link</button>
        </p>
        <p className="note" style={{ marginTop: 6 }}>The page address always holds this design, so a copied link opens it as it is now.</p>

        <Section title="Style" hint={look} open>
          <fieldset className="styles">
            <legend>Start from</legend>
            {LOOKS.map((l) => (
              <button key={l.label} type="button" className="style" aria-pressed={l.label === look} onClick={() => setLook(l.label)}>
                <Thumb look={l} light={lit} />
                {l.label}
              </button>
            ))}
            <p className="note" style={{ flexBasis: "100%" }}>{L.from}</p>
          </fieldset>
          {L.page ? null : (
            <fieldset>
              <legend>Page behind it</legend>
              {(["Dark page", "Light page"] as const).map((p) => (
                <button key={p} type="button" aria-pressed={p === page} onClick={() => setPage(p)}>{p}</button>
              ))}
            </fieldset>
          )}
          <Pick k="scheme" label="scheme" options={["auto", "dark", "light"]} note="auto: styles with a light look (Default, Flagship) use it on a light page." />
        </Section>

        <Section title="Words on the pack" hint="design.title, kicker…" scene="sealed">
          <Text k="words.title" label="title" def="Unwrapped" />
          <Text k="words.kicker" label="kicker" def="Series 01" />
          <Text k="words.edition" label="edition" def="2026" />
          <Text k="words.smallPrint" label="smallPrint" def={`${n} stories inside`} />
          <Text k="words.note" label="note" def="Tear here. One year in cards." />
          <Text k="words.lot" label="lot" def="Lot 0001" />
          <p className="note">An empty lot removes it.</p>
          <Text k="fontFamily" label="fontFamily" def="Helvetica Neue, Arial, sans-serif" />
          <Text k="monoFamily" label="monoFamily" def="ui-monospace, Menlo, monospace" />
          <Text k="label" label="label (for screen readers)" def="Open the pack" />
        </Section>

        <Section title="Colours" hint="design.colors, ink, foil, glow" scene="sealed">
          {SWATCHES.map((name, i) => (
            <Colour key={i} k={`colors.${i}`} label={`colors[${i}] ${name}`} def={/^#[0-9a-f]{6}$/i.test(baseColours[i] ?? "") ? baseColours[i] : "#888888"} />
          ))}
          <Colour k="ink" label="ink" def={L.theme?.ink ?? DEFAULT_INK} />
          <Colour k="foil" label="foil" def={L.theme?.foil ?? DEFAULT_FOIL} />
          <div onInputCapture={() => show("torn")}><Colour k="glow.color" label="glow" def="#fff1c9" /></div>
          <Pick k="glow" label="Light behind the pack as it opens" options={["On", "Off"]} />
          <p className="note">colors[0] is the ground. colors[1] is the band, split or stripes of the ground pattern, so it shows once a pattern other than plain is chosen. colors[2] and colors[3] are used by the colour strip and by card frames. The glow shows while the pack is being torn. Colours you set are never swapped for the page's light or dark look.</p>
        </Section>

        <Section title="Mark, ground and picture" hint="logo, stamp, pattern, art" scene="sealed">
          <Pick k="logo" label="logo" options={LOGOS} />
          <Pick k="logo.mode" label="logo.mode" options={LOGO_MODES} />
          <Num k="logo.strokeWidth" label="logo.strokeWidth" min={2} max={14} step={1} def={6} />
          <Pick k="stamp" label="stamp: what is pressed in metal" options={STAMPS} />
          <Pick k="pattern" label="pattern" options={PATTERNS} />
          <Pick k="art" label="art: a picture across the pack" options={upload.pack ? [...ARTS, "Your picture"] : ARTS} />
          <label className={why("art") ? "file off" : "file"} style={{ justifySelf: "start" }}>
            Choose a picture from this device
            <input type="file" accept="image/*" disabled={!!why("art")} onChange={pickFile("pack")} />
          </label>
          <Pick k="artMask" label="artMask: foil on the picture" options={MASKS} note="A mask says what the picture is made of: red is bare metal, green rainbow foil, blue raised." />
        </Section>

        <Section title="Finish" hint="design.finish" scene="sealed">
          <Pick k="finishName" label="By name" options={["Style's own", "metal", "holo", "gloss", "satin", "film"]} />
          <p className="note">Or by numbers. Moving any of these takes over from the name.</p>
          <Num k="finish.metal" label="metal" min={0} max={1} def={1} />
          <Num k="finish.holo" label="holo" min={0} max={1} def={0} />
          <Num k="finish.coat" label="coat" min={0} max={1} def={0.6} />
          <Num k="finish.rough" label="rough" min={0} max={1} def={0.34} />
        </Section>

        <Section title="Cards" hint="StageCard, cardWidth…" scene="cards">
          {L.deck ? <p className="note">This style brings its own five cards and words.</p> : (
            <>
              <Num k="count" label="How many" min={1} max={12} step={1} def={5} />
              <Pick k="card.rarity" label="content.rarity" options={["Mixed", ...RARITIES]} />
              <Text k="card.title" label="content.title (first card)" def={TITLES[0]} />
              <Text k="card.kicker" label="content.kicker (first card)" def={CARDS[0].kicker ?? ""} />
              <Text k="card.text" label="content.text (first card)" def={CARDS[0].text ?? ""} />
              <Pick k="card.art" label="art" options={upload.card ? ["Sample pictures", "No pictures", "Your picture"] : ["Sample pictures", "No pictures"]} />
              <label className="file" style={{ justifySelf: "start" }}>
                Choose a picture from this device
                <input type="file" accept="image/*" onChange={pickFile("card")} />
              </label>
              <Pick k="card.artMask" label="artMask: foil on some pictures" options={["On", "Off"]} />
            </>
          )}
          <Pick k="card.finishName" label="finish, by name" options={["Style's own", "metal", "holo", "gloss", "satin"]} />
          <p className="note">Or by numbers. Moving any of these takes over from the name.</p>
          <Num k="cardFinish.metal" label="metal" min={0} max={1} def={0.1} />
          <Num k="cardFinish.holo" label="holo" min={0} max={1} def={0} />
          <Num k="cardFinish.coat" label="coat" min={0} max={1} def={1} />
          <Num k="cardFinish.rough" label="rough" min={0} max={1} def={0.16} />
          <Pick k="card.holoPattern" label="holoPattern" options={["Style's own", "plain", "ice", "lines", "dots"]} />
          <Pick k="card.texture" label="texture" options={["Style's own", "none", "linen", "brushed", "etched"]} />
          <Colour k="card.edge" label="edge" def={/^#[0-9a-f]{6}$/i.test(cardTheme.foil) ? cardTheme.foil : "#e9c877"} />
          <Num k="card.corner" label="corner" min={0} max={0.12} def={0.045} />
          <Num k="card.thickness" label="thickness" min={0} max={3} def={1} />
          <Num k="card.bend" label="bend" min={0} max={3} def={L.card?.bend ?? 1} />
          <Num k="card.shadow" label="shadow" min={0} max={1} def={0.5} />
          <Pick k="card.shadowOff" label="shadow at all" options={["On", "Off"]} />
          <p className="note">Shadows are dark, so they only show on a light page: switch the page under Style.</p>
          <Num k="card.seed" label="seed" min={1} max={60} step={1} def={1} />
          <Pick k="card.interactive" label="interactive: lean towards a mouse" options={["On", "Off"]} />
          <Pick k="card.lazy" label="lazy: not painted until load()" options={["Off", "On"]} />
          <Num k="cardWidth" label="cardWidth" min={0.5} max={1} def={0.86} />
          <Num k="cardAspect" label="cardAspect" min={0.5} max={2.4} def={1.4} />
          <Num k="cardResolution" label="cardResolution" min={256} max={1024} step={128} def={512} />
        </Section>

        <details className="fine">
          <summary><span>Fine control<small>{fineChanged ? `${fineChanged} changed` : "layout, foil, tear, shape, motion, light"}</small></span></summary>
        <Section title="Layout" hint="design.layout" scene="sealed">
          <Pick k="layout" label="The built-in pieces" options={LAYOUTS} />
          <fieldset>
            <legend>Piece</legend>
            {SLOTS.map((s) => (
              <button key={s} type="button" aria-pressed={s === slot} onClick={() => setSlot(s)}>{s}</button>
            ))}
          </fieldset>
          <Pick key={slot + "o"} k={`layout.${slot}.off`} label={slot} options={["Shown", "Removed"]} />
          <Num key={slot + "x"} k={`layout.${slot}.x`} label="x" min={0} max={1} def={slotDefault.x} />
          <Num key={slot + "y"} k={`layout.${slot}.y`} label="y" min={0} max={1} def={slotDefault.y} />
          <Num key={slot + "s"} k={`layout.${slot}.size`} label="size" min={0.01} max={slot === "mark" || slot === "rule" ? 1 : 0.3} def={slotDefault.size} />
          <Pick key={slot + "a"} k={`layout.${slot}.align`} label="align" options={ALIGNS} />
          <p className="note">Positions are shares of the pack's width and height.</p>
        </Section>

        <Section title="Foil" hint="creases, seed" scene="sealed">
          <Num k="creases.amount" label="creases.amount" min={0} max={2} def={1} />
          <Num k="creases.size" label="creases.size" min={0.5} max={2} def={1} />
          <Num k="creases.pleats" label="creases.pleats" min={0} max={2} def={1} />
          <Num k="creases.ribs" label="creases.ribs" min={0} max={2} def={1} />
          <p className="note">Pleats and ribs are fine detail at the two sealed ends. They are easier to see with fit turned up under Shape and size.</p>
          <Num k="seed" label="seed" min={1} max={60} step={1} def={1} />
          <p className="note">Each seed is a different set of creases and a different tear line.</p>
        </Section>

        <Section title="Tear" hint="tear, control, open" scene="torn">
          <Pick k="control" label="control" options={["tear", "orbit"]} note="orbit: dragging turns the pack right round, a tap opens it." />
          <Pick k="tearDirection" label="tearDirection" options={["ltr", "rtl"]} />
          <Num k="tear.at" label="tear.at" min={0.09} max={0.3} def={0.12} />
          <Num k="tear.ragged" label="tear.ragged" min={0} max={2} def={1} />
          <Num k="tear.curl" label="tear.curl" min={0.5} max={2} def={1} />
          <Num k="tear.seconds" label="tear.seconds" min={0.4} max={3} def={0.95} />
          <Num k="openThreshold" label="openThreshold" min={0.2} max={0.9} def={0.6} />
          <Num k="open" label="open (drive it yourself)" min={0} max={1} def={0} />
          <Pick k="dropOnOpen" label="dropOnOpen" options={["Wrapper drops", "Wrapper stays"]} />
        </Section>

        <Section title="Shape and size" hint="shape, aspect, fit" scene="sealed">
          <Num k="shape.puff" label="shape.puff" min={0} max={0.3} def={0.095} />
          <Num k="shape.waist" label="shape.waist" min={0} max={0.15} def={0.045} />
          <Num k="shape.teeth" label="shape.teeth" min={4} max={60} step={1} def={26} />
          <Num k="shape.teethDepth" label="shape.teethDepth" min={0} max={2.5} def={1} />
          <p className="note">Teeth are the pack's outline, so on a dark page a dark pack hides them: try the light page under Style.</p>
          <Num k="aspect" label="aspect" min={1} max={2.4} def={1.62} />
          <Num k="fit" label="fit" min={0.2} max={1} def={previewFit} />
        </Section>

        <Section title="Motion" hint="motion, idle, hint…">
          <Num k="motion.tilt" label="motion.tilt" min={0} max={2} def={1} />
          <Num k="motion.sway" label="motion.sway" min={0} max={2} def={1} />
          <Num k="motion.float" label="motion.float" min={0} max={2} def={1} />
          <Num k="motion.spring" label="motion.spring" min={0.5} max={2} def={1} />
          <Pick k="reducedMotion" label="reducedMotion" options={["As the device asks", "Reduced", "Full"]} />
          <Pick k="idle" label="idle" options={["On", "Off"]} />
          <Pick k="hint" label="hint: the corner lifts now and then" options={["On", "Off"]} />
          <Pick k="interactive" label="interactive" options={["On", "Off"]} note="Off: the visitor cannot tear it. open() and the Open button still work." />
          <Pick k="paused" label="paused" options={["Off", "On"]} />
          <Pick k="hidden" label="hidden: cards only, no pack" options={["Off", "On"]} />
        </Section>

        <Section title="Light" hint="light">
          <Num k="light.angle" label="light.angle" min={-180} max={180} step={1} def={0} />
          <Num k="light.exposure" label="light.exposure" min={0.5} max={1.6} def={1} />
          <div onInputCapture={() => show("torn")}><Num k="light.lip" label="light.lip" min={0} max={2} def={1} /></div>
          <p className="note">One light for the pack and every card on the stage.</p>
        </Section>

        <Section title="Moves" hint="fan, pile, deal, to()" scene="cards">
          <p className="note">The buttons under the pack run fan(), pile(), deal() and flip(). These change how they feel.</p>
          <Num k="move.stagger" label="stagger (ms)" min={0} max={200} step={5} def={45} />
          <Num k="move.stiffness" label="stiffness (turning)" min={30} max={400} step={5} def={110} />
          <Num k="move.damping" label="damping (turning)" min={5} max={40} step={1} def={15} />
          <Pick k="move.bring" label="Tapping a card runs" options={["present", "reveal"]} />
        </Section>

        <Section title="Things that need your own code" hint={example === "None" ? "five examples" : example}>
          <fieldset>
            <legend>Example</legend>
            {Object.keys(EXAMPLES).map((e) => (
              <button key={e} type="button" aria-pressed={e === example} onClick={() => setExample(e)}>{e}</button>
            ))}
          </fieldset>
          {example === "None" ? (
            <p className="note">Grounds, whole-pack printing, card frames, card faces and moves are functions you write. Pick one to see it running above and its source here.</p>
          ) : (
            <>
              <p className="note">{EXAMPLES[example].what}</p>
              {example === "Own move" ? <button type="button" className="go" style={{ justifySelf: "start" }} onClick={() => withCards(() => layOut("own"))}>Run the move</button> : null}
              <pre>{EXAMPLES[example].source}</pre>
            </>
          )}
        </Section>
        </details>

        <Section title="Your settings as code" hint={changed ? `${changed} changed` : "defaults"}>
          <button
            type="button"
            style={{ justifySelf: "start" }}
            onClick={() => navigator.clipboard?.writeText(code).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)), () => {})}
          >
            {copied ? "Copied" : "Copy"}
          </button>
          <pre>{code}</pre>
          <p className="note">Only what you changed is listed. Functions are named, not printed; their source is in the examples above.</p>
        </Section>

        {PACKAGED ? null : (
          <p className="links">
            <a href="./card.html">Cards by themselves</a>
            <a href="./styles.html">All styles side by side</a>
            <a href="./tune.html">Sliders only</a>
            <a href="./index.html">Pack only</a>
          </p>
        )}
        <p className="note">foilpack {VERSION} · screen {window.innerWidth}×{window.innerHeight} at {window.devicePixelRatio}x</p>
      </div>
      </div>
      </Why.Provider>
      </Show.Provider>
    </Settings.Provider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
