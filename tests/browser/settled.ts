import type { Locator } from "@playwright/test";

export const settled = (card: Locator) =>
  card.evaluate(async (e) => {
    const read = () => {
      const pose = e.parentElement!.style.transform;
      return { scale: Number(/ scale\(([\d.]+)\)/.exec(pose)?.[1] ?? NaN), turn: Number(/rotateY\(([-\d.]+)rad/.exec(pose)?.[1] ?? NaN) };
    };
    let was = read();
    for (let still = 0; still < 5; ) {
      for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r));
      const now = read();
      still = Math.abs(now.scale - was.scale) < 0.01 && Math.abs(now.turn - was.turn) < 0.02 ? still + 1 : 0;
      was = now;
    }
    return { scale: was.scale, side: Math.sign(Math.cos(was.turn)) };
  });
