import type { Shared } from "./address";

export interface Design extends Shared {
  upload: Record<string, string>;
}
export interface History {
  past: Design[];
  now: Design;
  next: Design[];
  going?: { key: string; at: number };
}

const MOST = 200;
const PAUSE = 1000;

export const begin = (now: Design): History => ({ past: [], now, next: [] });

export function change(h: History, to: Design, at: number, key?: string): History {
  if (JSON.stringify(to) === JSON.stringify(h.now)) return h;
  const going = key === undefined ? undefined : { key, at };
  if (key !== undefined && h.going?.key === key && at - h.going.at < PAUSE) return { ...h, now: to, going };
  return { past: [...h.past, h.now].slice(-MOST), now: to, next: [], going };
}

export function undo(h: History): History {
  if (!h.past.length) return h;
  return { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], next: [h.now, ...h.next] };
}

export function redo(h: History): History {
  if (!h.next.length) return h;
  return { past: [...h.past, h.now], now: h.next[0], next: h.next.slice(1) };
}
