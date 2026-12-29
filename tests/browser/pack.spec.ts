import { drag, expect, test } from "./setup";

test("a pack mounts with WebGL and draws something", async ({ page, seen }) => {
  const blank = await page.evaluate(() => {
    T.host().id = "blank";
    const host = T.host();
    host.id = "pack";
    const pack = F.mountPack(host, { idle: false, hint: false });
    return pack.webgl && !!host.querySelector("button");
  });
  expect(blank).toBe(true);
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => T.live(document.getElementById("pack")!))).toBe(true);
  const drawn = await page.locator("#pack").screenshot();
  const empty = await page.locator("#blank").screenshot();
  expect(drawn.equals(empty)).toBe(false);
  expect(seen.errors()).toEqual([]);
});

test("nothing is reported until the pack is touched", async ({ page, seen }) => {
  const events = await page.evaluate(async () => {
    F.mountPack(T.host(), T.record());
    await T.wait(900);
    return T.events;
  });
  expect(events).toEqual([]);
  expect(seen.messages).toEqual([]);
});

test("open() tears it fully, reports progress in order, and opens once", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const host = T.host();
    const pack = F.mountPack(host, { ...T.record(), idle: false });
    await T.wait(300);
    pack.open();
    await T.until(() => T.events.includes("open"));
    await T.wait(400);
    return { events: [...T.events], marked: host.hasAttribute("data-pk-open") };
  });
  const tears = r.events.filter((e) => e.startsWith("tear:")).map((e) => Number(e.slice(5)));
  expect(tears.length).toBeGreaterThan(3);
  expect([...tears].sort((a, b) => a - b)).toEqual(tears);
  expect(tears.at(-1)).toBe(1);
  expect(r.events.filter((e) => e === "open")).toHaveLength(1);
  expect(r.marked).toBe(true);
});

test("reset() seals it again and it can be opened a second time", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const host = T.host();
    const pack = F.mountPack(host, { ...T.record(), idle: false });
    await T.wait(200);
    pack.open();
    await T.until(() => T.events.includes("open"));
    pack.reset();
    await T.wait(300);
    const sealed = !host.hasAttribute("data-pk-open");
    const lastTear = T.events.filter((e) => e.startsWith("tear:")).at(-1);
    T.events.length = 0;
    pack.open();
    await T.until(() => T.events.includes("open"));
    return { sealed, lastTear };
  });
  expect(r.sealed).toBe(true);
  expect(r.lastTear).toBe("tear:0.000");
});

test("dragging most of the way across opens it", async ({ page }) => {
  await page.evaluate(() => void F.mountPack(T.host(), { ...T.record(), idle: false, hint: false }));
  await page.waitForTimeout(500);
  await drag(page, 0.04, 0.9);
  await page.waitForFunction(() => T.events.includes("open"));
  const events = await page.evaluate(() => T.events);
  expect(events[0]).toBe("start");
  expect(events).toContain("end:true");
  expect(events.indexOf("end:true")).toBeLessThan(events.indexOf("open"));
});

test("letting go early springs it shut and reports zero", async ({ page }) => {
  await page.evaluate(() => void F.mountPack(T.host(), { ...T.record(), idle: false, hint: false }));
  await page.waitForTimeout(500);
  await drag(page, 0.04, 0.3, false);
  await page.waitForTimeout(250);
  await page.mouse.up();
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ events: T.events, marked: !!document.querySelector("[data-pk-open]") }));
  expect(r.events).toContain("end:false");
  expect(r.events).not.toContain("open");
  expect(r.events.filter((e) => e.startsWith("tear:")).at(-1)).toBe("tear:0.000");
  expect(r.marked).toBe(false);
});

for (const key of ["Enter", "Space"]) {
  test(`the ${key} key opens it`, async ({ page }) => {
    await page.evaluate(() => void F.mountPack(T.host(), { ...T.record(), idle: false }));
    await page.waitForTimeout(300);
    await page.locator("button").focus();
    await page.keyboard.press(key);
    await page.waitForFunction(() => T.events.includes("open"));
  });
}

test("the button has a name, and the name can be changed", async ({ page }) => {
  await page.evaluate(() => {
    F.mountPack(T.host());
    F.mountPack(T.host(), { label: "Open your 2026 pack" });
  });
  await expect(page.getByRole("button", { name: "Open the pack" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open your 2026 pack" })).toBeVisible();
});

test("with reduced motion it still opens, without the tear animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(() => void F.mountPack(T.host(), T.record()));
  await page.waitForTimeout(300);
  await page.locator("button").focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => T.events.includes("open"), null, { timeout: 3000 });
});

test("interactive: false ignores the visitor but still obeys open()", async ({ page }) => {
  await page.evaluate(() => void (window.pack = F.mountPack(T.host(), { ...T.record(), interactive: false, idle: false })));
  await page.waitForTimeout(400);
  await drag(page, 0.04, 0.9);
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => T.events)).toEqual([]);
  await page.evaluate(() => window.pack.open());
  await page.waitForFunction(() => T.events.includes("open"));
});

test("settings far outside their limits are reported once each and the pack still opens", async ({ page, seen }) => {
  await page.evaluate(async () => {
    const wild = { aspect: 99, fit: -3, openThreshold: 7, creases: { amount: 999, size: -1, pleats: NaN }, tear: { at: 5, ragged: -9, curl: 0, seconds: 0 }, motion: { tilt: 50, sway: -1, float: 1e9, spring: 0 }, light: { angle: 9999, exposure: -4, lip: 77 }, shape: { puff: 12, waist: -2, teeth: 0.2 }, design: { finish: { metal: 8, holo: -1, coat: 3, rough: NaN } } };
    F.mountPack(T.host(), wild);
    const pack = F.mountPack(T.host(), { ...wild, ...T.record() });
    await T.wait(900);
    pack.open();
    await T.until(() => T.events.includes("open"));
  });
  const warned = seen.warnings();
  expect(warned.length).toBeGreaterThan(15);
  expect(new Set(warned).size).toBe(warned.length);
  expect(warned.every((w) => w.includes("foilpack:"))).toBe(true);
  expect(seen.errors()).toEqual([]);
});

test("it comes back after the graphics context is lost", async ({ page, seen }) => {
  const r = await page.evaluate(async () => {
    const host = T.host();
    const pack = F.mountPack(host, { ...T.record(), idle: false });
    await T.wait(500);
    const gl = host.querySelector("canvas")!.getContext("webgl2")!;
    const lose = gl.getExtension("WEBGL_lose_context")!;
    lose.loseContext();
    await T.wait(300);
    const lost = gl.isContextLost();
    lose.restoreContext();
    await T.wait(700);
    const back = T.live(host);
    pack.open();
    await T.until(() => T.events.includes("open"));
    return { lost, back };
  });
  expect(r).toEqual({ lost: true, back: true });
  expect(seen.errors()).toEqual([]);
});

test("destroying a pack and mounting another in the same place works", async ({ page, seen }) => {
  const live = await page.evaluate(async () => {
    const host = T.host();
    for (let i = 0; i < 4; i++) {
      const pack = F.mountPack(host, { idle: false });
      await T.wait(120);
      pack.destroy();
    }
    const pack = F.mountPack(host, { ...T.record(), idle: false });
    await T.wait(400);
    pack.open();
    await T.until(() => T.events.includes("open"));
    return pack.webgl && host.querySelectorAll("canvas").length === 1;
  });
  expect(live).toBe(true);
  expect(seen.errors()).toEqual([]);
});

test("every built-in style draws a pack and a card, switched in place", async ({ page, seen }) => {
  // One pack and one card take each style in turn, the way a style picker would.
  const names = await page.evaluate(async () => {
    const themes = [F.flagship, F.classic, F.chrome, F.arcade, F.paper, F.playful, F.ticket, F.ticketLime, F.ticketViolet];
    const a = T.host(200, 250), b = T.host(200, 250);
    const pack = F.mountPack(a, { idle: false, design: { title: "Unwrapped", smallPrint: "12 inside", note: "A note" } });
    const card = F.mountCard(b, { theme: themes[0], idle: false, content: { title: "First light", kicker: "Milestone", number: "01 / 12", rarity: "legendary", text: "Some words.", facts: [{ label: "Year", value: "2026" }] } });
    const done: string[] = [];
    for (const theme of themes) {
      pack.update({ theme });
      card.update({ theme });
      await T.wait(300);
      if (T.live(a) && T.live(b) && a.querySelectorAll("canvas").length === 1) done.push(theme.name);
    }
    return done;
  });
  expect(names).toEqual(["flagship", "classic", "chrome", "arcade", "paper", "playful", "ticket", "ticket-lime", "ticket-violet"]);
  expect(seen.messages).toEqual([]);
});

test("packs that come and go leave nothing behind", async ({ page, seen }) => {
  // Browsers allow about sixteen graphics contexts, and Safari only frees one when the
  // canvas itself is collected. So a destroyed pack must let go of everything. Forty packs
  // come and go here, with the collector run every ten; a leak would use up the sixteen.
  await page.evaluate(() => void F.mountPack((window.keep = T.host(200, 250)), { idle: false }));
  for (let round = 0; round < 4; round++) {
    await page.evaluate(async () => {
      for (let i = 0; i < 10; i++) {
        const host = T.host(120, 150);
        const pack = F.mountPack(host, { idle: false });
        await T.wait(40);
        host.remove();
        pack.destroy();
        await T.wait(10);
      }
    });
    await page.requestGC();
  }
  expect(await page.evaluate(() => T.live(window.keep))).toBe(true);
  expect(seen.errors()).toEqual([]);
});

test("a custom draw function is handed the design and the seed", async ({ page }) => {
  const got = await page.evaluate(async () => {
    const calls: string[] = [];
    F.mountPack(T.host(), {
      seed: 7,
      design: { title: "Mine", note: "Hello", draw: (ctx, info) => (calls.push(`${info.layer}:${info.design.title}:${info.design.note}:${info.seed}`), ctx.fillRect(0, 0, info.width, info.height)) },
    });
    await T.wait(500);
    return calls;
  });
  expect(got).toContain("color:Mine:Hello:7");
  expect(got).toContain("mask:Mine:Hello:7");
});
