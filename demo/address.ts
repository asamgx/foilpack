export type Changes = Record<string, string | number | boolean>;
export type Backdrop = "slate" | "rose" | "moss" | "white" | "black";
export interface Shared {
  look: string;
  page: Backdrop;
  example: string;
  set: Changes;
}

export const START: Shared = { look: "Flagship", page: "slate", example: "None", set: {} };
const NUMBER = /^-?(\d+\.?\d*|\.\d+)$/;
const KEY = /^[a-zA-Z][\w.]{0,39}$/;
const PAGES: Record<string, Backdrop> = { slate: "slate", rose: "rose", moss: "moss", white: "white", black: "black", light: "white" };
const MOVED: Record<string, string> = { "card.title": "cards.0.title", "card.kicker": "cards.0.kicker", "card.text": "cards.0.text" };
const NOT_KEPT = "Your picture";

export function toAddress(s: Shared): string {
  const p = new URLSearchParams();
  if (s.look !== START.look) p.set("look", s.look);
  if (s.page !== START.page) p.set("page", s.page);
  if (s.example !== START.example) p.set("example", s.example);
  for (const [k, v] of Object.entries(s.set)) {
    if (v === NOT_KEPT) continue;
    p.set(k, typeof v === "string" && (NUMBER.test(v) || v.startsWith("'")) ? `'${v}` : String(v));
  }
  return p.toString();
}

export function fromAddress(hash: string): Shared {
  const out: Shared = { ...START, set: {} };
  let kept = 0;
  for (const [k, v] of new URLSearchParams(hash.replace(/^#/, ""))) {
    if (k === "look") out.look = v.slice(0, 60);
    else if (k === "page") out.page = Object.hasOwn(PAGES, v) ? PAGES[v] : START.page;
    else if (k === "example") out.example = v.slice(0, 60);
    else if (KEY.test(k) && v.length <= 400 && v !== NOT_KEPT && kept++ < 200) out.set[Object.hasOwn(MOVED, k) ? MOVED[k] : k] = v.startsWith("'") ? v.slice(1) : NUMBER.test(v) ? Number(v) : v;
  }
  return out;
}
