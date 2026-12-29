import { expect, test } from "./setup";

const framesAsked = (page: import("@playwright/test").Page, ms: number) =>
  page.evaluate(
    (ms) =>
      new Promise<number>((done) => {
        const real = window.requestAnimationFrame.bind(window);
        let asked = 0;
        window.requestAnimationFrame = (cb) => (asked++, real(cb));
        setTimeout(() => {
          window.requestAnimationFrame = real;
          done(asked);
        }, ms);
      }),
    ms,
  );

const still = {
  "a pack with idle motion and the hint off": () => void F.mountPack(T.host(), { idle: false, hint: false }),
  "a card with idle motion off": () => void F.mountCard(T.host(300, 420), { theme: F.flagship, content: { title: "Still" }, idle: false }),
  "a stage of loose cards with idle motion off": () => {
    const stage = F.mountStage(T.host(420, 560), { theme: F.flagship, hidden: true, idle: false });
    [0, 1, 2].forEach((i) => stage.addCard({ content: { title: `Card ${i}` } }).set({ x: (i - 1) * 0.4, inPack: 0, scale: 0.5 }, i));
  },
  "an opened pack whose wrapper has dropped away": () => {
    const pack = F.mountPack(T.host(), { idle: false, hint: false });
    pack.open();
  },
};

for (const [what, mount] of Object.entries(still)) {
  test(`${what} comes to rest and asks for no more frames`, async ({ page }) => {
    await page.evaluate(mount);
    await expect.poll(() => framesAsked(page, 800), { timeout: 20_000, intervals: [500] }).toBe(0);
  });
}

test("a pack that floats at rest draws about thirty times a second, not at the screen's rate", async ({ page }) => {
  await page.evaluate(() => void F.mountPack(T.host(), {}));
  await page.waitForTimeout(1500);
  const asked = await framesAsked(page, 2000);
  expect(asked).toBeGreaterThan(20);
  expect(asked).toBeLessThan(80);
});

test("a card with nothing on it does not restyle the page while it sways", async ({ page }) => {
  const writes = await page.evaluate(async () => {
    const host = T.host(300, 420);
    const card = F.mountCard(host, { theme: F.flagship, content: { title: "Bare" } });
    await T.wait(800);
    let count = 0;
    new MutationObserver((list) => (count += list.length)).observe(card.overlay, { attributes: true, attributeFilter: ["style"] });
    await T.wait(1200);
    return count;
  });
  expect(writes).toBe(0);
});
