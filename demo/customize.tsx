import { StrictMode, createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { DEFAULT_ASPECT, DEFAULT_COLORS, DEFAULT_FIT, DEFAULT_FOIL, DEFAULT_INK, DEFAULT_LAYOUT, Stage, StageCard, VERSION, arcade, chrome, classic, deal, defineTheme, fan, finishOf, flagship, flip, paper, pile, playful, present, reveal, revealAll, rise, stack, surfaceFor, ticket, themeFor, ticketLime, ticketViolet, RARITIES } from "@asamgx/foilpack";
import type { CardContent, CardPose, MoveOptions, PackDesign, PackLogo, StageCardHandle, StageCardOptions, StageHandle, StageOptions, Theme } from "@asamgx/foilpack";
import { dotGround } from "./examples/ground";
import groundSource from "./examples/ground.ts?raw";
import groundPlain from "./examples/ground.ts?plain";
import { posterPrinting } from "./examples/printing";
import printingSource from "./examples/printing.ts?raw";
import printingPlain from "./examples/printing.ts?plain";
import { postcard } from "./examples/frame";
import frameSource from "./examples/frame.ts?raw";
import framePlain from "./examples/frame.ts?plain";
import { ownFaces } from "./examples/faces";
import facesSource from "./examples/faces.ts?raw";
import facesPlain from "./examples/faces.ts?plain";
import { carousel } from "./examples/moves";
import movesSource from "./examples/moves.ts?raw";
import movesPlain from "./examples/moves.ts?plain";
import { CARDS, MARK, PICTURES, sceneMask } from "./sample";
import { drawFlat, picture, printed, resolved, samePrint } from "./probe";
import { fromAddress, fromFile, toAddress, toFile, type Backdrop, type Changes, type Shared } from "./address";
import { cropped, pictureFile, readable, shapeOf, sizeOf, windowOn, type Place } from "./crop";
import { readLogo } from "./logo";
import { begin, change, redo, undo, type Design } from "./history";
import { allSaved, forget, pictureAddresses, readPictures, save, type Saved } from "./saved";
import { writeCode, type Piece } from "./write";
import type { Card, Look } from "./looks";
import logo from "./logo.svg";
import { DESIGNS } from "../designs";
import { briefFor } from "./brief";
import "../designs/fonts/fonts.css";
import "./customize.css";

const READY: Look[] = DESIGNS.map((d) => ({ ...d, cards: d.theme }));
const SOURCES = import.meta.glob<string>("../designs/*/theme.ts", { query: "?raw", import: "default", eager: true });
const PLAIN = import.meta.glob<string>("../designs/*/theme.ts", { query: "?plain", import: "default", eager: true });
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

const SITE = "https://foilpack.andrewsam.xyz/";
const REPO = "https://github.com/asamgx/foilpack";
const PACKAGED = import.meta.env.MODE === "package";

const EXAMPLES: Record<string, { what: string; source: string }> = {
  None: { what: "", source: "" },
  "Own ground": { what: "design.pattern as a function: your own ground under the built-in words and mark.", source: groundSource },
  "Own printing": { what: "design.draw: your own printing for the whole pack, replacing the built-in artwork.", source: printingSource },
  "Own card theme": { what: "defineTheme with your own frame and back: a new card design, with a light-page variant.", source: frameSource },
  "Own card faces": { what: "front and back given directly, with no theme and no frame.", source: facesSource },
  "Own move": { what: "card.to() and card.room: your own lay-out. Open the pack, then press Run the move.", source: movesSource },
};

const NICE: Record<string, string> = { "Style's own": "As the style", holo: "Rainbow", film: "Thin film", ltr: "Left to right", rtl: "Right to left", auto: "Follow the page" };
const nice = (o: string) => NICE[o] ?? o[0].toUpperCase() + o.slice(1);

const Settings = createContext<{ set: Changes; put: (k: string, v: string | number | boolean | undefined, going?: boolean) => void }>({ set: {}, put: () => {} });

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
      <input id={k} type="range" min={min} max={max} step={st} value={v} disabled={off} aria-describedby={describedBy} onChange={(e) => put(k, Number(e.target.value), true)} />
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
      <input id={k} type="text" value={on ? String(set[k]) : def} disabled={off} aria-describedby={describedBy} onChange={(e) => put(k, e.target.value, true)} />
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
      <input id={k} type="color" value={on ? String(set[k]) : def} disabled={off} aria-describedby={describedBy} onChange={(e) => put(k, e.target.value, true)} />
      {on ? <button type="button" className="undo" aria-label={`Reset ${label}`} onClick={() => put(k, undefined)}>×</button> : <span />}
      {told}
    </div>
  );
}
function Pick({ k, label, options, note, def = options[0], chips }: { k: string; label: string; options: readonly string[]; note?: ReactNode; def?: string; chips?: boolean }) {
  const { set, put } = useContext(Settings);
  const { off, row, told, describedBy } = useWhy(k);
  const now = k in set ? String(set[k]) : def;
  return (
    <fieldset className={`${chips ? "chips" : "choice"}${off ? " off" : ""}`} disabled={off} aria-describedby={describedBy} {...row}>
      <legend>{label}</legend>
      {options.map((o) => (
        <button key={o} type="button" data-chip={chips ? o : undefined} aria-pressed={o === now} onClick={() => put(k, o === def ? undefined : o)}>{chips ? <i /> : null}{nice(o)}</button>
      ))}
      {told}
      {note && !off ? <p className="note">{note}</p> : null}
    </fieldset>
  );
}
const THUMB = 56;
function Thumb({ look, light }: { look: Look; light: boolean }) {
  const at = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    const canvas = at.current!;
    const design = { title: "Unwrapped", kicker: "Series 01", edition: "2026", smallPrint: "5 stories inside", note: "Tear here. One year in cards.", logo: MARK, ...look.words, ...look.design };
    drawFlat(canvas, design, look.theme, light, THUMB * Math.min(2, window.devicePixelRatio || 1), { art: picture(design.art, () => setLoaded((n) => n + 1)), artMask: null });
  }, [look, light, loaded]);
  return <canvas ref={at} aria-hidden="true" />;
}

type Scene = "sealed" | "torn" | "cards";
const Show = createContext<(scene: Scene) => void>(() => {});

const Selected = createContext("");
function Part({ name, title = name, scene, children }: { name: string; title?: string; scene?: Scene; children: ReactNode }) {
  const selected = useContext(Selected);
  const show = useContext(Show);
  if (selected !== name) return null;
  const bring = () => scene && show(scene);
  return (
    <div className="part" onInputCapture={bring} onClickCapture={bring}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

function More({ label, keys, children }: { label: string; keys: RegExp; children: ReactNode }) {
  const { set } = useContext(Settings);
  const changed = Object.keys(set).filter((k) => keys.test(k)).length;
  const [open] = useState(changed > 0);
  return (
    <details className="more" open={open}>
      <summary><span>{label}</span>{changed ? <small>{changed} changed</small> : null}</summary>
      <div className="part">{children}</div>
    </details>
  );
}

function drawFrame(ctx: CanvasRenderingContext2D, width: number, height: number, theme: Theme, light: boolean, content: CardContent, art: CanvasImageSource | null, hasArt: boolean) {
  const t = themeFor(theme, light);
  const colors = [0, 1, 2, 3].map((i) => t.colors[i] ?? t.colors[0]) as [string, string, string, string];
  t.frame(ctx, { width, height, layer: "color", colors, ink: t.ink, foil: t.foil, font: t.fontFamily ?? "Helvetica Neue, Arial, sans-serif", mono: t.monoFamily ?? "ui-monospace, Menlo, monospace", content, art, hasArt, rarity: Math.max(0, RARITIES.indexOf(content.rarity ?? "common")), surface: surfaceFor("color") });
}

function CardThumb({ theme, light, content, art, face }: { theme: Theme; light: boolean; content: CardContent; art: Card["art"]; face: StageCardOptions["front"] }) {
  const at = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(0);
  const words = JSON.stringify(content);
  useEffect(() => {
    const canvas = at.current!;
    const width = (canvas.width = 136);
    const height = (canvas.height = 190);
    const ctx = canvas.getContext("2d")!;
    const own = face?.color;
    if (typeof own === "function") return void (own as unknown as (c: CanvasRenderingContext2D, i: { width: number; height: number }) => void)(ctx, { width, height });
    drawFrame(ctx, width, height, theme, light, content, picture(art, () => setLoaded((n) => n + 1)), !!art);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, light, words, art, face, loaded]);
  return <canvas ref={at} aria-hidden="true" />;
}

const PRINT = 210;
const ON_PRINT = ["title", "kicker", "edition", "smallPrint", "lot"] as const;
const SAID = { title: "title", kicker: "top left line", edition: "top right line", smallPrint: "small print", lot: "lot number" };
function Print({ design, theme, light }: { design: PackDesign; theme: Theme | undefined; light: boolean }) {
  const at = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    const again = () => setLoaded((n) => n + 1);
    drawFlat(at.current!, design, theme, light, PRINT * Math.min(2, window.devicePixelRatio || 1), { art: picture(design.art, again), artMask: null });
  }, [design, theme, light, loaded]);
  const layout = resolved(design, theme, light).draw ? false : design.layout;
  const spots = layout === false ? [] : ON_PRINT.flatMap((k) => {
    const moved = layout?.[k];
    if (moved === false || (k === "lot" && design.lot === false)) return [];
    const at = { ...DEFAULT_LAYOUT[k], ...moved };
    const w = PRINT * (k === "title" ? 0.62 : 0.38);
    const h = Math.max(22, at.size * PRINT * 1.8);
    return [{ k, style: { width: w, height: h, left: at.x * PRINT - (at.align === "center" ? w / 2 : at.align === "right" ? w - 4 : 4), top: at.y * PRINT * DEFAULT_ASPECT - h * 0.68 } }];
  });
  return (
    <>
      <div className="print" style={{ width: PRINT }}>
        <canvas ref={at} aria-hidden="true" />
        {spots.map(({ k, style }) => (
          <button key={k} type="button" className="spot" style={style} aria-label={`Edit the ${SAID[k]}`} onClick={() => document.getElementById(`words.${k}`)?.focus()} />
        ))}
      </div>
      {spots.length ? <p className="note print-note">Click a word on the print to change it.</p> : null}
    </>
  );
}

function Placing({ k, art, shape, place, onMove }: { k: string; art: CanvasImageSource; shape: number; place: Place; onMove: (x: number, y: number) => void }) {
  const at = useRef<HTMLCanvasElement>(null);
  const size = sizeOf(art);
  const seen = windowOn(size, shape, place);
  const from = useRef<{ id: number; x: number; y: number; px: number; py: number }>(undefined);
  const width = Math.round(Math.min(200, 200 * shape));
  useEffect(() => {
    const c = at.current!, sharp = Math.min(2, window.devicePixelRatio || 1);
    c.width = width * sharp;
    c.height = (width / shape) * sharp;
    const s = c.width / seen.w;
    c.getContext("2d")!.drawImage(art, -seen.x * s, -seen.y * s, size.width * s, size.height * s);
  });
  const within = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
  const room = { x: seen.roomX > 0.5, y: seen.roomY > 0.5 };
  return (
    <div className="placing">
      <canvas
        ref={at}
        aria-hidden="true"
        style={{ width, height: width / shape }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          from.current = { id: e.pointerId, x: place.x, y: place.y, px: e.clientX, py: e.clientY };
        }}
        onPointerMove={(e) => {
          const f = from.current;
          if (f?.id !== e.pointerId) return;
          const s = seen.w / width;
          onMove(room.x ? within(f.x - ((e.clientX - f.px) * s) / seen.roomX) : place.x, room.y ? within(f.y - ((e.clientY - f.py) * s) / seen.roomY) : place.y);
        }}
        onPointerUp={() => (from.current = undefined)}
        onPointerCancel={() => (from.current = undefined)}
      />
      <p className="note">{room.x || room.y ? "Drag the picture to choose what shows." : "All of the picture shows. Zoom in to move it."}</p>
      <Num k={`${k}.zoom`} label="Zoom" min={1} max={4} step={0.05} def={1} />
      {room.x ? <Num k={`${k}.x`} label="Across" min={0} max={1} def={0.5} /> : null}
      {room.y ? <Num k={`${k}.y`} label="Down" min={0} max={1} def={0.5} /> : null}
    </div>
  );
}

function SavedDesigns({ current, looks, light, onOpen }: { current: Design; looks: Look[]; light: boolean; onOpen: (design: Saved) => void }) {
  const [list, setList] = useState<Saved[]>([]);
  const [name, setName] = useState("");
  const [told, setTold] = useState("");
  const [leaving, setLeaving] = useState("");
  const failed = () => setTold("This browser does not let the page keep designs. Save a design file under Get the code instead.");
  const refresh = () => allSaved().then(setList);
  useEffect(() => void refresh().catch(failed), []);
  const wanted = name.trim();
  const taken = list.some((d) => d.name === wanted);
  const keep = async () => {
    if (!wanted) return setTold("Give the design a name first.");
    const own = Object.keys(current.set).filter((k) => OWN.has(current.set[k]));
    try {
      await save({ name: wanted, at: Date.now(), look: current.look, file: toFile(current), pictures: await readPictures(current.upload, own) });
      await refresh();
      setTold(`"${wanted}" saved.`);
    } catch {
      failed();
    }
  };
  return (
    <>
      <form className="row" onSubmit={(e) => (e.preventDefault(), void keep())}>
        <label htmlFor="save-as">Name of this design</label>
        <input id="save-as" type="text" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="go">{taken ? "Replace" : "Save"}</button>
      </form>
      <p className="note" role="status">{told}</p>
      <ul className="saved">
        {list.map((d) => {
          const look = looks.find((l) => l.label === d.look);
          return (
            <li key={d.name}>
              <button type="button" aria-label={`Open ${d.name}`} onClick={() => (onOpen(d), setName(d.name), setTold(look ? `"${d.name}" opened.` : `This design uses the style "${d.look}", which this playground does not have.`))}>
                {look ? <Thumb look={look} light={light} /> : null}
                <span>{d.name}<small>{new Date(d.at).toLocaleDateString()}</small></span>
              </button>
              <button
                type="button"
                className="undo"
                aria-label={leaving === d.name ? `Really delete ${d.name}` : `Delete ${d.name}`}
                onBlur={() => setLeaving("")}
                onClick={() => (leaving === d.name ? void forget(d.name).then(refresh).then(() => setTold(`"${d.name}" deleted.`), failed) : setLeaving(d.name))}
              >
                {leaving === d.name ? "Really delete" : "Delete"}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="note">Kept in this browser, for this address only, with pictures you chose. To move a design to another device, save it as a file under Get the code; pictures you chose are not in the file.</p>
    </>
  );
}

const Arrow = ({ flip }: { flip?: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={flip ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M6.5 3.5 3 7l3.5 3.5M3 7h7.5a4 4 0 0 1 0 8H7" />
  </svg>
);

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

const NEAR_WIDTH = 440;
function nearScale(c: StageCardHandle, tall: number, stageWidth: number) {
  const { width, height, card } = c.room;
  return Math.min((height * 0.68) / (card * tall), (width * 0.86) / card, (NEAR_WIDTH * width) / (stageWidth * card));
}

function grid(count: number, room: { width: number; height: number; card: number }, tall: number): Partial<CardPose>[] {
  const cols = count > 6 ? 4 : count > 4 ? 3 : count;
  const rows = Math.ceil(count / cols);
  const scale = Math.min((room.width * 0.94) / (cols * room.card * 1.06), (room.height * 0.9) / (rows * room.card * tall * 1.06), 0.7);
  const dx = room.card * scale * 1.06, dy = room.card * tall * scale * 1.06;
  return Array.from({ length: count }, (_, i) => ({ x: ((i % cols) - (cols - 1) / 2) * dx, y: ((rows - 1) / 2 - Math.floor(i / cols)) * dy, z: 0, rotZ: 0, scale }));
}

function clearOfBars(height: number) {
  const view = document.querySelector(".view")!.getBoundingClientRect();
  const under = document.querySelector(".play")!.getBoundingClientRect(), over = document.querySelector(".actions.over")!.getBoundingClientRect();
  const bars = document.querySelector(".moves") ? 0 : 52;
  const at = (y: number) => (0.5 - (y - view.top) / view.height) * height;
  return { low: at(under.top - bars - 8), high: at(over.height ? over.bottom + 8 : view.top) };
}

const SLOTS = Object.keys(DEFAULT_LAYOUT) as (keyof typeof DEFAULT_LAYOUT)[];
const TITLES = ["First Light", "Night Shift", "Summit", "Low Tide", "Encore", "Long Road", "Home", "Detour", "Overtime", "Reset", "Second Wind", "Afterglow"];
const SWATCHES = ["Ground", "Second ground", "Accent", "Second accent"];
const WORDS = ["title", "kicker", "edition", "smallPrint", "note", "lot"];
const LOGOS = ["Sample mark", "None"];
const OWN = new Set<unknown>(["Your picture", "Your logo"]);
const CENTRED: Place = { x: 0.5, y: 0.5, zoom: 1 };
const SHAPED = new WeakMap<object, Map<string, number | undefined>>();
function remembered(of: object, key: string, find: () => number | undefined) {
  const known = SHAPED.get(of) ?? new Map<string, number | undefined>();
  SHAPED.set(of, known);
  if (!known.has(key)) known.set(key, find());
  return known.get(key);
}
const LOGO_MODES = ["stroke", "fill"];
const STAMPS = ["Style's own", "mark", "title", "both", "none"];
const PATTERNS = ["Style's own", "plain", "band", "split", "stripe"];
const ARTS = ["None", "Sample picture"];
const MASKS = ["None", "Sample foil"];
const LAYOUTS = ["As set below", "None of it"];
const ALIGNS = ["Style's own", "left", "center", "right"];

const literal = (name: string, value: string, written = `\`${value}\``): Piece => ({ name, value, ts: `const ${name} = ${written};` });
const FACES: Piece = { value: ownFaces, name: "ownFaces", ts: facesSource, js: facesPlain };
const CAROUSEL: Piece = { value: carousel, name: "carousel", ts: movesSource, js: movesPlain };
const PIECES: Piece[] = [
  ...Object.entries({ flagship, classic, chrome, arcade, paper, playful, ticket, ticketLime, ticketViolet }).map(([name, value]) => ({ name, value })),
  { value: MARK, name: "mark", ts: `const mark = { path: ${JSON.stringify(MARK.path)} };` },
  ...["evening", "night", "dusk"].map((name, i) => literal(name, PICTURES[i])),
  literal("pictureFoil", sceneMask),
  { value: dotGround, name: "dotGround", ts: groundSource, js: groundPlain },
  { value: posterPrinting, name: "posterPrinting", ts: printingSource, js: printingPlain },
  { value: postcard, name: "postcard", ts: frameSource, js: framePlain },
  ...DESIGNS.map(({ theme }) => ({ value: theme, name: theme.name, ts: SOURCES[`../designs/${theme.name}/theme.ts`], js: PLAIN[`../designs/${theme.name}/theme.ts`] })),
  ...READY.flatMap((l) => Object.entries(l.files ?? {}).map(([file, value]) => literal(file.replace(/\.\w+$/, "").replace(/-(.)/g, (_, c: string) => c.toUpperCase()) + "Picture", value, JSON.stringify(`/${file}`)))),
];
const FORMS = { react: "React", plain: "Plain JavaScript", file: "Design file" } as const;

type Value = string | number | boolean | undefined;
function probes(s: Changes, slot: (typeof SLOTS)[number], ownLogo: boolean): [string, Value[]][] {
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
    choice("logo", ownLogo ? [...LOGOS, "Your logo"] : LOGOS),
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
const PRINTED = /^(words\.|logo|stamp$|fontFamily$|monoFamily$|colors\.|ink$|foil$|glow|pattern$|finish|art(\.|$)|artMask$|layout|aspect$|seed$|control$)/;
const PARTS: { name: string; scene?: Scene; keys: RegExp }[] = [
  { name: "Style", keys: /^scheme$/ },
  { name: "Words", scene: "sealed", keys: /^(words\.|fontFamily$|monoFamily$|label$|layout)/ },
  { name: "Colours", scene: "sealed", keys: /^(colors\.|ink$|foil$|glow|pattern$)/ },
  { name: "Logo and picture", scene: "sealed", keys: /^(logo|stamp$|art(\.|$)|artMask$|layout\.mark\.)/ },
  { name: "Foil", scene: "sealed", keys: /^(finish|creases\.|seed$)/ },
  { name: "Tear", scene: "torn", keys: /^(tear|control$|openThreshold$|open$|dropOnOpen$)/ },
  { name: "Shape", scene: "sealed", keys: /^(shape\.|aspect$|fit$)/ },
  { name: "Motion", keys: /^(opening$|motion\.|reducedMotion$|idle$|hint$|interactive$|paused$|hidden$)/ },
  { name: "Light", keys: /^light\./ },
  { name: "Backdrop", keys: /^$/ },
];
const BACKDROPS: Record<Backdrop, { name: string; near: string; far: string }> = {
  slate: { name: "Slate blue", near: "#6f86a6", far: "#34475f" },
  rose: { name: "Clay rose", near: "#c58d88", far: "#8a4f50" },
  moss: { name: "Moss", near: "#7e9a83", far: "#3f5a49" },
  white: { name: "White", near: "#ffffff", far: "#d3d8df" },
  black: { name: "Black", near: "#33363d", far: "#0c0d10" },
};
const SAMPLES = ["Evening", "Night", "Dusk"];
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
  const [steps, setSteps] = useState(() => begin({ ...first, example: first.example in EXAMPLES ? first.example : "None", upload: {} }));
  const { set, look, page, example, upload } = steps.now;
  const edit = (to: (now: Design) => Partial<Design>, going?: string) => {
    const at = performance.now();
    setSteps((h) => change(h, { ...h.now, ...to(h.now) }, at, going));
  };
  const put = (k: string, v: Value, going?: boolean) => edit((d) => ({ set: changedBy(d.set, k, v) }), going ? k : undefined);
  const bring = (s: Shared) => edit(() => ({ ...s, example: s.example in EXAMPLES ? s.example : "None" }));
  const has = (k: string) => k in set;
  const str = (k: string) => (k in set ? String(set[k]) : undefined);
  const num = (k: string) => (k in set ? (set[k] as number) : undefined);

  const [slot, setSlot] = useState<(typeof SLOTS)[number]>("title");
  const [said, setSaid] = useState(HOW);
  const [shown, setShown] = useState(-1);
  const [extra, setExtra] = useState<Look[]>([]);
  const [fonts, setFonts] = useState(false);
  const [selected, setSelected] = useState("Style");
  const [phase, setPhase] = useState<"sealed" | "torn" | "cards">("sealed");
  const [linked, setLinked] = useState(false);
  const [form, setForm] = useState<keyof typeof FORMS>("react");
  const [fileSaid, setFileSaid] = useState("");
  const [copied, setCopied] = useState(false);
  const [briefed, setBriefed] = useState(false);
  const [held, setHeld] = useState<number | undefined>();
  const [loadedPictures, setLoadedPictures] = useState(0);
  const opened = useRef(false);
  const risen = useRef(false);
  const showing = useRef<AbortController | undefined>(undefined);
  const [playing, setPlaying] = useState(false);
  const opening = useRef(0);
  const lastLayOut = useRef<"fan" | "wide" | "pile" | "grid">("fan");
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
    const read = () => bring(fromAddress(location.hash));
    const keys = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key !== "z" && !(key === "y" && e.ctrlKey)) return;
      e.preventDefault();
      setSteps(key === "y" || e.shiftKey ? redo : undo);
    };
    addEventListener("hashchange", read);
    addEventListener("keydown", keys);
    return () => {
      removeEventListener("hashchange", read);
      removeEventListener("keydown", keys);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const copyBrief = () => {
    if (form === "file") return;
    keepAddress();
    const ready = DESIGNS.find((d) => d.label === look);
    const text = briefFor({ name: ready?.label ?? L.label, code, kind: form, version: VERSION, hash: location.hash, folder: ready?.theme.name, files: Object.keys(ready?.files ?? {}), font: ready?.font });
    navigator.clipboard?.writeText(text).then(() => (setBriefed(true), setTimeout(() => setBriefed(false), 1500)), () => {});
  };
  const copyLink = () => {
    keepAddress();
    const left = Object.values(set).some((v) => OWN.has(v)) ? " A picture or logo chosen from this device is not part of it." : "";
    navigator.clipboard?.writeText(location.href).then(() => (setSaid(`Link to this design copied.${left}`), setLinked(true), setTimeout(() => setLinked(false), 1500)), () => setSaid("The link is in the address bar; it could not be copied from here."));
  };

  const LOOKS = useMemo(() => [...READY, ...BUILT_IN, ...extra], [extra]);
  const L = LOOKS.find((l) => l.label === look) ?? BUILT_IN[1];
  const fixedDeck = !!L.deck && !L.words;
  const n = L.deck ? L.deck.length : (num("count") ?? 5);
  const cards = () => stage.current?.cards ?? [];

  const backdrop = BACKDROPS[page];
  const pageLight = useMemo(() => {
    if (!L.page) return page === "white";
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(L.page!.slice(i, i + 2), 16));
    return r * 0.3 + g * 0.6 + b * 0.1 > 140;
  }, [page, L]);

  const baseColours = L.theme?.colors ?? DEFAULT_COLORS;
  const given = { title: "Unwrapped", kicker: "Series 01", edition: "2026", smallPrint: `${n} stories inside`, note: "Tear here. One year in cards.", ...L.words };
  const cardTheme = example === "Own card theme" ? postcard : L.cards;
  const lit = str("scheme") === "light" || (str("scheme") !== "dark" && pageLight);
  const packShape = () => {
    const tall = num("aspect") ?? L.stage?.aspect ?? DEFAULT_ASPECT;
    const found = remembered(L, `pack ${lit}`, () => shapeOf((art) => drawFlat(document.createElement("canvas"), { ...L.design, art: art as HTMLCanvasElement }, L.theme, lit, 100, { art, artMask: null })));
    return found && (found * DEFAULT_ASPECT) / tall;
  };
  const cardShape = (content: CardContent) => {
    const tall = num("cardAspect") ?? L.stage?.cardAspect ?? 1.4;
    return remembered(cardTheme, `${lit} ${tall} ${content.rarity}`, () =>
      shapeOf((art) => {
        const c = Object.assign(document.createElement("canvas"), { width: 200, height: Math.round(200 * tall) });
        drawFrame(c.getContext("2d")!, c.width, c.height, cardTheme, lit, content, art, true);
      }),
    );
  };
  const yourLogo = useMemo<PackLogo | undefined>(() => (upload.logo ? JSON.parse(decodeURIComponent(upload.logo.slice(upload.logo.indexOf(",") + 1))) : undefined), [upload.logo]);
  const pictureLoaded = () => setLoadedPictures((c) => c + 1);
  const placeOf = (set: Changes, k: string): Place => ({ ...CENTRED, ...group<Partial<Place>>(set, k) });
  const designFrom = (set: Changes): PackDesign => {
    const has = (k: string) => k in set;
    const str = (k: string) => (k in set ? String(set[k]) : undefined);
    const num = (k: string) => (k in set ? (set[k] as number) : undefined);
    const words: PackDesign = {
      title: str("words.title") ?? given.title,
      kicker: str("words.kicker") ?? given.kicker,
      edition: str("words.edition") ?? given.edition,
      smallPrint: str("words.smallPrint") ?? given.smallPrint,
      note: str("words.note") ?? given.note,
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
    if (str("logo") === "Your logo" && yourLogo) d.logo = { ...yourLogo, mode: (str("logo.mode") as "stroke" | "fill") ?? yourLogo.mode, strokeWidth: num("logo.strokeWidth") ?? yourLogo.strokeWidth };
    if (str("art") === "Your picture" && upload.art) {
      d.art = cropped(upload.art, packShape(), placeOf(set, "art"), pictureLoaded) ?? upload.art;
      d.artMask = undefined;
    }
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
  const design = useMemo(() => designFrom(set), [set, L, n, upload.art, yourLogo, example, fonts, loadedPictures]);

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
    open: num("open") ?? held,
    openThreshold: num("openThreshold"),
    aspect: num("aspect"),
    fit: num("fit") ?? DEFAULT_FIT,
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
    if (L.deck && fixedDeck) return L.deck;
    const rarity = str("card.rarity");
    const picture = str("card.art");
    return Array.from({ length: n }, (_, i) => {
      const brought = L.deck?.[i];
      const base = brought?.content ?? CARDS[i % CARDS.length];
      const content: CardContent = {
        ...base,
        title: str(`cards.${i}.title`) ?? brought?.content?.title ?? TITLES[i],
        kicker: str(`cards.${i}.kicker`) ?? base.kicker,
        text: str(`cards.${i}.text`) ?? base.text,
        number: str(`cards.${i}.number`) ?? brought?.content?.number ?? `${String(i + 1).padStart(2, "0")} / ${n}`,
        ...(base.facts ? { facts: base.facts.map((f, j) => ({ ...f, value: str(`cards.${i}.facts.${j}`) ?? f.value })) } : {}),
        rarity: str(`cards.${i}.rarity`) ?? rarity ?? brought?.content?.rarity ?? RARITIES[i % 5],
        logo: brought ? base.logo : (str("logo") === "Your logo" && yourLogo) || MARK,
      };
      const own = str(`cards.${i}.art`);
      const placed = (k: string) => cropped(upload[k], cardShape(content), placeOf(set, k), pictureLoaded) ?? upload[k];
      const shared = picture === "No pictures" ? undefined : picture === "Your picture" && upload["card.art"] ? placed("card.art") : (brought ? brought.art : PICTURES[i % PICTURES.length]);
      const art = own === "None" ? undefined : own === "Your picture" && upload[`cards.${i}.art`] ? placed(`cards.${i}.art`) : own && SAMPLES.includes(own) ? PICTURES[SAMPLES.indexOf(own)] : shared;
      if (brought && art === brought.art) return { content, art, artMask: str("card.artMask") === "Off" ? undefined : brought.artMask };
      return { content, art, artMask: typeof art === "string" && PICTURES.includes(art) && str("card.artMask") !== "Off" && i % 3 === 0 ? sceneMask : undefined };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, L, set, upload, yourLogo, cardTheme, lit, loadedPictures]);

  const tall = num("cardAspect") ?? L.stage?.cardAspect ?? 1.4;

  const [ignored, setIgnored] = useState<ReadonlySet<string>>(new Set());
  const printedFrom = JSON.stringify(Object.entries(set).filter(([k]) => PRINTED.test(k)));
  useEffect(() => {
    const on = { theme: L.theme, aspect: num("aspect") ?? L.stage?.aspect ?? 1.62, seed: num("seed") ?? 1, back: str("control") === "orbit" };
    const loaded = () => setLoadedPictures((c) => c + 1);
    const shot = (s: Changes, light = lit) => {
      const d = designFrom(s);
      return printed(d, { ...on, light, pictures: { art: picture(d.art, loaded), artMask: picture(d.artMask, loaded) } });
    };
    const jobs = probes(set, slot, !!yourLogo);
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
  }, [printedFrom, L, n, upload.art, yourLogo, example, fonts, slot, lit, cardTheme, loadedPictures]);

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
    if (example === "Own card faces" && (/^cards\.\d+\./.test(k) || ["card.art", "card.artMask"].includes(k))) return WHY.faces;
    return undefined;
  };
  const move: MoveOptions = { stiffness: num("move.stiffness"), damping: num("move.damping") };
  const layOut = async (how: "fan" | "wide" | "pile" | "grid" | "own", stagger = num("move.stagger")) => {
    setShown(-1);
    if (how !== "own") lastLayOut.current = how;
    const room = cards()[0]?.room ?? { width: 2.6, height: 3.5, card: 0.86 };
    const free = clearOfBars(room.height);
    const hand = (y: number, spread: number, radius: number, scale: number) => {
      const end = ((n - 1) / 2) * spread, tip = (Math.cos(end) * tall + Math.sin(end)) * room.card * scale;
      return y + Math.max(0, free.low - (y - (1 - Math.cos(end)) * radius - tip / 2));
    };
    if (how === "fan") {
      const spread = Math.min(0.16, 0.8 / Math.max(1, n - 1)), end = ((n - 1) / 2) * spread;
      const k = Math.min(1, (room.width * 0.94) / (6.4 * Math.sin(end) + room.card * 0.6 * (Math.cos(end) + tall * Math.sin(end))));
      await fan(cards(), { stagger, y: hand(-0.15, spread, 3.2 * k, 0.6 * k) });
    }
    if (how === "wide") {
      const spread = 1.5 / Math.max(1, n - 1), radius = room.width * 0.42, scale = Math.min(0.5, room.width * 0.17);
      await fan(cards(), { spread, radius, scale, y: hand(0.1, spread, radius, scale), stagger });
    }
    if (how === "pile") await pile(cards(), { scale: 0.5, stagger });
    if (how === "grid") {
      const whole = grid(n, room, tall);
      const covered = whole.some((at) => at.y! - (room.card * tall * at.scale!) / 2 < free.low);
      const places = covered ? grid(n, { ...room, height: free.high - free.low }, tall).map((at) => ({ ...at, y: at.y! + (free.high + free.low) / 2 })) : whole;
      await deal(cards(), places, { stagger });
    }
    if (how === "own") await carousel(cards());
  };
  const bringForward = (i: number) => {
    const c = cards()[i];
    if (!c) return;
    void layOut(lastLayOut.current, 0);
    setShown(i);
    const { title, rarity } = deck[i].content ?? {};
    setSaid(`${title || `Card ${i + 1}`}${rarity ? `, ${rarity}` : ""}. Tap it to turn it over.`);
    const scale = nearScale(c, stageProps.cardAspect ?? 1.4, document.querySelector(".view")!.clientWidth);
    return str("move.bring") === "reveal" ? reveal(c, { scale, y: 0.06 }) : present(c, { scale, y: 0.06 });
  };
  const turnOver = (c: StageCardHandle) => {
    const spring = L.turn ?? (move.stiffness || move.damping ? move : undefined);
    return spring ? c.to({ rotY: (Math.round(c.pose.rotY / Math.PI) + 1) * Math.PI }, spring) : flip(c);
  };
  const openings = ["Fan", "One at a time", ...(L.opening ? [L.opening.label] : [])];
  const wanted = str("opening");
  const howItOpens = wanted && openings.includes(wanted) ? wanted : openings[2] ?? "Fan";
  const showOff = async (still: () => boolean) => {
    const skip = (showing.current = new AbortController());
    const view = document.querySelector(".view")!;
    const stop = (e: Event) => (e.stopPropagation(), skip.abort());
    view.addEventListener("click", stop, true);
    setSaid("Tap to skip ahead.");
    setPlaying(true);
    const options = { signal: skip.signal, end: () => (onceOpen.current || !still() ? true : layOut("fan")) };
    await (howItOpens === "One at a time" ? revealAll(cards(), options) : L.opening!.run(cards(), { contents: deck.map((d) => d.content), ...options }));
    view.removeEventListener("click", stop, true);
    if (showing.current !== skip) return;
    showing.current = undefined;
    setPlaying(false);
  };
  const playOpening = () => {
    sealAgain();
    setTimeout(() => stage.current?.open(), 350);
  };
  const withCards = (run: () => unknown) => {
    if (risen.current) return void run();
    onceOpen.current = run;
    showing.current?.abort();
    setHeld(undefined);
    if (!opened.current) stage.current?.open();
  };
  const show = (scene: Scene) => void setTimeout(() => bringTo(scene));
  const bringTo = (scene: Scene) => {
    if (scene === "torn") {
      if (opened.current) sealAgain();
      setHeld((v) => v ?? 0.55);
      setPhase("torn");
      setSaid("Held half torn, so you can see the tear.");
    }
    if (scene === "cards" && !opened.current) withCards(() => layOut(lastLayOut.current));
    if (scene === "sealed" && (opened.current || held !== undefined)) sealAgain();
  };
  const pick = (part: string, scene?: Scene) => {
    setSelected(part);
    if (scene) bringTo(scene);
  };
  const pickCard = (i: number) => {
    setSelected(`Card ${i}`);
    if (shown !== i) withCards(() => bringForward(i));
  };
  const tearTo = (v: number) => {
    if (v >= 0.95) return withCards(() => layOut(lastLayOut.current));
    if (opened.current) sealAgain();
    setHeld(v || undefined);
    setPhase(v ? "torn" : "sealed");
    setSaid(v ? "Held where you left it." : HOW);
  };
  const sealAgain = (message = HOW) => {
    onceOpen.current = null;
    showing.current?.abort();
    risen.current = false;
    opening.current++;
    setShown(-1);
    setPhase("sealed");
    setHeld(undefined);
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

  const [unread, setUnread] = useState("");
  const pickFile = (k: string) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    if (!(await readable(file))) return setUnread(k);
    setUnread("");
    const address = URL.createObjectURL(file);
    edit((d) => ({ set: { ...d.set, [k]: "Your picture" }, upload: { ...d.upload, [k]: address } }));
  };

  const [logoSaid, setLogoSaid] = useState("");
  const pickLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    const read = readLogo(await file.text());
    if ("problem" in read) return setLogoSaid(read.problem);
    setLogoSaid(read.note ?? "");
    const kept = `data:application/json,${encodeURIComponent(JSON.stringify(read.logo))}`;
    const pressed: Changes = resolved(design, L.theme, lit).stamp === "title" && !has("stamp") ? { stamp: "both" } : {};
    edit((d) => ({ set: { ...changedBy(changedBy(d.set, "logo.mode", undefined), "logo.strokeWidth", undefined), ...pressed, logo: "Your logo" }, upload: { ...d.upload, logo: kept } }));
  };

  const [code, ownFiles] = useMemo((): [string, [string, HTMLCanvasElement][]] => {
    const files: [string, HTMLCanvasElement][] = [];
    if (form === "file") return [toFile({ look, page, example, set }), files];
    const own = example === "Own card faces" ? new Set(Object.keys(ownFaces)) : new Set<string>();
    const written = writeCode(
      {
        stage: { ...stageProps, open: num("open"), fit: has("fit") ? num("fit") : L.stage?.fit, design },
        card: { theme: cardTheme, ...Object.fromEntries(Object.entries(cardProps).filter(([k]) => !own.has(k))), interactive: str("card.interactive") === "Off" ? false : undefined },
        cards: deck,
        pieces: yourLogo ? [...PIECES, literal("logoPath", yourLogo.path, JSON.stringify(yourLogo.path))] : PIECES,
        named: (canvas, file) => files.push([file, canvas]),
        faces: own.size ? FACES : undefined,
        layOut: example === "Own move" ? CAROUSEL : undefined,
        opening: example === "Own move" || howItOpens === "Fan" ? undefined : howItOpens === "One at a time" ? "revealAll" : L.opening!.name,
        stagger: num("move.stagger"),
        spring: move,
        comesForward: str("move.bring") === "reveal" ? "reveal" : "present",
      },
      form,
    );
    return [written, files];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, set, design, deck, L, example, look, page]);
  const openDesign = (text: string) => {
    const read = fromFile(text);
    if (!read) return setFileSaid("That is not a foilpack design file. Nothing was changed.");
    if (!LOOKS.some((l) => l.label === read.look)) return setFileSaid(`This design uses the style "${read.look}", which this playground does not have. Nothing was changed.`);
    bring(read);
    setFileSaid("Design opened.");
  };
  const openSaved = (d: Saved) => {
    const read = fromFile(d.file);
    if (!read || !LOOKS.some((l) => l.label === read.look)) return;
    const upload = pictureAddresses(d.pictures);
    const pictures = Object.fromEntries(Object.keys(upload).map((k) => [k, k === "logo" ? "Your logo" : "Your picture"]));
    edit(() => ({ ...read, example: read.example in EXAMPLES ? read.example : "None", set: { ...read.set, ...pictures }, upload }));
  };
  const saveFile = () => {
    const url = URL.createObjectURL(new Blob([code], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "foilpack-design.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const changed = Object.keys(set).length;
  const ownLogo = str("logo") === "Your logo" ? yourLogo : undefined;
  const slotDefault = DEFAULT_LAYOUT[slot];
  const markAt = { ...DEFAULT_LAYOUT.mark, ...(typeof L.design?.layout === "object" ? L.design.layout.mark || {} : {}) };
  const cardAt = /^Card (\d+)$/.exec(selected);
  const card = cardAt ? Math.min(Number(cardAt[1]), n - 1) : -1;
  const start: CardContent = L.deck?.[card]?.content ?? { ...CARDS[Math.max(0, card) % CARDS.length], title: TITLES[card], rarity: undefined };
  const nowAt = (part: string, keys: RegExp) => {
    const k = Object.keys(set).filter((key) => keys.test(key)).length;
    return part === "Style" ? look : k ? `${k} changed` : "";
  };
  const savePicture = async (name: string, canvas: HTMLCanvasElement) => {
    const url = URL.createObjectURL(await pictureFile(canvas));
    Object.assign(document.createElement("a"), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const file = (k: string) => {
    const art = str(k) === "Your picture" && upload[k] ? picture(upload[k], pictureLoaded) : null;
    const shape = k === "art" ? packShape() : cardShape(deck[Math.max(0, card)]?.content ?? {});
    return (
      <>
        <div className="choose"><label className={why(k) ? "file off" : "file"}>
          Choose a picture from this device
          <input type="file" accept="image/*" disabled={!!why(k)} onChange={(e) => void pickFile(k)(e)} />
        </label>
        <p className="note unread" role="status">{unread === k ? "This browser cannot read that picture. Try it as a JPG, PNG or WebP." : ""}</p>
        </div>
        {art && shape && !why(k) ? <Placing key={upload[k]} k={k} art={art} shape={shape} place={placeOf(set, k)} onMove={(x, y) => edit((d) => ({ set: { ...d.set, [`${k}.x`]: x, [`${k}.y`]: y } }), `${k}.move`)} /> : null}
      </>
    );
  };
  const actions = (
    <>
      <button type="button" onClick={copyLink}>{linked ? "Copied" : "Copy link"}</button>
      <button type="button" className="go" aria-pressed={selected === "Code"} onClick={() => pick("Code")}>Get the code</button>
    </>
  );

  return (
    <Settings.Provider value={{ set, put }}>
      <Show.Provider value={show}>
      <Why.Provider value={why}>
      <Selected.Provider value={card >= 0 ? "Card" : selected}>
      <style>{ONCE}</style>
      <div className="app" style={L.page ? { backgroundColor: L.page } : { backgroundColor: page === "white" ? "#eef0f3" : backdrop.far, backgroundImage: `radial-gradient(70% 80% at 48% 42%, ${backdrop.near}, ${backdrop.far})` }}>
        <nav className="list" aria-label="Parts of the design">
          <header>
            <h1><a href={SITE}><img src={logo} alt="foilpack" /></a></h1>
            <a href={`${SITE}guide/getting-started`} target="_blank" rel="noopener">Docs</a>
            <a href={REPO} target="_blank" rel="noopener">GitHub</a>
          </header>
          <div>
            {PARTS.map(({ name, scene, keys }) => (
              <button key={name} type="button" aria-pressed={selected === name} onClick={() => pick(name, scene)}>
                {name}
                <small>{name === "Backdrop" ? <i style={{ background: L.page ?? backdrop.near }} /> : nowAt(name, keys)}</small>
              </button>
            ))}
          </div>
          <h2>Cards inside</h2>
          <div className="deck">
            <button type="button" aria-pressed={selected === "All cards"} onClick={() => pick("All cards", "cards")}>All cards<small>{nowAt("All cards", /^(count$|card[A-Z.]|cardFinish|move\.)/)}</small></button>
            {deck.map((d, i) => (
              <button key={i} type="button" aria-pressed={card === i} onClick={() => pickCard(i)}>
                <CardThumb theme={cardTheme} light={lit} content={d.content ?? {}} art={d.art} face={cardProps.front} />
                <span>{d.content?.title || `Card ${i + 1}`}<small>{d.content?.rarity}</small></span>
              </button>
            ))}
          </div>
          <h2>More</h2>
          <div>
            <button type="button" aria-pressed={selected === "Saved designs"} onClick={() => pick("Saved designs")}>Saved designs</button>
            <button type="button" aria-pressed={selected === "Code examples"} onClick={() => pick("Code examples")}>Code examples<small>{example === "None" ? "" : example}</small></button>
          </div>
          <p className="about"><Meter /><br />foilpack {VERSION}</p>
        </nav>

        <div className={pageLight ? "mid on-light" : "mid"}>
          <Stage
            ref={stage}
            className="view"
            {...stageProps}
            design={design}
            onTearStart={() => setSaid("Keep pulling across to tear it open.")}
            onTearEnd={(will) => setSaid(will ? "Far enough: it opens by itself." : "Let go too early, so it closed again. Pull further across.")}
            onOpen={async () => {
              const mine = ++opening.current;
              for (const c of cards()) c.overlay.style.backfaceVisibility = "visible";
              opened.current = true;
              setHeld(undefined);
              setPhase("cards");
              const alone = howItOpens !== "Fan" && !onceOpen.current;
              if (alone) await showOff(() => mine === opening.current);
              else await rise(cards(), L.rise);
              if (mine !== opening.current) return;
              setSaid("Open. Tap a card to bring it forward, tap again to turn it.");
              risen.current = true;
              const next = onceOpen.current;
              onceOpen.current = null;
              if (alone && !next) return;
              await (next ? next() : layOut("fan"));
            }}
            onContext={(ok) => setSaid(ok ? "Graphics are back." : "This browser cannot draw the pack in 3D right now, so it shows a flat picture and no cards.")}
          >
            {deck.map((d, i) => (
              <StageCard key={i} theme={cardTheme} content={d.content} art={d.art} artMask={d.artMask} {...cardProps} interactive={str("card.interactive") !== "Off"}>
                <button type="button" className="tap" aria-label={d.content?.title || `Card ${i + 1}`} onClick={() => (shown === i ? void turnOver(cards()[i]) : pickCard(i))} />
              </StageCard>
            ))}
          </Stage>
          <p className="said" aria-live="polite">{said}</p>
          <a className="home" href={SITE} aria-label="foilpack home">
            <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M20 6H80V28L20 64ZM80 42V94H20V78Z" /></svg>
          </a>
          <div className="back" role="group" aria-label="Undo and redo">
            <button type="button" aria-label="Undo" title="Undo" disabled={!steps.past.length} onClick={() => setSteps(undo)}><Arrow /></button>
            <button type="button" aria-label="Redo" title="Redo" disabled={!steps.next.length} onClick={() => setSteps(redo)}><Arrow flip /></button>
          </div>
          <div className="actions over">{actions}</div>
          <div className="play">
            {phase === "cards" && !playing ? (
              <div className={shown < 0 ? "moves" : "moves near"} role="group" aria-label="Lay the cards out">
                <button type="button" onClick={() => withCards(() => layOut("fan"))}>Fan</button>
                <button type="button" onClick={() => withCards(() => layOut("wide"))}>Wide fan</button>
                <button type="button" onClick={() => withCards(() => layOut("pile"))}>Pile</button>
                <button type="button" onClick={() => withCards(() => layOut("grid"))}>Grid</button>
                <button type="button" onClick={() => withCards(() => cards().forEach((c) => void turnOver(c)))}>Turn all</button>
              </div>
            ) : null}
            <div className="time" role="group" aria-label="The opening, step by step">
              <button type="button" aria-pressed={phase === "sealed"} onClick={() => sealAgain()}>Sealed</button>
              <div className="tearing" data-on={phase === "torn"}>
                <label htmlFor="tearing">Tear</label>
                <input id="tearing" type="range" min={0} max={0.95} step={0.01} value={phase === "cards" ? 0.95 : (held ?? 0)} onChange={(e) => tearTo(Number(e.target.value))} />
              </div>
              <button type="button" aria-pressed={phase === "cards" && shown < 0} onClick={() => withCards(() => layOut(lastLayOut.current))}>Cards out</button>
              <button type="button" aria-pressed={phase === "cards" && shown >= 0} onClick={() => pickCard(Math.max(0, card))}>One card</button>
            </div>
          </div>
        </div>

        <section className="settings" aria-label="Settings">
          <Part name="Style">
            {[["Ready-made designs", READY], ["Styles", LOOKS.slice(READY.length)]].map(([name, looks]) => (
              <fieldset key={name as string} className="styles">
                <legend>{name as string}</legend>
                {(looks as Look[]).map((l) => (
                  <button key={l.label} type="button" className="style" aria-pressed={l === L} onClick={() => edit(() => ({ look: l.label }))}>
                    <Thumb look={l} light={lit} />
                    {l.label}
                  </button>
                ))}
              </fieldset>
            ))}
            {L.from === "Built in" ? null : <p className="note">{L.from}</p>}
            <Pick k="scheme" label="Light or dark look" options={["auto", "dark", "light"]} note="Default and Flagship have a light look, used on a light page." />
          </Part>

          <Part name="Words" scene="sealed">
            <Print design={design} theme={L.theme} light={lit} />
            <Text k="words.title" label="Title" def={given.title} />
            <Text k="words.kicker" label="Top left" def={given.kicker} />
            <Text k="words.edition" label="Top right" def={given.edition} />
            <Text k="words.smallPrint" label="Small print" def={given.smallPrint} />
            <Text k="words.note" label="Note" def={given.note} />
            <Text k="words.lot" label="Lot number (empty removes it)" def="Lot 0001" />
            <More label="Fonts and screen readers" keys={/^(fontFamily|monoFamily|label)$/}>
              <Text k="fontFamily" label="Font" def="Helvetica Neue, Arial, sans-serif" />
              <Text k="monoFamily" label="Font for small technical text" def="ui-monospace, Menlo, monospace" />
              <Text k="label" label="What a screen reader calls the pack" def="Open the pack" />
            </More>
            <More label="Layout" keys={/^layout/}>
              <Pick k="layout" label="The built-in pieces" options={LAYOUTS} />
              <fieldset className="choice">
                <legend>Piece to move</legend>
                {SLOTS.map((s) => (
                  <button key={s} type="button" aria-pressed={s === slot} onClick={() => setSlot(s)}>{s === "smallPrint" ? "Small print" : nice(s)}</button>
                ))}
              </fieldset>
              <Pick key={slot + "o"} k={`layout.${slot}.off`} label="This piece" options={["Shown", "Removed"]} />
              <Num key={slot + "x"} k={`layout.${slot}.x`} label="Across" min={0} max={1} def={slotDefault.x} />
              <Num key={slot + "y"} k={`layout.${slot}.y`} label="Down" min={0} max={1} def={slotDefault.y} />
              <Num key={slot + "s"} k={`layout.${slot}.size`} label="Size" min={0.01} max={slot === "mark" || slot === "rule" ? 1 : 0.3} def={slotDefault.size} />
              <Pick key={slot + "a"} k={`layout.${slot}.align`} label="Aligned" options={ALIGNS} />
              <p className="note">Positions are shares of the pack's width and height.</p>
            </More>
          </Part>

          <Part name="Colours" scene="sealed">
            <div className="inks">
              {SWATCHES.map((name, i) => (
                <Colour key={i} k={`colors.${i}`} label={name} def={/^#[0-9a-f]{6}$/i.test(baseColours[i] ?? "") ? baseColours[i] : "#888888"} />
              ))}
              <Colour k="ink" label="Print" def={L.theme?.ink ?? DEFAULT_INK} />
              <Colour k="foil" label="Metal" def={L.theme?.foil ?? DEFAULT_FOIL} />
            </div>
            <p className="note">The second ground shows with a band, split or stripes. The accents are used by the colour strip and the card frames. Colours you set stay the same on light and dark pages.</p>
            <Pick k="pattern" label="Ground" options={PATTERNS} />
            <More label="Light from inside the pack" keys={/^glow/}>
              <Pick k="glow" label="As the pack opens" options={["On", "Off"]} />
              <div className="inks" onInputCapture={() => show("torn")}><Colour k="glow.color" label="Glow" def="#fff1c9" /></div>
            </More>
          </Part>

          <Part name="Logo and picture" scene="sealed">
            <Pick k="logo" label="Logo" options={[...(L.design && "logo" in L.design ? ["None"] : LOGOS), ...(upload.logo ? ["Your logo"] : [])]} />
            <div className="choose"><label className="file">
              Choose an SVG logo from this device
              <input type="file" accept=".svg,image/svg+xml" onChange={(e) => void pickLogo(e)} />
            </label>
            <p className="note" role="status">{logoSaid}</p></div>
            {ownLogo ? null : <Pick k="logo.mode" label="Drawn as" options={LOGO_MODES} />}
            {ownLogo?.mode === "fill" ? null : <Num k="logo.strokeWidth" label="Line width" min={2} max={14} step={1} def={ownLogo?.strokeWidth ?? 6} />}
            {design.logo ? (
              <More label="Place the logo" keys={/^layout\.mark\./}>
                <Num k="layout.mark.size" label="Size" min={0.05} max={1} def={markAt.size} />
                <Num k="layout.mark.x" label="Across" min={0} max={1} def={markAt.x} />
                <Num k="layout.mark.y" label="Down" min={0} max={1} def={markAt.y} />
              </More>
            ) : null}
            <Pick k="stamp" label="Pressed in metal" options={STAMPS} />
            <Pick k="art" label="Picture across the pack" options={upload.art ? [...ARTS, "Your picture"] : ARTS} />
            {file("art")}
            <Pick k="artMask" label="Foil on the picture" options={MASKS} note="A mask picture says what each part is made of: red is bare metal, green rainbow foil, blue raised." />
          </Part>

          <Part name="Foil" scene="sealed">
            <Pick k="finishName" label="Material" chips options={["Style's own", "metal", "holo", "gloss", "satin", "film"]} />
            <Num k="creases.amount" label="Creases" min={0} max={2} def={1} />
            <Num k="creases.size" label="Size of the folds" min={0.5} max={2} def={1} />
            <Num k="seed" label="Pattern of creases" min={1} max={60} step={1} def={1} />
            <p className="note">Each number is a different set of creases and a different tear line.</p>
            <More label="Mix your own material" keys={/^finish\./}>
              <p className="note">Moving any of these takes over from the material above.</p>
              <Num k="finish.metal" label="Metal" min={0} max={1} def={1} />
              <Num k="finish.holo" label="Rainbow" min={0} max={1} def={0} />
              <Num k="finish.coat" label="Lacquer" min={0} max={1} def={0.6} />
              <Num k="finish.rough" label="Roughness" min={0} max={1} def={0.34} />
            </More>
            <More label="Sealed ends" keys={/^creases\.(pleats|ribs)$/}>
              <Num k="creases.pleats" label="Pleats" min={0} max={2} def={1} />
              <Num k="creases.ribs" label="Ribs" min={0} max={2} def={1} />
            </More>
          </Part>

          <Part name="Tear" scene="torn">
            <Num k="tear.at" label="Height of the tear" min={0.09} max={0.3} def={0.12} />
            <Num k="tear.ragged" label="Raggedness" min={0} max={2} def={1} />
            <Num k="tear.curl" label="Curl of the strip" min={0.5} max={2} def={1} />
            <Pick k="tearDirection" label="Direction" options={["ltr", "rtl"]} />
            <More label="How it opens" keys={/^(tear\.seconds|openThreshold|open|dropOnOpen|control)$/}>
              <Num k="tear.seconds" label="Seconds when played by itself" min={0.4} max={3} def={0.95} />
              <Num k="openThreshold" label="How far to pull before it opens" min={0.2} max={0.9} def={0.6} />
              <Pick k="dropOnOpen" label="Once open" options={["Wrapper drops", "Wrapper stays"]} />
              <Pick k="control" label="Dragging" options={["tear", "orbit"]} note="Orbit: dragging turns the pack right round, and a tap opens it." />
              <Num k="open" label="Opened from code (the open option)" min={0} max={1} def={0} />
            </More>
          </Part>

          <Part name="Shape" scene="sealed">
            <Num k="shape.puff" label="Puff" min={0} max={0.3} def={0.095} />
            <Num k="shape.waist" label="Waist" min={0} max={0.15} def={0.045} />
            <Num k="shape.teeth" label="Teeth" min={4} max={60} step={1} def={26} />
            <Num k="shape.teethDepth" label="Depth of the teeth" min={0} max={2.5} def={1} />
            <Num k="aspect" label="Height for its width" min={1} max={2.4} def={1.62} />
            <Num k="fit" label="Size on the page" min={0.2} max={1} def={DEFAULT_FIT} />
          </Part>

          <Part name="Motion">
            <Pick k="opening" label="When the pack opens" options={openings} def={openings[2] ?? "Fan"} note={howItOpens === "Fan" ? "The cards fan out together." : howItOpens === "One at a time" ? "Common cards come quickly. Rarer ones wait face down while light grows behind them." : L.opening!.what} />
            <button type="button" className="go" onClick={playOpening}>Play the opening</button>
            <Num k="motion.tilt" label="Tilt towards the pointer" min={0} max={2} def={1} />
            <Num k="motion.sway" label="Sway" min={0} max={2} def={1} />
            <Num k="motion.float" label="Float" min={0} max={2} def={1} />
            <Num k="motion.spring" label="Springiness" min={0.5} max={2} def={1} />
            <Pick k="idle" label="Move when nobody touches it" options={["On", "Off"]} />
            <Pick k="hint" label="Lift the corner now and then" options={["On", "Off"]} />
            <More label="Behaviour" keys={/^(reducedMotion|interactive|paused|hidden)$/}>
              <Pick k="reducedMotion" label="Reduced motion" options={["As the device asks", "Reduced", "Full"]} />
              <Pick k="interactive" label="The visitor can tear it" options={["On", "Off"]} />
              <Pick k="paused" label="Paused" options={["Off", "On"]} />
              <Pick k="hidden" label="Show only the cards, no pack" options={["Off", "On"]} />
            </More>
          </Part>

          <Part name="Light">
            <p className="note">One light for the pack and every card.</p>
            <Num k="light.angle" label="Direction, in degrees" min={-180} max={180} step={1} def={0} />
            <Num k="light.exposure" label="Brightness" min={0.5} max={1.6} def={1} />
            <div onInputCapture={() => show("torn")}><Num k="light.lip" label="Glow on the torn edge" min={0} max={2} def={1} /></div>
          </Part>

          <Part name="Backdrop">
            {L.page ? <p className="note">This style brings its own page colour.</p> : (
              <>
                <fieldset className="backdrops">
                  <legend>The colour behind the pack</legend>
                  {(Object.keys(BACKDROPS) as Backdrop[]).map((b) => (
                    <button key={b} type="button" aria-pressed={b === page} onClick={() => edit(() => ({ page: b }))}>
                      <i style={{ background: `linear-gradient(${BACKDROPS[b].near}, ${BACKDROPS[b].far})` }} />
                      {BACKDROPS[b].name}
                    </button>
                  ))}
                </fieldset>
                <p className="note">It is only for looking: it is kept in a link, and is not part of the code.</p>
              </>
            )}
          </Part>

          <Part name="All cards" scene="cards">
            {fixedDeck ? <p className="note">This style brings its own five cards and words.</p> : (
              <>
                {L.deck ? null : <Num k="count" label="How many" min={1} max={12} step={1} def={5} />}
                <Pick k="card.rarity" label="Rarity" options={["Mixed", ...RARITIES]} />
                <Pick k="card.art" label="Pictures" options={upload["card.art"] ? ["Sample pictures", "No pictures", "Your picture"] : ["Sample pictures", "No pictures"]} />
                {file("card.art")}
                <Pick k="card.artMask" label="Foil on some pictures" options={["On", "Off"]} />
              </>
            )}
            <Pick k="card.finishName" label="Material" chips options={["Style's own", "metal", "holo", "gloss", "satin"]} />
            <Pick k="card.holoPattern" label="Rainbow pattern" options={["Style's own", "plain", "ice", "lines", "dots"]} />
            <Pick k="card.texture" label="Texture" options={["Style's own", "none", "linen", "brushed", "etched"]} />
            <More label="Mix your own material" keys={/^cardFinish\./}>
              <p className="note">Moving any of these takes over from the material above.</p>
              <Num k="cardFinish.metal" label="Metal" min={0} max={1} def={0.1} />
              <Num k="cardFinish.holo" label="Rainbow" min={0} max={1} def={0} />
              <Num k="cardFinish.coat" label="Lacquer" min={0} max={1} def={1} />
              <Num k="cardFinish.rough" label="Roughness" min={0} max={1} def={0.16} />
            </More>
            <More label="Shape, edge and shadow" keys={/^(card\.(edge|corner|thickness|bend|shadow|shadowOff)|cardWidth|cardAspect)$/}>
              <Num k="cardWidth" label="Width" min={0.5} max={1} def={L.stage?.cardWidth ?? 0.86} />
              <Num k="cardAspect" label="Height for its width" min={0.5} max={2.4} def={L.stage?.cardAspect ?? 1.4} />
              <Num k="card.corner" label="Round corners" min={0} max={0.12} def={0.045} />
              <Num k="card.thickness" label="Thickness" min={0} max={3} def={1} />
              <Num k="card.bend" label="Bend" min={0} max={3} def={L.card?.bend ?? 1} />
              <div className="inks"><Colour k="card.edge" label="Edge" def={/^#[0-9a-f]{6}$/i.test(cardTheme.foil) ? cardTheme.foil : "#e9c877"} /></div>
              <Pick k="card.shadowOff" label="Shadow" options={["On", "Off"]} />
              <Num k="card.shadow" label="Strength of the shadow" min={0} max={1} def={0.5} />
            </More>
            <More label="Moves" keys={/^move\./}>
              <Pick k="move.bring" label="A tapped card comes forward" options={["present", "reveal"]} note="Reveal turns it once right round on the way." />
              <Num k="move.stagger" label="Time between cards, in ms" min={0} max={200} step={5} def={45} />
              <Num k="move.stiffness" label="Stiffness when turning" min={30} max={400} step={5} def={110} />
              <Num k="move.damping" label="Damping when turning" min={5} max={40} step={1} def={15} />
            </More>
            <More label="Behaviour" keys={/^(card\.(seed|interactive|lazy)|cardResolution)$/}>
              <Pick k="card.interactive" label="Lean towards a mouse" options={["On", "Off"]} />
              <Pick k="card.lazy" label="Wait to paint until load() is called" options={["Off", "On"]} />
              <Num k="card.seed" label="Pattern of the surface" min={1} max={60} step={1} def={1} />
              <Num k="cardResolution" label="Width of the picture, in pixels" min={256} max={1024} step={128} def={512} />
            </More>
          </Part>

          <Part key={card} name="Card" title={deck[card]?.content?.title || `Card ${card + 1}`}>
            {fixedDeck ? <p className="note">This style brings its own cards, so their words and pictures cannot be changed here.</p> : (
              <>
                <Text k={`cards.${card}.title`} label="Name" def={start.title ?? ""} />
                <Text k={`cards.${card}.kicker`} label="Line above the name" def={start.kicker ?? ""} />
                <Text k={`cards.${card}.text`} label="Text" def={start.text ?? ""} />
                <Text k={`cards.${card}.number`} label="Number" def={start.number ?? `${String(card + 1).padStart(2, "0")} / ${n}`} />
                {start.facts?.length ? (
                  <More key={card} label="Facts" keys={new RegExp(`^cards\\.${card}\\.facts\\.`)}>
                    {start.facts.map((f, j) => <Text key={j} k={`cards.${card}.facts.${j}`} label={f.label} def={f.value} />)}
                  </More>
                ) : null}
                <Pick k={`cards.${card}.rarity`} label="Rarity" options={RARITIES} def={str("card.rarity") ?? start.rarity ?? RARITIES[card % 5]} />
                <fieldset className="pictures" disabled={!!why(`cards.${card}.art`)}>
                  <legend>Picture</legend>
                  {typeof L.deck?.[card]?.art === "string" ? (
                    <button type="button" aria-label={`${L.label}'s own`} aria-pressed={deck[card]?.art === L.deck[card].art} onClick={() => put(`cards.${card}.art`, undefined)}>
                      <img alt="" src={L.deck[card].art as string} />
                    </button>
                  ) : null}
                  {SAMPLES.map((name, i) => (
                    <button key={name} type="button" aria-label={name} aria-pressed={deck[card]?.art === PICTURES[i]} onClick={() => put(`cards.${card}.art`, name)}>
                      <img alt="" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(PICTURES[i])}`} />
                    </button>
                  ))}
                  <button type="button" className="none" aria-pressed={deck[card]?.art === undefined} onClick={() => put(`cards.${card}.art`, "None")}>None</button>
                </fieldset>
                {file(`cards.${card}.art`)}
              </>
            )}
          </Part>

          <Part name="Saved designs">
            <SavedDesigns current={steps.now} looks={LOOKS} light={lit} onOpen={openSaved} />
          </Part>

          <Part name="Code examples">
            <p className="note">Grounds, whole-pack printing, card frames, card faces and moves are functions you write. Pick one to see it running, with its source.</p>
            <fieldset className="choice">
              <legend>Example</legend>
              {Object.keys(EXAMPLES).map((e) => (
                <button key={e} type="button" aria-pressed={e === example} onClick={() => edit(() => ({ example: e }))}>{e}</button>
              ))}
            </fieldset>
            {example === "None" ? null : (
              <>
                <p className="note">{EXAMPLES[example].what}</p>
                {example === "Own move" ? <button type="button" className="go" onClick={() => withCards(() => layOut("own"))}>Run the move</button> : null}
                <pre>{EXAMPLES[example].source}</pre>
              </>
            )}
            {PACKAGED ? null : (
              <p className="links">
                <a href="./card.html">Cards by themselves</a>
                <a href="./styles.html">All styles side by side</a>
                <a href="./tune.html">Sliders only</a>
                <a href="./index.html">Pack only</a>
              </p>
            )}
          </Part>

          <Part name="Code">
            <fieldset className="choice">
              <legend>Written for</legend>
              {(Object.keys(FORMS) as (keyof typeof FORMS)[]).map((f) => (
                <button key={f} type="button" aria-pressed={f === form} onClick={() => setForm(f)}>{FORMS[f]}</button>
              ))}
            </fieldset>
            <div className="choice">
              <button
                type="button"
                className="go"
                onClick={() => navigator.clipboard?.writeText(code).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)), () => {})}
              >
                {copied ? "Copied" : form === "file" ? "Copy the design" : "Copy the code"}
              </button>
              {form === "file" ? <button type="button" onClick={saveFile}>Save as a file</button> : <button type="button" onClick={copyBrief}>{briefed ? "Copied" : "Copy for an AI"}</button>}
            </div>
            {L.files && form !== "file" ? (
              <p className="note">
                Save these next to your page, or change their addresses in the code: {Object.entries(L.files).map(([name, href], i) => <span key={name}>{i ? ", " : ""}<a href={href} download={name}>{name}</a></span>)}.
              </p>
            ) : null}
            {ownFiles.length ? (
              <div className="saves">
                <p className="note">The code uses your {ownFiles.length > 1 ? "pictures" : "picture"} as placed here. Save {ownFiles.length > 1 ? "them" : "it"} next to your page.</p>
                {ownFiles.map(([name, canvas]) => <button key={name} type="button" onClick={() => void savePicture(name, canvas)}>Save {name}</button>)}
              </div>
            ) : null}
            <pre>{code}</pre>
            {form === "file" ? (
              <>
                <p className="note">This is the whole design, to keep and open here again.{Object.values(set).some((v) => OWN.has(v)) ? " A picture or logo chosen from this device is not part of it." : ""}</p>
                <label className="file">
                  Open a design file
                  <input type="file" accept=".json,application/json" onChange={(e) => (void e.target.files?.[0]?.text().then(openDesign), (e.target.value = ""))} />
                </label>
                <div className="row">
                  <label htmlFor="paste">Or paste a design here</label>
                  <input id="paste" type="text" value="" onChange={() => {}} onPaste={(e) => (e.preventDefault(), openDesign(e.clipboardData.getData("text")))} />
                </div>
                <p className="note" role="status">{fileSaid}</p>
              </>
            ) : (
              <p className="note">Copy it into a file of its own. It needs npm install @asamgx/foilpack. "Copy for an AI" adds what an AI assistant needs to know to use it, and where the guides are.</p>
            )}
          </Part>

          <div className="foot">
            {changed ? <p className="note">{changed} setting{changed === 1 ? "" : "s"} changed <button type="button" className="undo" onClick={() => edit(() => ({ set: {} }))}>Reset all</button></p> : null}
            <div className="actions">{actions}</div>
          </div>
        </section>
      </div>
      </Selected.Provider>
      </Why.Provider>
      </Show.Provider>
    </Settings.Provider>
  );
}

void Promise.allSettled([...new Set(DESIGNS.map((d) => d.font))].map((font) => document.fonts.load(`700 20px "${font}"`))).then(() =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
);
