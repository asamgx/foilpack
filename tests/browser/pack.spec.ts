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
  // why: it bounces a little as it shuts, so it can reach zero once before it comes to rest there.
  await page.evaluate(async () => {
    await T.until(() => T.events.includes("end:false"));
    for (let seen = -1; seen !== T.events.length; ) {
      seen = T.events.length;
      await T.frames(8);
    }
  });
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

for (const kind of ["mountPack", "mountStage"] as const)
  test(`${kind}: a pack mounted where an opened one was destroyed starts sealed`, async ({ page, seen }) => {
    const r = await page.evaluate(async (kind) => {
      const host = T.host();
      const first = F[kind](host, { ...T.record(), idle: false });
      await T.wait(200);
      first.open();
      await T.until(() => T.events.includes("open"));
      first.destroy();
      const second = F[kind](host, { ...T.record(), idle: false });
      await T.wait(300);
      const sealed = !host.hasAttribute("data-pk-open") && host.querySelector("button")!.style.display !== "none";
      T.events.length = 0;
      second.open();
      await T.until(() => T.events.includes("open"));
      return sealed;
    }, kind);
    expect(r).toBe(true);
    expect(seen.errors()).toEqual([]);
  });

test("every built-in style draws a pack and a card, switched in place", async ({ page, seen }) => {
  const names = await page.evaluate(async () => {
    const themes = [F.flagship, F.classic, F.chrome, F.arcade, F.paper, F.playful, F.halftone, F.ticket, F.ticketLime, F.ticketViolet];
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
  expect(names).toEqual(["flagship", "classic", "chrome", "arcade", "paper", "playful", "halftone", "ticket", "ticket-lime", "ticket-violet"]);
  expect(seen.messages).toEqual([]);
});

test("packs that come and go leave nothing behind", async ({ page, seen }) => {
  test.slow();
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

test("ribs on the sealed ends melt away when too fine to draw, and stay when there is room", async ({ page }) => {
  test.skip((await page.evaluate(() => devicePixelRatio)) !== 1, "measured in pixels of an ordinary-density screen");
  const boxes = await page.evaluate(async () => {
    document.body.style.cssText = "margin:0;background:#14131a;display:flex;gap:10px;align-items:flex-start";
    for (const width of [220, 560]) {
      const host = T.host(width, Math.round(width * 1.3));
      host.style.flex = "none";
      host.dataset.width = String(width);
      F.mountPack(host, { idle: false, hint: false, scheme: "dark", fit: 0.92, seed: 2 });
    }
    await T.frames(30);
    await T.wait(600);
    return [...document.querySelectorAll<HTMLElement>("[data-width]")].map((host) => {
      const b = host.querySelector("button")!.getBoundingClientRect();
      return { width: host.dataset.width, x: b.x, y: b.y, w: b.width, h: b.height };
    });
  });
  const busyness: Record<string, number> = {};
  for (const b of boxes) {
    const clip = { x: Math.round(b.x + b.w * 0.15), y: Math.round(b.y + b.h * 0.012), width: Math.round(b.w * 0.7), height: Math.max(2, Math.round(b.h * 0.012)) };
    const shot = (await page.screenshot({ clip })).toString("base64");
    busyness[b.width!] = await page.evaluate(async (png) => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const c = document.createElement("canvas");
      c.width = bmp.width;
      c.height = bmp.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(bmp, 0, 0);
      const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
      let sum = 0, n = 0;
      for (let y = 0; y < bmp.height; y++)
        for (let x = 0; x < bmp.width - 1; x++) {
          const i = (y * bmp.width + x) * 4;
          sum += Math.abs(d[i] - d[i + 4]) + Math.abs(d[i + 1] - d[i + 5]) + Math.abs(d[i + 2] - d[i + 6]);
          n++;
        }
      return sum / n / 3;
    }, shot);
  }
  expect(busyness["220"]).toBeLessThan(0.8);
  expect(busyness["560"]).toBeGreaterThan(6);
});

type Clip = { x: number; y: number; width: number; height: number };
type Box = { x: number; y: number; w: number; h: number };

async function onePack(page: import("@playwright/test").Page, background: string, options: object): Promise<Box> {
  return page.evaluate(
    async ([bg, o]) => {
      document.body.style.cssText = `margin:0;background:${bg}`;
      document.querySelectorAll<HTMLElement>("[data-measured]").forEach((old) => old.remove());
      const host = T.host(300, 480);
      host.dataset.measured = "1";
      F.mountPack(host, { idle: false, hint: false, scheme: "dark", fit: 0.92, seed: 2, ...o });
      await T.frames(30);
      await T.wait(600);
      const b = host.querySelector("button")!.getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    },
    [background, options] as const,
  );
}

async function measured(page: import("@playwright/test").Page, clip: Clip, how: "busyness" | "edge"): Promise<number> {
  const shot = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(
    async ([png, kind]) => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const c = document.createElement("canvas");
      c.width = bmp.width;
      c.height = bmp.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(bmp, 0, 0);
      const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
      const at = (x: number, y: number, k: number) => d[(y * bmp.width + x) * 4 + k];
      if (kind === "busyness") {
        let sum = 0, n = 0;
        for (let y = 0; y < bmp.height; y++)
          for (let x = 0; x < bmp.width - 1; x++) {
            for (let k = 0; k < 3; k++) sum += Math.abs(at(x, y, k) - at(x + 1, y, k));
            n += 3;
          }
        return sum / n;
      }
      let top = Infinity, bottom = 0;
      for (let x = 0; x < bmp.width; x++) {
        let y = 0;
        while (y < bmp.height && Math.abs(at(x, y, 0) - at(x, 0, 0)) + Math.abs(at(x, y, 1) - at(x, 0, 1)) + Math.abs(at(x, y, 2) - at(x, 0, 2)) < 60) y++;
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
      return (bottom - top) / bmp.height;
    },
    [shot, how] as const,
  );
}

test("pleats show under the sealed end, and more of them shows more", async ({ page }) => {
  const busy: Record<string, number> = {};
  for (const [name, options] of Object.entries({ none: { creases: { pleats: 0 } }, usual: {}, most: { creases: { pleats: 2 } } })) {
    const b = await onePack(page, "#14131a", options);
    busy[name] = await measured(page, { x: Math.round(b.x + b.w * 0.36), y: Math.round(b.y + b.h * 0.074), width: Math.round(b.w * 0.28), height: Math.round(b.h * 0.02) }, "busyness");
  }
  expect(busy.usual).toBeGreaterThan(busy.none * 3);
  expect(busy.most).toBeGreaterThan(busy.usual * 1.5);
});

test("teeth are cut to the depth asked for, and fewer teeth are cut deeper", async ({ page }) => {
  const depth: Record<string, number> = {};
  for (const [name, options] of Object.entries({ straight: { shape: { teethDepth: 0 } }, usual: {}, deep: { shape: { teethDepth: 2 } }, few: { shape: { teeth: 8 } }, many: { shape: { teeth: 50 } } })) {
    const b = await onePack(page, "#8d8a84", options);
    depth[name] = (await measured(page, { x: Math.round(b.x + b.w * 0.2), y: Math.max(0, Math.round(b.y - b.h * 0.02)), width: Math.round(b.w * 0.6), height: Math.round(b.h * 0.08) }, "edge")) * 0.08;
  }
  expect(depth.straight).toBeLessThan(0.004);
  expect(depth.usual).toBeGreaterThan(0.008);
  expect(depth.usual).toBeLessThan(0.017);
  expect(depth.deep).toBeGreaterThan(depth.usual * 1.6);
  expect(depth.few).toBeGreaterThan(depth.usual * 1.6);
  expect(depth.many).toBeLessThan(depth.usual * 0.8);
});

for (const kind of ["mountPack", "mountStage"] as const)
  test(`${kind}: the button stays the size of the pack when its shape or size changes`, async ({ page }) => {
    const [before, after, alone] = await page.evaluate(async (kind) => {
      const size = (host: HTMLElement) => {
        const { width, height, top } = host.querySelector("button")!.getBoundingClientRect();
        return [width, height, top - host.getBoundingClientRect().top].map(Math.round);
      };
      const host = T.host(600, 600), fresh = T.host(600, 600);
      const pack = F[kind](host, { aspect: 1.62, idle: false });
      const before = size(host);
      pack.update({ aspect: 1, fit: 0.8 });
      pack.update({ paused: false });
      F[kind](fresh, { aspect: 1, fit: 0.8, idle: false });
      return [before, size(host), size(fresh)];
    }, kind);
    expect(after).toEqual(alone);
    expect(after).not.toEqual(before);
  });

test("a pack's own drawing is given its picture on the front, and the picture's mask on the mask", async ({ page }) => {
  const calls = await page.evaluate(async () => {
    const square = (color: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="${color}"/></svg>`;
    const seen: string[] = [];
    F.mountPack(T.host(), {
      idle: false,
      design: {
        art: square("#ff0000"),
        artMask: square("#00ff00"),
        draw(ctx, { layer, art, width, height }) {
          if (art) ctx.drawImage(art, 0, 0, width, height);
          seen.push(`${layer} ${art ? [...ctx.getImageData(4, 4, 1, 1).data].slice(0, 3) : "none"}`);
        },
      },
    });
    await T.until(() => seen.includes("mask 0,255,0"));
    return seen;
  });
  expect(calls).toContain("color none");
  expect(calls).toContain("color 255,0,0");
});
