import { fan, type StageCard } from "./stage";
import { rarityLevel } from "./theme";

/** How `revealAll` shows a card of one rarity. */
export interface RevealStep {
  /** Milliseconds the card waits face down, in front, while its light grows. 0 turns it over as it comes. */
  hold?: number;
  /** Milliseconds it stays in front, face up, before the next card. */
  stay?: number;
  /** Strength of the light behind it, 0 to 2. */
  glow?: number;
  /** Extra full turns as it is turned over. */
  turns?: number;
}

/** Something that just happened in `revealAll`, to play a sound or a vibration at. */
export interface RevealMoment {
  /**
   * `lift`: it leaves the deck. `hold`: it starts to wait face down. `turn`: it starts to turn over after waiting.
   * `show`: its face comes into view. `land`: it has come to rest, face up.
   */
  type: "lift" | "hold" | "turn" | "show" | "land";
  /** The card it happened to. */
  card: StageCard;
  /** Which card, counting from 0. */
  index: number;
  /** The rarity in the card's `content`, or "common". */
  rarity: string;
  /** The rarity as a number, 0 for common to 4 for legendary. */
  level: number;
}

/** The settings of `revealAll`. */
export interface RevealOptions {
  /** Changes for each rarity, by name. What you leave out keeps its usual value. */
  byRarity?: Record<string, RevealStep>;
  /** Called at each moment, for sound and vibration. */
  onMoment?: (moment: RevealMoment) => void;
  /** Wait for this before the next card, in place of `stay`. For going on at a tap. */
  next?: (card: StageCard, index: number) => Promise<unknown>;
  /** Where the cards go at the end. Default `fan`. */
  end?: (cards: readonly StageCard[]) => unknown;
  /** Abort it to skip to the end. */
  signal?: AbortSignal;
}

const STEPS: Required<RevealStep>[] = [
  { hold: 0, stay: 420, glow: 0, turns: 0 },
  { hold: 0, stay: 560, glow: 0.35, turns: 0 },
  { hold: 550, stay: 900, glow: 0.7, turns: 0 },
  { hold: 850, stay: 1200, glow: 1, turns: 0 },
  { hold: 1300, stay: 1700, glow: 1.4, turns: 1 },
];
const TURN = Math.PI * 2;

const frame = () => new Promise<unknown>((r) => requestAnimationFrame(r));

async function until(move: Promise<boolean>, there: () => boolean) {
  let arrived: boolean | undefined;
  void move.then((v) => (arrived = v));
  await null;
  while (arrived === undefined && !there()) await frame();
  return arrived ?? true;
}

/**
 * Shows the cards of an opened pack one at a time, the first one first. Common cards come quickly;
 * rarer ones wait face down while light grows behind them, then turn over. Shown cards gather in a
 * row below, and at the end all of them go to a fan.
 *
 * Resolves true at the end, and false if another move took over one of the cards on the way.
 */
export async function revealAll(cards: readonly StageCard[], o: RevealOptions = {}): Promise<boolean> {
  if (!cards.length) return true;
  const { signal } = o;
  const { width, height, card: w, tall } = cards[0].room;
  const small = Math.min(0.34, (height * 0.16) / tall, (width * 0.3) / w);
  const rowY = -height / 2 + (small * tall) / 2 + height * 0.04;
  const top = rowY + (small * tall) / 2;
  const y = (height / 2 + top) / 2;
  const big = Math.min(1.15, ((height / 2 - top) * 0.78) / tall, (width * 0.76) / w);
  const gap = Math.min(small * w * 1.12, (width * 0.92 - small * w) / Math.max(1, cards.length - 1));

  let skip = () => {};
  const skipped = new Promise<void>((r) => (skip = r));
  signal?.addEventListener("abort", skip);
  const wait = (ms: number) => {
    let timer = 0;
    return Promise.race([new Promise<void>((r) => (timer = window.setTimeout(r, ms))), skipped]).then(() => clearTimeout(timer));
  };
  const unwind = (c: StageCard) => c.set({ rotY: c.pose.rotY - Math.round(c.pose.rotY / TURN) * TURN });

  async function show() {
    const down = cards.map((c, i) => c.to({ x: 0, y, z: -0.012 - i * 0.004, rotX: 0, rotY: Math.PI, rotZ: 0, scale: big * 0.94, inPack: 0, glow: 0 }, { stiffness: 90, delay: i * 25 }));
    const turned = await Promise.all(cards.map((c, i) => until(down[i], () => Math.abs(c.pose.rotY - Math.PI) < 0.12)));
    if (!turned.every(Boolean)) return false;

    for (let index = 0; index < cards.length; index++) {
      if (signal?.aborted) return true;
      const card = cards[index];
      const level = rarityLevel(card.rarity);
      const s = { ...STEPS[level], ...o.byRarity?.[card.rarity] };
      const say = (type: RevealMoment["type"]) => o.onMoment?.({ type, card, index, rarity: card.rarity, level });
      const order = cards.length + index;
      const up = TURN * (1 + Math.max(0, Math.round(s.turns)));

      say("lift");
      if (s.hold > 0) {
        const come = card.to({ z: 0.25, rotX: 0.05, glow: s.glow * 0.2 }, { order, stiffness: 130 });
        if (!(await until(come, () => card.pose.z > 0.22))) return signal?.aborted ?? false;
        say("hold");
        void card.to({ z: 0.34, rotX: -0.04, rotY: Math.PI - 0.16, scale: big, glow: s.glow }, { stiffness: (4200 / s.hold) ** 2 });
        await wait(s.hold);
        if (signal?.aborted) return true;
        say("turn");
      }
      const over = card.to({ z: 0.3, rotX: 0, rotY: up, scale: big, glow: s.glow * 1.4 }, { order, stiffness: s.turns > 0 ? 60 : 105, damping: s.turns > 0 ? 13 : 18 });
      if (!(await until(over, () => card.pose.rotY > up - Math.PI / 2))) return false;
      say("show");
      if (!(await until(over, () => Math.abs(card.pose.rotY - up) < 0.05))) return false;
      say("land");
      if (s.glow) void card.to({ glow: s.glow * 0.7 }, { stiffness: 40 });
      await (o.next ? Promise.race([o.next(card, index), skipped]) : wait(s.stay));
      if (signal?.aborted) return true;
      if (index === cards.length - 1) break;
      unwind(card);
      void card.to({ x: (index - (cards.length - 1) / 2) * gap, y: rowY, z: index * 0.004, rotX: 0, rotY: 0, rotZ: 0, scale: small, glow: 0 }, { order: index, stiffness: 120 });
    }
    return true;
  }

  const done = await show();
  signal?.removeEventListener("abort", skip);
  if (!done) return false;
  for (const c of cards) {
    unwind(c);
    void c.to({ glow: 0 });
  }
  return (await (o.end ?? fan)(cards)) !== false;
}
