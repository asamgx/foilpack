import { expect, test } from "@playwright/test";

test("a pack and a stage survive being hidden and shown again by React", async ({ page }) => {
  const said: string[] = [];
  page.on("pageerror", (e) => said.push(e.message));
  page.on("console", (m) => {
    if (m.location().url.endsWith("/favicon.ico")) return;
    if (m.type() === "error" || m.type() === "warning") said.push(m.text());
  });
  await page.goto("/activity.html");
  await page.waitForSelector(".the-stage canvas");
  await page.waitForTimeout(800);
  const state = () =>
    page.evaluate(() =>
      [".the-pack", ".the-stage"].map((sel) => {
        const host = document.querySelector(sel)!;
        const gl = host.querySelector("canvas")!.getContext("webgl2");
        return { open: host.hasAttribute("data-pk-open"), button: getComputedStyle(host.querySelector("button")!).display !== "none", live: !!gl && !gl.isContextLost() };
      }),
    );
  const hideAndShow = async () => {
    await page.click("#toggle");
    await expect(page.locator("#toggle")).toHaveText("Show the page");
    await page.click("#toggle");
    await expect(page.locator("#toggle")).toHaveText("Hide the page");
  };

  await hideAndShow();
  await expect.poll(state).toEqual([
    { open: false, button: true, live: true },
    { open: false, button: true, live: true },
  ]);

  for (const sel of [".the-pack", ".the-stage"]) {
    await page.locator(`${sel} button`).focus();
    await page.keyboard.press("Enter");
  }
  await expect(page.locator("#opens")).toHaveText("1");
  await expect(page.locator("#stage-opens")).toHaveText("1");
  await hideAndShow();
  await hideAndShow();
  await expect.poll(state).toEqual([
    { open: true, button: false, live: true },
    { open: true, button: false, live: true },
  ]);
  await expect(page.locator("#opens")).toHaveText("1");
  await expect(page.locator("#stage-opens")).toHaveText("1");
  expect(said).toEqual([]);
});
