export type Changes = Record<string, string | number | boolean>;
export type Backdrop = "slate" | "rose" | "moss" | "white" | "black";
export interface Shared {
  look: string;
  page: Backdrop;
  example: string;
  set: Changes;
}

export const START: Shared = { look: "Tidehorn", page: "slate", example: "None", set: {} };
const LOOK_OF_OLD_LINKS = "Flagship";
const NUMBER = /^-?(\d+\.?\d*|\.\d+)$/;
const KEY = /^[a-zA-Z][\w.]{0,39}$/;
const PAGES: Record<string, Backdrop> = { slate: "slate", rose: "rose", moss: "moss", white: "white", black: "black", light: "white" };
const MOVED: Record<string, string> = { "card.title": "cards.0.title", "card.kicker": "cards.0.kicker", "card.text": "cards.0.text" };
const NOT_KEPT = new Set<unknown>(["Your picture", "Your logo"]);
const PLACED = /^(.*art)\.(x|y|zoom)$/;

export function toAddress(s: Shared): string {
  const p = new URLSearchParams();
  p.set("look", s.look);
  if (s.page !== START.page) p.set("page", s.page);
  if (s.example !== START.example) p.set("example", s.example);
  for (const [k, v] of Object.entries(s.set)) {
    const of = PLACED.exec(k)?.[1];
    if (NOT_KEPT.has(v) || (of && NOT_KEPT.has(s.set[of]))) continue;
    p.set(k, typeof v === "string" && (NUMBER.test(v) || v.startsWith("'")) ? `'${v}` : String(v));
  }
  return s.look === START.look && [...p].length === 1 ? "" : p.toString();
}

function keep(set: Changes, k: string, v: unknown) {
  if (!KEY.test(k) || NOT_KEPT.has(v) || Object.keys(set).length >= 200) return;
  if (typeof v === "string" ? v.length <= 400 : typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v))) set[Object.hasOwn(MOVED, k) ? MOVED[k] : k] = v as Changes[string];
}
const pageFrom = (v: unknown) => (typeof v === "string" && Object.hasOwn(PAGES, v) ? PAGES[v] : START.page);

export function fromAddress(hash: string): Shared {
  const given = [...new URLSearchParams(hash.replace(/^#/, ""))];
  const out: Shared = { ...START, set: {} };
  if (given.length) out.look = LOOK_OF_OLD_LINKS;
  for (const [k, v] of given) {
    if (k === "look") out.look = v.slice(0, 60);
    else if (k === "page") out.page = pageFrom(v);
    else if (k === "example") out.example = v.slice(0, 60);
    else keep(out.set, k, v.startsWith("'") ? v.slice(1) : NUMBER.test(v) ? Number(v) : v);
  }
  return out;
}

export function toFile(s: Shared): string {
  const settings = Object.fromEntries(Object.entries(s.set).filter(([, v]) => !NOT_KEPT.has(v)));
  return JSON.stringify({ foilpackDesign: 1, look: s.look, page: s.page, example: s.example, settings }, null, 2) + "\n";
}

export function fromFile(text: string): Shared | undefined {
  let read: unknown;
  try {
    read = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof read !== "object" || read === null || !("foilpackDesign" in read) || read.foilpackDesign !== 1) return undefined;
  const { look, page, example, settings } = read as Record<string, unknown>;
  const out: Shared = { ...START, page: pageFrom(page), set: {} };
  if (typeof look === "string") out.look = look.slice(0, 60);
  if (typeof example === "string") out.example = example.slice(0, 60);
  if (typeof settings === "object" && settings !== null) for (const [k, v] of Object.entries(settings)) keep(out.set, k, v);
  return out;
}
