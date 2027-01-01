import { expect, test as base } from "@playwright/test";

const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        return kind === "webgl2" ? null : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
      } as typeof real;
    });
    await page.goto("/test.html");
    await page.waitForSelector("html[data-ready]", { state: "attached" });
    await use(page);
  },
});

test("without WebGL the pack falls back to a flat picture and still opens", async ({ page }) => {
  const webgl = await page.evaluate(() => F.mountPack(T.host(), T.record()).webgl);
  expect(webgl).toBe(false);
  await page.waitForTimeout(300);
  await page.locator("button").focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => T.events.includes("open"));
});

test("without WebGL a stage tells the page, and a card says so", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const said: boolean[] = [];
    const stage = F.mountStage(T.host(), { onContext: (ok) => said.push(ok) });
    const picture = await stage.addCard({ content: { title: "Flat" } }).toBlob();
    const card = F.mountCard(T.host());
    await T.wait(300);
    return { said, card: card.webgl, picture };
  });
  expect(r.said).toEqual([false]);
  expect(r.card).toBe(false);
  expect(r.picture).toBe(null);
});
