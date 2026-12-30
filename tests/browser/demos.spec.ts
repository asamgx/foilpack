import { expect, test } from "@playwright/test";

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
      [...document.querySelectorAll<HTMLCanvasElement>("canvas:not(.style canvas)")].map((c) => {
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
    if (await sliders.nth(i).isDisabled()) continue;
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
  await expect(page.locator("pre").last()).toContainText("<Stage");
  expect(said).toEqual([]);
});

test("the customization demo greys out what the chosen style does not print, and says why", async ({ page }) => {
  await page.goto("/customize.html");
  await page.waitForSelector("canvas");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  const title = page.locator('[id="words.title"]');
  const note = page.locator('[id="words.note"]');
  const ground = page.locator('[id="colors.0"]');

  await expect(title).toBeEnabled();
  await expect(ground).toBeEnabled();
  await expect(note).toBeDisabled();
  await expect(page.locator('[id="words.note-why"]')).toContainText("Ticket");

  await page.getByRole("button", { name: "Ticket", exact: true }).click();
  await expect(note).toBeEnabled();
  await expect(title).toBeEnabled();
  await expect(page.locator('[id="layout.title.x"]')).toBeDisabled();

  await page.getByRole("button", { name: "WTFSIW noir", exact: true }).click();
  await expect(title).toBeDisabled();
  await expect(ground).toBeDisabled();
  await expect(page.locator('[id="words.title-why"]')).toContainText("printed by one function");
  await expect(page.locator('[id="tear.ragged"]')).toBeEnabled();

  await page.getByRole("button", { name: "Flagship", exact: true }).click();
  await page.getByRole("button", { name: "None of it", exact: true }).click();
  await expect(title).toBeDisabled();
  await expect(page.locator('[id="words.title-why"]')).toContainText("turned off under Layout");
  await expect(ground).toBeEnabled();
});

test("the customization demo opens a design from its address and keeps the address up to date", async ({ page }) => {
  await page.goto("/customize.html#look=Ticket&page=light&words.title=Hello+there&words.edition='2031&finish.metal=0.25");
  await page.waitForSelector("canvas");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  await expect(page.getByRole("button", { name: "Ticket", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Light page", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[id="words.title"]')).toHaveValue("Hello there");
  await expect(page.locator('[id="words.edition"]')).toHaveValue("2031");
  await expect(page.locator('[id="finish.metal"]')).toHaveValue("0.25");
  await expect(page.locator("pre").last()).toContainText('title: "Hello there"');

  await page.locator('[id="tear.ragged"]').fill("1.5");
  await page.getByRole("button", { name: "Classic", exact: true }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toContain("tear.ragged=1.5");
  await expect.poll(() => page.evaluate(() => location.hash)).toContain("look=Classic");

  await page.reload();
  await page.waitForSelector("canvas");
  await expect(page.getByRole("button", { name: "Classic", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  await expect(page.locator('[id="tear.ragged"]')).toHaveValue("1.5");

  await page.getByRole("button", { name: "Reset all" }).click();
  await page.getByRole("button", { name: "Flagship", exact: true }).click();
  await page.getByRole("button", { name: "Dark page", exact: true }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe("");
});

test("the customization demo shows the pack and a chosen card large, beside the controls when there is room", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/customize.html");
    await page.waitForSelector("canvas");
    const stage = (await page.locator(".view").boundingBox())!;
    const panel = (await page.locator(".panel").boundingBox())!;
    if (width > 900) {
      expect(stage.height).toBeGreaterThan(height * 0.8);
      expect(panel.x).toBeGreaterThanOrEqual(stage.x + stage.width);
    } else expect(panel.y).toBeGreaterThanOrEqual(stage.y + stage.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByRole("button", { name: "Open", exact: true }).click();
    const card = page.locator(".tap").nth(2);
    await page.waitForFunction(() => document.querySelector("[data-pk-open]") !== null);
    await expect(card).toBeVisible();
    await card.evaluate((b: HTMLButtonElement) => b.click());
    await expect.poll(async () => (await card.boundingBox())!.width).toBeGreaterThan(width > 900 ? 330 : 220);
    await expect.poll(async () => (await card.boundingBox())!.height).toBeLessThan(stage.height);
  }
});

test("the customization demo keeps the first keyboard edit when the edit also moves the stage", async ({ page }) => {
  for (const [id, key, want] of [["card.title", "X", "First LightX"], ["tear.ragged", "ArrowRight", "1.01"]]) {
    await page.goto("about:blank");
    await page.goto("/customize.html");
    await page.waitForSelector("canvas");
    await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
    const field = page.locator(`[id="${id}"]`);
    await field.focus();
    if (id === "card.title") await field.evaluate((e: HTMLInputElement) => e.setSelectionRange(e.value.length, e.value.length));
    await page.keyboard.press(key);
    await expect.poll(() => page.evaluate(() => location.hash)).toContain(id);
    await expect(field).toHaveValue(want);
  }
});

test("the customization demo opens a sealed pack before it lays the cards out, and says how to start", async ({ page }) => {
  await page.goto("/customize.html");
  await page.waitForSelector("canvas");
  const said = page.locator("[aria-live]").first();
  await expect(said).toHaveText("Tear the pack along its top, or tap it.");
  await page.waitForTimeout(300);
  await expect(said).toHaveText("Tear the pack along its top, or tap it.");
  for (const name of ["Grid", "Turn all"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.waitForFunction(() => document.querySelector("[data-pk-open]") !== null);
    await expect(said).toContainText("Open. Tap a card");
    await expect(page.locator(".tap").first()).toBeVisible();
    await page.getByRole("button", { name: "Seal again", exact: true }).click();
    await expect(said).toContainText("Sealed again.");
    await page.waitForFunction(() => document.querySelector("[data-pk-open]") === null);
  }
});

test("the customization demo shows a different picture for every style, and folds the fine settings away", async ({ page }) => {
  await page.goto("/customize.html#tear.ragged=1.5&words.title=Hello");
  await page.waitForSelector("canvas");
  await expect(page.locator(".fine > summary")).toContainText("1 changed");
  await expect(page.locator('[id="tear.ragged"]')).toBeHidden();
  const same = await page.locator(".style").evaluateAll((all) => {
    const seen = new Map<string, string>();
    const twins: string[] = [];
    for (const b of all) {
      const picture = b.querySelector("canvas")!.toDataURL();
      const twin = seen.get(picture);
      if (twin) twins.push(`${twin} = ${b.textContent}`);
      seen.set(picture, b.textContent!);
    }
    return twins;
  });
  expect(same).toEqual(["Default = Flagship"]);
});
