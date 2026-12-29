import { expect, test } from "@playwright/test";
import { within } from "../../src/core/limits";
import { cardFinish } from "../../src/core/card";
import { finishOf, foilSettings } from "../../src/core/pack";
import { RARITIES, defineTheme, flagship, rarityLevel } from "../../src/core/theme";

function warnings<T>(run: () => T): [T, string[]] {
  const said: string[] = [];
  const real = console.warn;
  console.warn = (m: string) => void said.push(m);
  try {
    return [run(), said];
  } finally {
    console.warn = real;
  }
}

test("a value inside its range is kept as given", () => {
  expect(within("t.inside", 0.4, 0, 1, 0.5)).toBe(0.4);
  expect(within("t.edge", 1, 0, 1, 0.5)).toBe(1);
});

test("a missing value becomes the default, silently", () => {
  const [v, said] = warnings(() => within("t.missing", undefined, 0, 1, 0.5));
  expect(v).toBe(0.5);
  expect(said).toEqual([]);
});

test("a value outside its range is pulled back to the nearest limit", () => {
  const [[low, high]] = warnings(() => [within("t.low", -3, 0, 2, 1), within("t.high", 99, 0, 2, 1)]);
  expect(low).toBe(0);
  expect(high).toBe(2);
});

test("something that is not a number becomes the default", () => {
  const [[a, b]] = warnings(() => [within("t.nan", NaN, 0, 2, 1), within("t.text", "big" as unknown as number, 0, 2, 1)]);
  expect(a).toBe(1);
  expect(b).toBe(1);
});

test("each setting is reported once, however often it is wrong", () => {
  const [, said] = warnings(() => {
    for (let i = 0; i < 50; i++) within("t.once", 99, 0, 2, 1);
  });
  expect(said).toHaveLength(1);
  expect(said[0]).toContain("t.once");
  expect(said[0]).toContain("foilpack");
});

test("a named finish gives its four numbers, and film is flagged", () => {
  const metal = finishOf("metal");
  expect(metal.film).toBe(false);
  expect(metal.metal).toBeGreaterThan(0.5);
  expect(finishOf("film").film).toBe(true);
  expect(finishOf(undefined)).toEqual(metal);
});

test("a finish given as numbers is kept inside 0 to 1", () => {
  const [f] = warnings(() => finishOf({ metal: 8, holo: -1, coat: 0.4, rough: NaN }));
  expect(f.metal).toBe(1);
  expect(f.holo).toBe(0);
  expect(f.coat).toBe(0.4);
  expect(f.rough).toBeGreaterThanOrEqual(0);
  expect(f.rough).toBeLessThanOrEqual(1);
});

test("an unknown finish name falls back instead of failing", () => {
  expect(finishOf("glitter" as never)).toEqual(finishOf("metal"));
});

test("with no options, every foil setting is its default", () => {
  expect(foilSettings({})).toEqual({ creaseAmount: 1, creaseSize: 1, pleats: 1, ribs: 1, tearAt: 0.12, ragged: 1, curl: 1, lightAngle: 0, exposure: 1 });
});

test("the light angle is given in degrees and used in radians", () => {
  expect(foilSettings({ light: { angle: 90 } }).lightAngle).toBeCloseTo(Math.PI / 2, 6);
});

test("wild foil settings all land inside their limits", () => {
  const [s] = warnings(() => foilSettings({ creases: { amount: 999, size: -1, pleats: NaN, ribs: 5 }, tear: { at: 5, ragged: -9, curl: 0 }, light: { angle: 9999, exposure: -4 } }));
  expect(s.creaseAmount).toBe(2);
  expect(s.creaseSize).toBe(0.5);
  expect(s.pleats).toBe(1);
  expect(s.ribs).toBe(2);
  expect(s.tearAt).toBe(0.3);
  expect(s.ragged).toBe(0);
  expect(s.curl).toBe(0.5);
  expect(s.lightAngle).toBeCloseTo(Math.PI, 6);
  expect(s.exposure).toBe(0.5);
});

test("a theme made from another keeps what it did not change, and leaves the first alone", () => {
  const before = JSON.stringify(flagship, (_, v) => (typeof v === "function" ? "fn" : v));
  const mine = defineTheme(flagship, { name: "mine", foil: "#ff0000", pack: { title: "Mine" }, card: { corner: 0.1 } });
  expect(mine.name).toBe("mine");
  expect(mine.foil).toBe("#ff0000");
  expect(mine.colors).toEqual(flagship.colors);
  expect(mine.pack?.title).toBe("Mine");
  expect(mine.pack?.finish).toBe(flagship.pack?.finish);
  expect(mine.card?.corner).toBe(0.1);
  expect(mine.frame).toBe(flagship.frame);
  expect(JSON.stringify(flagship, (_, v) => (typeof v === "function" ? "fn" : v))).toBe(before);
});

test("rarity names map to levels, and anything unknown is common", () => {
  expect(RARITIES.map((r) => rarityLevel(r))).toEqual([0, 1, 2, 3, 4]);
  expect(rarityLevel("LEGENDARY")).toBe(4);
  expect(rarityLevel(undefined)).toBe(0);
  expect(rarityLevel("mythic")).toBe(0);
});

test("holo by name is foil on a pack and print with rainbow over it on a card", () => {
  expect(finishOf("holo").metal).toBeGreaterThan(0.8);
  const [metal, holo] = cardFinish({ finish: "holo" });
  expect(metal).toBeLessThan(0.3);
  expect(holo).toBeGreaterThan(0.8);
});
