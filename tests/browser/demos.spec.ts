import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { settled } from "./settled";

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
      [...document.querySelectorAll<HTMLCanvasElement>("canvas:not(.list canvas, .settings canvas)")].map((c) => {
        const gl = c.getContext("webgl2");
        return !!gl && !gl.isContextLost() && c.width > 1;
      }),
    );
    expect(canvases.length).toBeGreaterThan(0);
    expect(canvases.every(Boolean)).toBe(true);
    expect(said).toEqual([]);
  });
}

const PACK_PARTS = ["Style", "Words", "Colours", "Logo and picture", "Foil", "Tear", "Shape", "Motion", "Light", "Backdrop", "All cards"];
const settings = (page: Page) => page.getByRole("region", { name: "Settings" });

async function start(page: Page, address = "#look=Flagship") {
  await page.goto("about:blank");
  await page.goto(`/customize.html${address}`);
  await page.waitForSelector("canvas");
}
async function part(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Parts of the design" }).getByRole("button", { name: new RegExp(`^${name}`) }).click();
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
}
const style = (page: Page, name: string) => settings(page).getByRole("button", { name, exact: true }).click();
const code = async (page: Page) => {
  await page.getByRole("button", { name: "Get the code" }).locator("visible=true").click();
  return settings(page).locator("pre");
};
const opened = (page: Page) => page.waitForFunction(() => document.querySelector("[data-pk-open]") !== null);

test("the playground takes every slider to both ends and runs every example without complaint", async ({ page }) => {
  const said: string[] = [];
  page.on("pageerror", (e) => said.push(e.message));
  page.on("console", (m) => {
    if (m.location().url.endsWith("/favicon.ico")) return;
    if (m.type() === "error" || m.type() === "warning") said.push(m.text());
  });
  await start(page);
  let moved = 0;
  for (const name of PACK_PARTS) {
    await part(page, name);
    const sliders = settings(page).locator('input[type="range"]');
    for (let i = 0; i < (await sliders.count()); i++) {
      if (await sliders.nth(i).isDisabled()) continue;
      const [min, max] = await sliders.nth(i).evaluate((e: HTMLInputElement) => [e.min, e.max]);
      await sliders.nth(i).fill(max);
      await sliders.nth(i).fill(min);
      moved++;
    }
  }
  expect(moved).toBeGreaterThan(40);
  await page.getByRole("button", { name: "Reset all" }).click();
  await part(page, "Code examples");
  for (const name of ["Own ground", "Own printing", "Own card theme", "Own card faces", "Own move"]) {
    await settings(page).getByRole("button", { name, exact: true }).click();
    await page.waitForTimeout(300);
  }
  await page.getByRole("button", { name: "Run the move" }).click();
  await opened(page);
  await page.waitForTimeout(1500);
  const live = await page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>(".view canvas")!.getContext("webgl2");
    return !!gl && !gl.isContextLost();
  });
  expect(live).toBe(true);
  await expect(await code(page)).toContainText("<Stage");
  expect(said).toEqual([]);
});

test("the playground greys out what the chosen style does not print, and says why", async ({ page }) => {
  await start(page);
  const title = page.locator('[id="words.title"]');
  const note = page.locator('[id="words.note"]');
  const ground = page.locator('[id="colors.0"]');
  const choose = async (name: string) => {
    await part(page, "Style");
    await style(page, name);
  };
  await part(page, "Colours");
  await expect(ground).toBeEnabled();
  await part(page, "Words");
  await expect(title).toBeEnabled();
  await expect(note).toBeDisabled();
  await expect(page.locator('[id="words.note-why"]')).toContainText("Ticket");
  await expect(page.locator(".spot")).toHaveCount(5);

  await choose("Ticket");
  await part(page, "Words");
  await expect(note).toBeEnabled();
  await expect(title).toBeEnabled();
  await expect(page.locator('[id="layout.title.x"]')).toBeDisabled();
  await expect(page.locator(".spot")).toHaveCount(0);

  await choose("WTFSIW noir");
  await part(page, "Colours");
  await expect(ground).toBeDisabled();
  await part(page, "Words");
  await expect(title).toBeDisabled();
  await expect(page.locator('[id="words.title-why"]')).toContainText("printed by one function");
  await part(page, "Tear");
  await expect(page.locator('[id="tear.ragged"]')).toBeEnabled();

  await choose("Flagship");
  await part(page, "Words");
  await settings(page).getByRole("button", { name: "None of it", exact: true }).click();
  await expect(title).toBeDisabled();
  await expect(page.locator('[id="words.title-why"]')).toContainText("turned off under Layout");
  await part(page, "Colours");
  await expect(ground).toBeEnabled();
});

test("the playground opens a design from its address and keeps the address up to date", async ({ page }) => {
  await start(page, "#look=Ticket&page=light&words.title=Hello+there&words.edition='2031&finish.metal=0.25");
  const hash = () => page.evaluate(() => location.hash);
  await expect(settings(page).getByRole("button", { name: "Ticket", exact: true })).toHaveAttribute("aria-pressed", "true");
  await part(page, "Backdrop");
  await expect(settings(page).getByRole("button", { name: "White" })).toHaveAttribute("aria-pressed", "true");
  await part(page, "Words");
  await expect(page.locator('[id="words.title"]')).toHaveValue("Hello there");
  await expect(page.locator('[id="words.edition"]')).toHaveValue("2031");
  await part(page, "Foil");
  await expect(page.locator('[id="finish.metal"]')).toHaveValue("0.25");
  await expect(await code(page)).toContainText('title: "Hello there"');

  await part(page, "Tear");
  await page.locator('[id="tear.ragged"]').fill("1.5");
  await expect(await code(page)).not.toContainText("open=");
  await part(page, "Style");
  await style(page, "Classic");
  await expect.poll(hash).toContain("tear.ragged=1.5");
  await expect.poll(hash).toContain("look=Classic");

  await page.reload();
  await page.waitForSelector("canvas");
  await expect(settings(page).getByRole("button", { name: "Classic", exact: true })).toHaveAttribute("aria-pressed", "true");
  await part(page, "Tear");
  await expect(page.locator('[id="tear.ragged"]')).toHaveValue("1.5");

  await page.getByRole("button", { name: "Reset all" }).click();
  await part(page, "Style");
  await style(page, "Flagship");
  await part(page, "Backdrop");
  await settings(page).getByRole("button", { name: "Slate blue" }).click();
  await expect.poll(hash).toBe("#look=Flagship");
  await part(page, "Style");
  await style(page, "Tidehorn");
  await expect.poll(hash).toBe("");
});

test("the playground shows the pack and a chosen card large, beside the settings when there is room", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await start(page);
    const stage = (await page.locator(".view").boundingBox())!;
    const panel = (await settings(page).boundingBox())!;
    if (width > 900) {
      expect(stage.height).toBe(height);
      expect(panel.x).toBeGreaterThanOrEqual(stage.x + stage.width);
    } else {
      expect(stage.height).toBeGreaterThan(height * 0.5);
      expect(panel.y).toBeGreaterThanOrEqual(stage.y + stage.height);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await part(page, "Summit");
    await opened(page);
    const card = page.locator(".tap").nth(2);
    await expect(card).toBeVisible();
    await expect.poll(async () => (await card.boundingBox())!.width).toBeGreaterThan(width > 900 ? 330 : 220);
    await expect.poll(async () => (await card.boundingBox())!.height).toBeLessThan(stage.height);
  }
});

test("the playground keeps the first keyboard edit when the edit also moves the stage", async ({ page }) => {
  for (const [name, id, want] of [["All cards", "card.bend", "1.01"], ["Tear", "tear.ragged", "1.01"]]) {
    await start(page);
    await part(page, name);
    await page.getByRole("button", { name: "Sealed", exact: true }).click();
    const field = page.locator(`[id="${id}"]`);
    await field.focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => page.evaluate(() => location.hash)).toContain(id);
    expect(Number(await field.inputValue())).toBeCloseTo(Number(want), 1);
  }
});

test("the playground opens a sealed pack before it lays the cards out, and says how to start", async ({ page }) => {
  await start(page);
  const said = page.locator("[aria-live]").first();
  await expect(said).toHaveText("Tear the pack along its top, or tap it.");
  const time = page.getByRole("group", { name: "The opening, step by step" });
  for (const name of ["Cards out", "One card"]) {
    await time.getByRole("button", { name }).click();
    await opened(page);
    await expect(time.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".tap").first()).toBeVisible();
    await time.getByRole("button", { name: "Sealed" }).click();
    await page.waitForFunction(() => document.querySelector("[data-pk-open]") === null);
    await expect(said).toHaveText("Tear the pack along its top, or tap it.");
  }
  await page.locator("#tearing").fill("0.5");
  await expect(said).toHaveText("Held where you left it.");
  await page.locator("#tearing").fill("0.95");
  await opened(page);
});

test("the playground edits each card by itself and shows it in the list", async ({ page }) => {
  await start(page);
  await part(page, "Night Shift");
  await page.locator('[id="cards.1.title"]').fill("Late Train");
  await settings(page).getByRole("button", { name: "Legendary", exact: true }).click();
  await settings(page).getByRole("button", { name: "Dusk" }).click();
  const list = page.getByRole("navigation", { name: "Parts of the design" });
  await expect(list.getByRole("button", { name: /^Late Train/ })).toBeVisible();
  await expect(list.getByRole("button", { name: /^First Light/ })).toBeVisible();
  await expect(page.locator(".tap").nth(1)).toHaveAttribute("aria-label", "Late Train");
  const hash = await page.evaluate(() => new Promise<string>((r) => setTimeout(() => r(location.hash), 500)));
  expect(hash).toBe("#look=Flagship&cards.1.title=Late+Train&cards.1.rarity=legendary&cards.1.art=Dusk");
  await expect
    .poll(() => page.locator(".deck canvas").evaluateAll((all) => new Set(all.map((c) => (c as HTMLCanvasElement).toDataURL().length > 6000)).size === 1 && all.length))
    .toBe(5);
});

test("clicking a word on the flat print goes to its field", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) <= 900, "the print is left out on a narrow screen");
  await start(page);
  await part(page, "Words");
  await page.getByRole("button", { name: "Edit the small print" }).click();
  await expect(page.locator('[id="words.smallPrint"]')).toBeFocused();
});

test("the playground shows a different picture for every style, and opens the fine settings a link has changed", async ({ page }) => {
  await start(page, "#creases.ribs=1.5&words.title=Hello");
  const same = () => page.locator(".style").evaluateAll((all) => {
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
  await expect.poll(same).toEqual(["Default = Flagship"]);
  await page.getByRole("navigation", { name: "Parts of the design" }).getByRole("button", { name: /^Foil/ }).click();
  await expect(page.locator('[id="creases.ribs"]')).toBeVisible();
  await expect(page.locator('[id="finish.metal"]')).toBeHidden();
});

test("a card brought forward turns over when tapped, and turns back when tapped again", async ({ page }) => {
  test.slow();
  await start(page);
  await part(page, "Summit");
  await opened(page);
  const card = page.locator(".tap").nth(2);
  const turned = () => card.evaluate((e) => Math.cos(Number(/rotateY\(([-\d.]+)rad/.exec(e.parentElement!.style.transform)![1])));
  await expect(page.getByRole("button", { name: "One card" })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await settled(card)).scale, { timeout: 120000 }).toBeGreaterThan(0.8);
  // why: the card sways for as long as it is in front, and a plain click waits for it to stand still.
  await card.click({ force: true });
  await expect.poll(turned).toBeLessThan(-0.9);
  await card.click({ force: true });
  await expect.poll(turned).toBeGreaterThan(0.9);
});

test("undo and redo go through every kind of change, by button and by keyboard", async ({ page }) => {
  await start(page);
  const back = page.getByRole("button", { name: "Undo", exact: true });
  const again = page.getByRole("button", { name: "Redo", exact: true });
  const hash = () => page.evaluate(() => location.hash);
  await expect(back).toBeDisabled();
  await expect(again).toBeDisabled();
  await style(page, "Paper");
  await part(page, "Backdrop");
  await settings(page).getByRole("button", { name: "Moss" }).click();
  await part(page, "Words");
  const title = page.locator('[id="words.title"]');
  await title.selectText();
  await title.pressSequentially("Hey");
  await expect.poll(hash).toBe("#look=Paper&page=moss&words.title=Hey");
  await page.getByRole("button", { name: "Reset all" }).click();
  await expect(title).toHaveValue("Unwrapped");

  await back.click();
  await expect(title).toHaveValue("Hey");
  await title.press("Control+z");
  await expect(title).toHaveValue("Unwrapped");
  await expect.poll(hash).toBe("#look=Paper&page=moss");
  await page.keyboard.press("Control+z");
  await expect.poll(hash).toBe("#look=Paper");
  await back.click();
  await expect.poll(hash).toBe("#look=Flagship");
  await expect(back).toBeDisabled();

  await again.click();
  await page.keyboard.press("Control+Shift+z");
  await page.keyboard.press("Control+y");
  await expect.poll(hash).toBe("#look=Paper&page=moss&words.title=Hey");
});

test("undo brings back the picture that was chosen before", async ({ page }) => {
  await start(page);
  await part(page, "Logo and picture");
  const choose = (color: string) =>
    settings(page).locator('input[accept="image/*"]').setInputFiles({ name: `${color}.svg`, mimeType: "image/svg+xml", buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="50" height="80"><rect width="50" height="80" fill="${color}"/></svg>`) });
  const back = page.getByRole("button", { name: "Undo", exact: true });
  await choose("red");
  const own = settings(page).getByRole("button", { name: "Your picture" });
  await expect(own).toHaveAttribute("aria-pressed", "true");
  await part(page, "Words");
  const middle = () => page.locator(".print canvas").evaluate((c: HTMLCanvasElement) => [...c.getContext("2d")!.getImageData(c.width / 2, c.height * 0.15, 1, 1).data].slice(0, 3));
  const wide = (page.viewportSize()?.width ?? 0) > 900;
  if (wide) await expect.poll(async () => (await middle())[0]).toBeGreaterThan(80);
  await part(page, "Logo and picture");
  await choose("blue");
  await part(page, "Words");
  if (wide) await expect.poll(async () => (await middle())[2]).toBeGreaterThan(80);
  await back.click();
  if (wide) await expect.poll(async () => (await middle())[0]).toBeGreaterThan(80);
  await part(page, "Logo and picture");
  await expect(own).toHaveAttribute("aria-pressed", "true");
  await back.click();
  await expect(own).toHaveCount(0);
});

test("a design saved by name is there after a reload, with a picture from the device, and can be deleted", async ({ page }) => {
  await start(page, "#look=Paper&words.title=Mine");
  await part(page, "Logo and picture");
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="50" height="80"><rect width="50" height="80" fill="red"/></svg>';
  await settings(page).locator('input[accept="image/*"]').setInputFiles({ name: "red.svg", mimeType: "image/svg+xml", buffer: Buffer.from(svg) });
  await part(page, "Saved designs");
  const status = settings(page).getByRole("status");
  await settings(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(status).toContainText("name first");
  await page.locator("#save-as").fill("Red one");
  await settings(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(status).toHaveText('"Red one" saved.');
  await expect(settings(page).getByRole("button", { name: "Replace" })).toBeVisible();

  await start(page);
  await part(page, "Saved designs");
  await settings(page).getByRole("button", { name: "Open Red one" }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe("#look=Paper&words.title=Mine");
  await part(page, "Logo and picture");
  await expect(settings(page).getByRole("button", { name: "Your picture" })).toHaveAttribute("aria-pressed", "true");
  await part(page, "Words");
  const red = () => page.locator(".print canvas").evaluate((c: HTMLCanvasElement) => [...c.getContext("2d")!.getImageData(c.width / 2, c.height * 0.15, 1, 1).data]);
  if (page.viewportSize()!.width > 900) await expect.poll(async () => { const [r, g] = await red(); return r - g; }).toBeGreaterThan(60);

  await part(page, "Saved designs");
  await settings(page).getByRole("button", { name: "Delete Red one" }).click();
  await settings(page).getByRole("button", { name: "Really delete Red one" }).click();
  await expect(status).toHaveText('"Red one" deleted.');
  await expect(settings(page).getByRole("button", { name: "Open Red one" })).toHaveCount(0);
});

test("a browser that keeps nothing is told where else a design can be saved", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, "indexedDB", { value: { open: () => { throw new Error("no"); } } }));
  await start(page);
  await part(page, "Saved designs");
  await expect(settings(page).getByRole("status")).toContainText("Save a design file");
});

test("a first visit opens on Tidehorn, whose cards change printing with their rarity and keep their words editable", async ({ page }) => {
  await start(page, "");
  await expect(page.locator(".tap")).toHaveCount(4);
  const thumb = () => page.locator(".deck canvas").first().evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await expect.poll(async () => (await thumb()).length).toBeGreaterThan(20000);
  const before = await thumb();
  await page.locator(".deck button").nth(1).click();
  await settings(page).getByRole("button", { name: "Legendary", exact: true }).click();
  await expect.poll(thumb).not.toBe(before);
  await page.locator('[id="cards.0.title"]').fill("Brinehorn");
  await expect(page.locator(".tap").first()).toHaveAttribute("aria-label", "Brinehorn");
  await expect.poll(() => page.evaluate(() => location.hash)).toBe("#look=Tidehorn&cards.0.rarity=legendary&cards.0.title=Brinehorn");
  await settings(page).getByRole("button", { name: "Dusk" }).click();
  await settings(page).getByRole("button", { name: "Tidehorn's own" }).click();
  await expect.poll(() => page.evaluate(() => location.hash)).not.toContain("art=");
});

test("a football card stays without a picture until it is given one, and its text picks its club", async ({ page }) => {
  await start(page, "#look=Eleven");
  await expect(page.locator(".tap")).toHaveCount(4);
  await page.locator(".deck button").nth(1).click();
  await expect(settings(page).getByRole("button", { name: "None", exact: true })).toHaveAttribute("aria-pressed", "true");
  const thumb = () => page.locator(".deck canvas").first().evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const before = await thumb();
  await page.locator('[id="cards.0.text"]').fill("Sol Meridian");
  await expect.poll(thumb).not.toBe(before);
});

test("the text for an AI holds the code, the design's address and the files it needs", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => void ((window as unknown as { kept: string }).kept = text) } }));
  await start(page, "#look=Tidehorn&words.title=Mine");
  await page.getByRole("button", { name: "Get the code" }).locator("visible=true").click();
  const code = (await settings(page).locator("pre").textContent())!;
  await settings(page).getByRole("button", { name: "Copy for an AI" }).click();
  await expect(settings(page).getByRole("button", { name: "Copied" })).toBeVisible();
  const text = await page.evaluate(() => (window as unknown as { kept: string }).kept);
  expect(text).toContain(code.trimEnd());
  expect(text).toContain("https://foilpack.andrewsam.xyz/playground/#look=Tidehorn&words.title=Mine");
  expect(text).toContain("/designs/tidehorn/tidehorn.webp");
  expect(text).not.toContain("localhost");
});

test("the football pack opens with a walkout for its best card, and a tap skips it", async ({ page }) => {
  test.slow();
  await start(page, "#look=Eleven");
  const said = page.locator(".said");
  await page.getByRole("button", { name: "Open the pack" }).press("Enter");
  await expect(said).toHaveText("Tap to skip ahead.", { timeout: 20000 });
  await expect(page.locator("[data-walkout]")).toBeAttached({ timeout: 60000 });
  await page.locator(".view").click({ position: { x: 20, y: 200 } });
  await expect(said).toContainText("Open. Tap a card", { timeout: 20000 });
  await expect(page.locator("[data-walkout]")).toHaveCount(0);
  await page.locator(".deck button").nth(2).click();
  await expect(said).toContainText("Ilsa Brandvold");
});

test("sealing the pack in the middle of its opening ends the show, and it can play again", async ({ page }) => {
  test.slow();
  await start(page, "#look=Eleven&opening=One+at+a+time");
  const said = page.locator(".said");
  await part(page, "Motion");
  await settings(page).getByRole("button", { name: "Play the opening" }).click();
  await expect(said).toHaveText("Tap to skip ahead.", { timeout: 20000 });
  await page.getByRole("button", { name: "Sealed", exact: true }).click();
  await expect(said).toContainText("Tear the pack");
  await expect(page.getByRole("button", { name: "Open the pack" })).toBeVisible();
  await settings(page).getByRole("button", { name: "Play the opening" }).click();
  await expect(said).toHaveText("Tap to skip ahead.", { timeout: 20000 });
  await page.getByRole("button", { name: "Cards out" }).click();
  await expect(said).toContainText("Open. Tap a card", { timeout: 20000 });
});

test("with reduced motion the walkout fades its clues in place, moves nothing and still ends", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start(page, "#look=Eleven");
  await page.getByRole("button", { name: "Open the pack" }).press("Enter");
  const layer = page.locator("[data-walkout]");
  await expect(layer).toBeAttached({ timeout: 60000 });
  const moved = await layer.evaluate(async (l) => {
    const seen = new Set<string>();
    while (l.isConnected) {
      for (const e of [l, ...l.children]) seen.add(getComputedStyle(e).transform);
      await new Promise((r) => requestAnimationFrame(r));
    }
    return [...seen].filter((t) => t && t !== "none");
  });
  expect(moved).toEqual([]);
  await expect(page.locator(".said")).toContainText("Open. Tap a card", { timeout: 30000 });
});

for (const [what, card, field, value] of [["number", 1, "number", "300 days"], ["facts", 0, "facts.1", "400"]] as const)
  test(`a year-in-review card draws its chart from the ${what} you type`, async ({ page }) => {
    await start(page, "#look=Orbit");
    await expect(page.locator(".tap")).toHaveCount(5);
    const thumb = () => page.locator(".deck canvas").nth(card).evaluate((c: HTMLCanvasElement) => [...c.getContext("2d")!.getImageData(0, 0, c.width, Math.floor(c.height * 0.6)).data].join());
    await page.locator(".deck button").nth(card + 1).click();
    if (what === "facts") await page.getByText("Facts", { exact: true }).click();
    const before = await thumb();
    await page.locator(`[id="cards.${card}.${field}"]`).fill(value);
    await expect.poll(async () => (await thumb()) === before).toBe(false);
  });

test("the playground leads back to the site, its docs and the repository", async ({ page }) => {
  await start(page);
  const home = "https://foilpack.andrewsam.xyz/";
  const wide = page.viewportSize()!.width > 900;
  const mark = page.getByRole("link", { name: wide ? "foilpack" : "foilpack home", exact: true });
  await expect(mark).toBeVisible();
  await expect(mark).toHaveAttribute("href", home);
  for (const [name, href] of [["Docs", `${home}guide/getting-started`], ["GitHub", "https://github.com/asamgx/foilpack"]]) {
    const link = page.getByRole("link", { name, exact: true });
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
  }
});

test("the links and buttons at the top never cover each other or leave their bar, at any width", async ({ page }) => {
  await start(page);
  for (const width of [320, 390, 700, 901, 1000, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const crossed = await page.evaluate(() => {
      const seen = (q: string) => [...document.querySelectorAll<HTMLElement>(q)].filter((e) => e.offsetParent).map((e) => ({ q: e.textContent || q, box: e.getBoundingClientRect() }));
      const top = seen(".mid > .home, .back button, .actions.over button");
      const out = top.flatMap((a, i) => top.slice(i + 1).filter((b) => a.box.left < b.box.right && b.box.left < a.box.right && a.box.top < b.box.bottom && b.box.top < a.box.bottom).map((b) => `${a.q} over ${b.q}`));
      const list = document.querySelector(".list")!;
      if (innerWidth > 900 && list.scrollWidth > list.clientWidth) out.push("the list is wider than its column");
      return out;
    });
    expect(crossed, `at ${width} pixels`).toEqual([]);
  }
});

test("on a short phone the buttons leave the cards uncovered, however they are laid out", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 390, height: 664 });
  await start(page, "#look=Orbit");
  await page.getByRole("button", { name: "Cards out" }).click();
  await opened(page);
  await expect(page.locator(".tap")).toHaveCount(5);
  for (const how of ["Fan", "Wide fan", "Grid"]) {
    await page.getByRole("button", { name: how, exact: true }).click();
    await settled(page.locator(".tap").last());
    const room = () => page.evaluate(() => document.querySelector(".moves")!.getBoundingClientRect().top - Math.max(...[...document.querySelectorAll(".tap")].map((t) => t.getBoundingClientRect().bottom)));
    await expect.poll(room, { message: how }).toBeGreaterThan(-1);
  }
});

const DISC = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#123"/><path fill="#fff" d="M36 84V36h48v48z"/></svg>';
const STRIPES = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="500">${["red", "lime", "blue", "yellow", "aqua"].map((c, i) => `<rect x="${i * 200}" width="200" height="500" fill="${c}"/>`).join("")}</svg>`;
const fromDevice = (text: string) => ({ name: "own.svg", mimeType: "image/svg+xml", buffer: Buffer.from(text) });

for (const look of ["Flagship", "Orbit"])
  test(`your own SVG logo goes on the pack of ${look}, into the code, and is kept with a saved design`, async ({ page }) => {
    await start(page, `#look=${look}`);
    await part(page, "Logo and picture");
    const choose = settings(page).locator('input[accept*="svg"]');
    const own = settings(page).getByRole("button", { name: "Your logo" });
    await choose.setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("not an svg") });
    await expect(page.locator(".choose [role=status]").first()).toContainText("SVG file");
    await expect(own).toHaveCount(0);
    await choose.setInputFiles(fromDevice(DISC));
    await expect(own).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".choose [role=status]").first()).toHaveText("");
    expect(await page.evaluate(() => location.hash)).not.toContain("logo");
    await page.getByRole("button", { name: "Get the code" }).locator("visible=true").click();
    await expect(page.locator(".settings pre")).toContainText("path: logoPath");

    await part(page, "Saved designs");
    await page.locator("#save-as").fill("With a logo");
    await settings(page).getByRole("button", { name: "Save", exact: true }).click();
    await expect(settings(page).getByRole("status")).toContainText("saved");
    await start(page);
    await part(page, "Saved designs");
    await settings(page).getByRole("button", { name: "Open With a logo" }).click();
    await part(page, "Logo and picture");
    await expect(own).toHaveAttribute("aria-pressed", "true");
  });

test("your own picture can be dragged and zoomed, and is saved as it was placed", async ({ page }) => {
  await start(page, "#look=Classic");
  await page.locator(".deck button").nth(1).click();
  await settings(page).locator('input[accept="image/*"]').setInputFiles(fromDevice(STRIPES));
  const shown = page.locator(".placing canvas");
  await shown.scrollIntoViewIfNeeded();
  const middle = () => shown.evaluate((c: HTMLCanvasElement) => [...c.getContext("2d")!.getImageData(c.width / 2, c.height / 2, 1, 1).data].slice(0, 3).join());
  await expect.poll(middle).toBe("0,0,255");
  await page.locator('[id="cards.0.art.zoom"]').fill("3");
  await shown.scrollIntoViewIfNeeded();
  const box = (await shown.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 100, box.y + 30, { steps: 4 });
  await page.mouse.move(box.x + 1200, box.y + 30, { steps: 4 });
  await page.mouse.up();
  await expect.poll(middle).toBe("255,0,0");
  expect(await page.evaluate(() => location.hash)).not.toContain("art");

  await page.getByRole("button", { name: "Get the code" }).locator("visible=true").click();
  await expect(page.locator(".settings pre")).toContainText('art: "/your-picture-1.jpg"');
  const saving = page.waitForEvent("download");
  await settings(page).getByRole("button", { name: "Save your-picture-1.jpg" }).click();
  const file = readFileSync((await (await saving).path())!);
  const seen = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/jpeg;base64,${data}`;
    await img.decode();
    const ctx = Object.assign(document.createElement("canvas"), { width: 10, height: 10 }).getContext("2d")!;
    ctx.drawImage(img, 0, 0, 10, 10);
    return [...ctx.getImageData(4, 5, 1, 1).data];
  }, file.toString("base64"));
  expect(seen[0]).toBeGreaterThan(200);
  expect(seen[1] + seen[2]).toBeLessThan(80);
});

test("your own picture on a ready-made pack does not keep the foil made for the picture it replaces", async ({ page }) => {
  await start(page, "#look=Tidehorn");
  await part(page, "Logo and picture");
  await page.getByRole("button", { name: "Get the code" }).locator("visible=true").click();
  await expect(page.locator(".settings pre")).toContainText("artMask");
  const before = (await page.locator(".settings pre").textContent())!.split("artMask").length;
  await part(page, "Logo and picture");
  await settings(page).locator('input[accept="image/*"]').setInputFiles(fromDevice(STRIPES));
  await page.getByRole("button", { name: "Get the code" }).locator("visible=true").click();
  await expect.poll(async () => (await page.locator(".settings pre").textContent())!.split("artMask").length).toBe(before - 1);
});

test("moving your own picture moves it on the pack too, not only in the preview", async ({ page }) => {
  await start(page, "#look=Tidehorn&idle=Off&finishName=film");
  await part(page, "Logo and picture");
  await settings(page).locator('input[accept="image/*"]').setInputFiles(fromDevice(STRIPES));
  const pack = async () => {
    const box = (await page.locator(".view canvas").first().boundingBox())!;
    const shot = (await page.screenshot({ clip: { x: box.x + box.width / 2 - 20, y: box.y + box.height * 0.45, width: 40, height: 20 } })).toString("base64");
    return page.evaluate(async (data) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
      ctx.drawImage(img, 0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return r > g + 40 && r > b + 40 ? "red" : b > r + 40 && b > g + 40 ? "blue" : "neither";
    }, shot);
  };
  await expect.poll(pack, { timeout: 15000 }).toBe("blue");
  await page.locator('[id="art.x"]').fill("0");
  await expect.poll(pack, { timeout: 15000 }).toBe("red");
});

test("a picture the browser cannot read is refused with a reason, and a photo is taken", async ({ page }) => {
  await start(page);
  await part(page, "Logo and picture");
  const choose = settings(page).locator('input[accept="image/*"]');
  const own = settings(page).getByRole("button", { name: "Your picture" });
  await choose.setInputFiles({ name: "photo.heic", mimeType: "image/heic", buffer: Buffer.from("not a picture") });
  await expect(page.locator(".unread")).toContainText("cannot read that picture");
  await expect(own).toHaveCount(0);
  const photo = await page.evaluate(() => {
    const c = Object.assign(document.createElement("canvas"), { width: 300, height: 200 });
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "red";
    ctx.fillRect(0, 0, 300, 200);
    return c.toDataURL("image/jpeg").split(",")[1];
  });
  await choose.setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from(photo, "base64") });
  await expect(own).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".unread")).toHaveText("");
  await expect.poll(() => page.locator(".placing canvas").evaluate((c: HTMLCanvasElement) => c.getContext("2d")!.getImageData(c.width / 2, c.height / 2, 1, 1).data[0])).toBeGreaterThan(200);
});
