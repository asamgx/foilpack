export type Changes = Record<string, string | number | boolean>;
export interface Shared {
  look: string;
  page: "Dark page" | "Light page";
  example: string;
  set: Changes;
}

export const START: Shared = { look: "Flagship", page: "Dark page", example: "None", set: {} };
const NUMBER = /^-?(\d+\.?\d*|\.\d+)$/;
const KEY = /^[a-zA-Z][\w.]{0,39}$/;
const NOT_KEPT = "Your picture";

export function toAddress(s: Shared): string {
  const p = new URLSearchParams();
  if (s.look !== START.look) p.set("look", s.look);
  if (s.page !== START.page) p.set("page", "light");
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
    else if (k === "page") out.page = v === "light" ? "Light page" : "Dark page";
    else if (k === "example") out.example = v.slice(0, 60);
    else if (KEY.test(k) && v.length <= 400 && v !== NOT_KEPT && kept++ < 200) out.set[k] = v.startsWith("'") ? v.slice(1) : NUMBER.test(v) ? Number(v) : v;
  }
  return out;
}
