import { expect, test } from "./setup";

// A pack that reports the ink colour it was drawn with: light ink on dark foil, or dark ink on pearl.
const inkOn = async (page: import("@playwright/test").Page, background: string, extra: Record<string, unknown> = {}) =>
  page.evaluate(
    async ([background, extra]) => {
      const host = T.host();
      host.style.background = background as string;
      let ink = "";
      window.pack = F.mountPack(host, { idle: false, ...(extra as object), design: { draw: (ctx, info) => ((ink = info.ink), ctx.fillRect(0, 0, 1, 1)) } });
      window.keep = host;
      await T.wait(400);
      return ink;
    },
    [background, extra] as const,
  );

const DARK_INK = "rgb(34, 33, 42)";

test("on a light page the default pack is light, with dark ink", async ({ page }) => {
  expect(await inkOn(page, "#f1ede4")).toBe(DARK_INK);
});

test("on a dark page the default pack is dark, with light ink", async ({ page }) => {
  expect(await inkOn(page, "#101015")).not.toBe(DARK_INK);
});

test("with no background set anywhere, the text colour tells the page", async ({ page }) => {
  await page.evaluate(() => {
    document.body.style.background = "none";
    document.body.style.color = "#f5f5f5";
  });
  expect(await inkOn(page, "transparent")).not.toBe(DARK_INK);
});

test("scheme fixes the look whatever the page", async ({ page }) => {
  expect(await inkOn(page, "#f1ede4", { scheme: "dark" })).not.toBe(DARK_INK);
  expect(await inkOn(page, "#101015", { scheme: "light" })).toBe(DARK_INK);
});

test("colours set by hand are never swapped", async ({ page }) => {
  const ink = await page.evaluate(async () => {
    const host = T.host();
    host.style.background = "#ffffff";
    let seen = "";
    F.mountPack(host, { idle: false, design: { ink: "#ff0000", draw: (ctx, info) => ((seen = info.ink), ctx.fillRect(0, 0, 1, 1)) } });
    await T.wait(400);
    return seen;
  });
  expect(ink).toBe("rgb(255, 0, 0)");
});

test("when the page switches theme, the pack follows", async ({ page }) => {
  expect(await inkOn(page, "transparent")).not.toBe(DARK_INK);
  const after = await page.evaluate(async () => {
    let ink = "";
    window.pack.update({ design: { draw: (ctx, info) => ((ink = info.ink), ctx.fillRect(0, 0, 1, 1)) } });
    document.body.style.background = "#f6f2e9";
    // Pages switch theme by changing a class or attribute on the root element.
    document.documentElement.classList.add("light");
    await T.wait(500);
    return ink;
  });
  expect(after).toBe(DARK_INK);
});

test("a stage's cards switch with the page too, without a remount", async ({ page, seen }) => {
  const r = await page.evaluate(async () => {
    const host = T.host(420, 560);
    host.style.background = "#101015";
    const grounds: string[] = [];
    const theme = F.defineTheme(F.flagship, { name: "probe", frame: (ctx, f) => (f.layer === "color" && grounds.push(f.colors[0]), ctx.fillRect(0, 0, 1, 1)) });
    const stage = F.mountStage(host, { theme, hidden: true, idle: false });
    stage.addCard({ content: { title: "One" } }).set({ inPack: 0 });
    await T.wait(500);
    host.style.background = "#f6f2e9";
    document.documentElement.classList.add("light");
    await T.wait(700);
    return { grounds: [...new Set(grounds)], canvases: host.querySelectorAll("canvas").length, live: T.live(host) };
  });
  expect(r.grounds).toHaveLength(2);
  expect(r.canvases).toBe(1);
  expect(r.live).toBe(true);
  expect(seen.errors()).toEqual([]);
});
