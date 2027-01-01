import { expect, test } from "@playwright/test";
import { START, fromAddress, fromFile, toAddress, toFile, type Shared } from "../../demo/address";

test("playground settings survive a trip through the page address with their types", () => {
  const s: Shared = {
    look: "Ticket lime",
    page: "moss",
    example: "Own ground",
    set: { "words.title": "Hello there & more", "words.edition": "2026", "words.lot": "", "words.note": "'quoted'", "colors.0": "#ff00aa", "finish.metal": 0.35, count: 12, "light.angle": -40, stamp: "both" },
  };
  const back = fromAddress("#" + toAddress(s));
  expect(back).toEqual(s);
  expect(typeof back.set["words.edition"]).toBe("string");
  expect(typeof back.set.count).toBe("number");
});

test("nothing changed gives an empty address, and an empty address gives the start", () => {
  expect(toAddress(START)).toBe("");
  expect(fromAddress("")).toEqual(START);
  expect(fromAddress("#")).toEqual(START);
});

test("a link made when Flagship was the start still opens Flagship", () => {
  expect(fromAddress("#words.title=Hello").look).toBe("Flagship");
  expect(fromAddress("#page=moss").look).toBe("Flagship");
  const flagship = { ...START, look: "Flagship" };
  expect(fromAddress(toAddress(flagship))).toEqual(flagship);
});

test("a picture chosen from the device is left out of the address", () => {
  expect(toAddress({ ...START, set: { art: "Your picture", "cards.2.art": "Your picture", seed: 4 } })).toBe("look=Tidehorn&seed=4");
  expect(toAddress({ ...START, set: { art: "Your picture" } })).toBe("");
  expect(toAddress({ ...START, set: { logo: "Your logo", art: "Your picture", "art.zoom": 2, "cards.1.art": "Your picture", "cards.1.art.x": 0.2 } })).toBe("");
});

test("an address cannot bring in odd keys, huge values or endless settings", () => {
  const many = Array.from({ length: 400 }, (_, i) => `k${i}=1`).join("&");
  const got = fromAddress(`#__proto__=1&a%20b=1&${"x".repeat(50)}=1&big=${"y".repeat(500)}&page=sideways&ok=2&${many}`);
  expect(got.page).toBe("slate");
  expect(got.set.ok).toBe(2);
  expect("a b" in got.set).toBe(false);
  expect("big" in got.set).toBe(false);
  expect(Object.keys(got.set)).not.toContain("__proto__");
  expect(Object.keys(got.set).length).toBeLessThanOrEqual(200);
  expect(({} as Record<string, unknown>).polluted).toBeUndefined();
});

test("links made before the playground was redesigned still open", () => {
  const got = fromAddress("#look=Ticket&page=light&card.title=First&card.text=Hello&card.rarity=rare");
  expect(got.page).toBe("white");
  expect(got.set).toEqual({ "cards.0.title": "First", "cards.0.text": "Hello", "card.rarity": "rare" });
});

test("a design survives a trip through a design file, without pictures from the device", () => {
  const s: Shared = { look: "Paper", page: "rose", example: "Own move", set: { "words.edition": "2026", "cards.3.title": "A \"quoted\" name", count: 7, "layout.lot.off": true } };
  expect(fromFile(toFile(s))).toEqual(s);
  expect(fromFile(toFile({ ...s, set: { ...s.set, art: "Your picture" } }))).toEqual(s);
});

test("a file that is not a design is refused, and odd settings in one are dropped", () => {
  for (const text of ["", "{", "null", "[]", "{}", '{"foilpackDesign":2}', '"foilpackDesign"']) expect(fromFile(text)).toBeUndefined();
  const got = fromFile('{"foilpackDesign":1,"look":5,"page":"constructor","settings":{"__proto__":{"a":1},"a b":1,"list":[1],"none":null,"far":1e999,"ok":2,"card.title":"First"}}');
  expect(got).toEqual({ ...START, set: { ok: 2, "cards.0.title": "First" } });
  const many = JSON.stringify({ foilpackDesign: 1, settings: Object.fromEntries(Array.from({ length: 400 }, (_, i) => [`k${i}`, 1])) });
  expect(Object.keys(fromFile(many)!.set)).toHaveLength(200);
});
