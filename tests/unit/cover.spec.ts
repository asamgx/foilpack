import { expect, test } from "@playwright/test";
import { clipOf, newPlaced, onCard, placeCard, without } from "../../src/core/cover";

const area = (pieces: number[][]) =>
  pieces.reduce((sum, p) => {
    let a = 0;
    for (let i = 0, n = p.length / 2; i < n; i++) a += p[i * 2] * p[((i + 1) % n) * 2 + 1] - p[((i + 1) % n) * 2] * p[i * 2 + 1];
    return sum + Math.abs(a) / 2;
  }, 0);
const rect = (x0: number, y0: number, x1: number, y1: number) => [x0, y0, x1, y0, x1, y1, x0, y1];

test("a flat card facing the viewer lands where its size says", () => {
  const p = newPlaced();
  placeCard(p, 30, -20, 0, 0, 0, 0, 1, 200, 280, 1000);
  expect(Array.from(p.quad)).toEqual([-70, -160, 130, -160, 130, 120, -70, 120]);
});

test("a point on screen maps back to the same point on a turned, tilted, scaled card", () => {
  const p = newPlaced();
  placeCard(p, 80, -40, 60, 0.7, -0.4, 0.3, 0.8, 200, 280, 1200);
  const out = new Float64Array(2);
  const corners = [[-100, -140], [100, -140], [100, 140], [-100, 140]];
  corners.forEach(([u, v], i) => {
    expect(onCard(p, p.quad[i * 2], p.quad[i * 2 + 1], out, 0)).toBe(true);
    expect(out[0]).toBeCloseTo(u, 6);
    expect(out[1]).toBeCloseTo(v, 6);
  });
});

test("a card seen edge on gives no answer", () => {
  const p = newPlaced();
  placeCard(p, 0, 0, 0, Math.PI / 2, 0, 0, 1, 200, 280, 1200);
  expect(onCard(p, 10, 10, new Float64Array(2), 0)).toBe(false);
});

test("taking a shape away leaves the right area, whichever way round the shape is given", () => {
  const whole = [rect(0, 0, 100, 100)];
  expect(area(without(whole, rect(25, 25, 75, 75)))).toBeCloseTo(7500, 6);
  expect(area(without(whole, [25, 75, 75, 75, 75, 25, 25, 25]))).toBeCloseTo(7500, 6);
  expect(area(without(whole, rect(50, -10, 200, 110)))).toBeCloseTo(5000, 6);
  expect(without(whole, rect(-10, -10, 110, 110))).toEqual([]);
});

test("a shape that does not touch a piece leaves it whole", () => {
  const piece = rect(0, 0, 100, 100);
  expect(without([piece], rect(200, 0, 300, 100))).toEqual([piece]);
  expect(without([piece], rect(100, 0, 300, 100))).toEqual([piece]);
});

test("two shapes that overlap each other are taken away once, not twice", () => {
  const left = without(without([rect(0, 0, 100, 100)], rect(0, 0, 60, 60)), rect(40, 40, 100, 100));
  expect(area(left)).toBeCloseTo(10000 - 3600 - 3600 + 400, 6);
});

test("the clip is written in the element's own pixels, and slivers are dropped", () => {
  expect(clipOf([rect(-50, -70, 0, 70)], 100, 140)).toBe('path("M0 0L50 0L50 140L0 140Z")');
  expect(clipOf([], 100, 140)).toBe("inset(50%)");
  expect(clipOf([rect(0, 0, 2, 2)], 100, 140)).toBe("inset(50%)");
});
