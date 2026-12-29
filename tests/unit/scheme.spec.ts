import { expect, test } from "@playwright/test";
import { LIGHT_COLORS, themeFor, wantsLight } from "../../src/core/scheme";
import { classic, defineTheme, flagship } from "../../src/core/theme";

test("auto follows the page, and dark or light overrides it", () => {
  expect(wantsLight(undefined, true)).toBe(true);
  expect(wantsLight("auto", false)).toBe(false);
  expect(wantsLight("dark", true)).toBe(false);
  expect(wantsLight("light", false)).toBe(true);
});

test("a theme with a light look uses it on a light page only", () => {
  expect(themeFor(flagship, false)).toBe(flagship);
  const light = themeFor(flagship, true);
  expect(light.colors).toEqual(LIGHT_COLORS);
  expect(light.frame).toBe(flagship.frame);
  expect(light.name).toBe("flagship");
  expect(flagship.colors).not.toEqual(LIGHT_COLORS);
});

test("the light look is the same object each time, so nothing is repainted for no reason", () => {
  expect(themeFor(flagship, true)).toBe(themeFor(flagship, true));
});

test("a theme with one look is the same everywhere", () => {
  expect(themeFor(classic, true)).toBe(classic);
  expect(themeFor(undefined, true)).toBeUndefined();
});

test("a theme given its own colours keeps them on a light page", () => {
  const mine = defineTheme(flagship, { colors: ["#ffc936", "#ff9c08", "#101a3a", "#ffffff"] });
  expect(themeFor(mine, true).colors).toEqual(mine.colors);
});

test("a theme changed in other ways keeps the light look, and can bring its own", () => {
  const renamed = defineTheme(flagship, { name: "mine", pack: { title: "Mine" } });
  expect(themeFor(renamed, true).colors).toEqual(LIGHT_COLORS);
  const own = defineTheme(flagship, { colors: ["#000", "#111", "#222", "#333"], light: { colors: ["#fff", "#eee", "#ddd", "#ccc"] } });
  expect(themeFor(own, true).colors).toEqual(["#fff", "#eee", "#ddd", "#ccc"]);
});
