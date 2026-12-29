import { expect, test } from "@playwright/test";

// The demo pages are the library used through React, in StrictMode, the way an app would.
const PAGES = ["/", "/card.html", "/styles.html", "/stage.html", "/film.html", "/tune.html"];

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
