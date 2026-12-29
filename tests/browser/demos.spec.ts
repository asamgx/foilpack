import { expect, test } from "@playwright/test";

// The demo pages are the library used through React, in StrictMode, the way an app would.
const PAGES = ["/", "/customize.html", "/card.html", "/styles.html", "/stage.html", "/film.html", "/tune.html"];

for (const url of PAGES) {
  test(`demo page ${url} loads with live canvases and no complaints`, async ({ page }) => {
    const said: string[] = [];
    page.on("pageerror", (e) => said.push(e.message));
    page.on("console", (m) => {
      if (m.location().url.endsWith("/favicon.ico")) return;
      if (m.type() === "error" || m.type() === "warning") said.push(m.text());
    });
    await page.goto(url);
    await page.waitForSelector("canvas");
    await page.waitForTimeout(1200);
    const canvases = await page.evaluate(() =>
      [...document.querySelectorAll("canvas")].map((c) => {
        const gl = c.getContext("webgl2");
        return !!gl && !gl.isContextLost() && c.width > 1;
      }),
    );
    expect(canvases.length).toBeGreaterThan(0);
    expect(canvases.every(Boolean)).toBe(true);
    expect(said).toEqual([]);
  });
}

test("the customization demo takes every slider to both ends and runs every example without complaint", async ({ page }) => {
  const said: string[] = [];
  page.on("pageerror", (e) => said.push(e.message));
  page.on("console", (m) => {
    if (m.location().url.endsWith("/favicon.ico")) return;
    if (m.type() === "error" || m.type() === "warning") said.push(m.text());
  });
  await page.goto("/customize.html");
  await page.waitForSelector("canvas");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  const sliders = page.locator('input[type="range"]');
  const count = await sliders.count();
  expect(count).toBeGreaterThan(40);
  for (let i = 0; i < count; i++) {
    const [min, max] = await sliders.nth(i).evaluate((e: HTMLInputElement) => [e.min, e.max]);
    await sliders.nth(i).fill(max);
    await sliders.nth(i).fill(min);
  }
  await page.getByRole("button", { name: "Reset all" }).click();
  for (const name of ["Own ground", "Own printing", "Own card theme", "Own card faces", "Own move"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.waitForTimeout(300);
  }
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await page.waitForFunction(() => document.querySelector("[data-pk-open]") !== null);
  await page.getByRole("button", { name: "Run the move" }).click();
  await page.waitForTimeout(1500);
  const live = await page.evaluate(() => {
    const gl = document.querySelector("canvas")!.getContext("webgl2");
    return !!gl && !gl.isContextLost();
  });
  expect(live).toBe(true);
  // The settings are written out as code a person could paste.
  await expect(page.locator("pre").last()).toContainText("<Stage");
  expect(said).toEqual([]);
});
