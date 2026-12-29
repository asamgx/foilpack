// Your own moves. Every card has a pose (x, y, z, three turns, scale) in units where the
// pack is 1 wide, and `to()` springs it there. `room` says how much the stage shows.
import type { StageCardHandle } from "@asamgx/foilpack";

/** The cards go round in a ring, face to the middle, then each turns over in a wave. */
export async function carousel(cards: readonly StageCardHandle[]) {
  const { width, height, card } = cards[0].room;
  const reach = Math.min(width, height) * 0.5 - card * 0.3;
  await Promise.all(
    cards.map((c, i) => {
      const a = (i / cards.length) * Math.PI * 2;
      return c.to(
        { x: Math.sin(a) * reach, y: Math.cos(a) * reach * 0.8, z: 0, rotZ: -a, rotY: 0, scale: 0.34, inPack: 0 },
        // `order` is the stacking order, taken up when the move starts (after `delay`).
        { delay: i * 60, order: i, stiffness: 90, damping: 14 },
      );
    }),
  );
  await Promise.all(cards.map((c, i) => c.to({ rotY: c.pose.rotY + Math.PI }, { delay: i * 80, stiffness: 70, damping: 11 })));
}
