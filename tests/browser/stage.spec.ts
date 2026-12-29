import { expect, test } from "./setup";

test("a stage draws the pack and twelve cards in one canvas", async ({ page, seen }) => {
  const r = await page.evaluate(async () => {
    const host = T.host(420, 560);
    const stage = F.mountStage(host, { ...T.record(), theme: F.flagship, idle: false });
    const cards = Array.from({ length: 12 }, (_, i) => stage.addCard({ content: { title: `Card ${i + 1}` } }));
    F.stack(cards);
    await T.wait(400);
    stage.open();
    await T.until(() => T.events.includes("open"));
    const fanned = await F.fan(cards);
    return { canvases: host.querySelectorAll("canvas").length, cards: stage.cards.length, live: T.live(host), fanned: Array.isArray(fanned) ? fanned.every(Boolean) : fanned };
  });
  expect(r).toEqual({ canvases: 1, cards: 12, live: true, fanned: true });
  expect(seen.messages).toEqual([]);
});

test("a move resolves true on arrival and false when another takes over", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const stage = F.mountStage(T.host(420, 560), { hidden: true, idle: false });
    const card = stage.addCard();
    card.set({ x: 0, y: 0, inPack: 0 });
    const first = card.to({ x: 0.5 });
    await T.wait(60);
    const second = card.to({ x: -0.3 });
    const results = await Promise.all([first, second]);
    return { results, x: card.pose.x };
  });
  expect(r.results).toEqual([false, true]);
  expect(r.x).toBeCloseTo(-0.3, 2);
});

test("a delayed move waits, then arrives", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const stage = F.mountStage(T.host(420, 560), { hidden: true, idle: false });
    const card = stage.addCard();
    card.set({ x: 0, inPack: 0 });
    const t0 = performance.now();
    const move = card.to({ x: 0.4 }, { delay: 300 });
    await T.wait(150);
    const early = card.pose.x;
    const arrived = await move;
    return { early, arrived, took: performance.now() - t0, x: card.pose.x };
  });
  expect(r.early).toBe(0);
  expect(r.arrived).toBe(true);
  expect(r.took).toBeGreaterThan(300);
  expect(r.x).toBeCloseTo(0.4, 2);
});

test("with reduced motion a move jumps straight there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const r = await page.evaluate(async () => {
    const stage = F.mountStage(T.host(420, 560), { hidden: true });
    const card = stage.addCard();
    card.set({ x: 0, inPack: 0 });
    const t0 = performance.now();
    const arrived = await card.to({ x: 0.4, rotY: Math.PI });
    return { arrived, took: performance.now() - t0, x: card.pose.x, rotY: card.pose.rotY };
  });
  expect(r.arrived).toBe(true);
  expect(r.took).toBeLessThan(200);
  expect(r.x).toBe(0.4);
  expect(r.rotY).toBe(Math.PI);
});

test("the card on top is marked, and the mark follows the order", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const stage = F.mountStage(T.host(420, 560), { theme: F.flagship, hidden: true, idle: false });
    const cards = [0, 1, 2].map((i) => stage.addCard({ content: { title: `Card ${i}` } }));
    cards.forEach((c, i) => c.set({ x: i * 0.1, inPack: 0 }, i));
    await T.wait(300);
    const before = cards.map((c) => c.overlay.hasAttribute("data-pk-top"));
    cards[0].set({}, 9);
    await T.wait(300);
    return { before, after: cards.map((c) => c.overlay.hasAttribute("data-pk-top")) };
  });
  expect(r.before).toEqual([false, false, true]);
  expect(r.after).toEqual([true, false, false]);
});

test("removing a card takes it and its overlay away", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const host = T.host(420, 560);
    const stage = F.mountStage(host, { hidden: true, idle: false });
    const a = stage.addCard(), b = stage.addCard();
    a.overlay.id = "a";
    b.remove();
    await T.wait(100);
    return { left: stage.cards.length, overlayGone: !b.overlay.isConnected, kept: !!host.querySelector("#a") };
  });
  expect(r).toEqual({ left: 1, overlayGone: true, kept: true });
});

test("a stage reports a lost graphics context and its return", async ({ page, seen }) => {
  const r = await page.evaluate(async () => {
    const said: boolean[] = [];
    const host = T.host(420, 560);
    const stage = F.mountStage(host, { theme: F.flagship, hidden: true, idle: false, onContext: (ok) => said.push(ok) });
    const card = stage.addCard({ content: { title: "Still here" } });
    card.set({ inPack: 0 });
    await T.wait(500);
    const lose = host.querySelector("canvas")!.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
    lose.loseContext();
    await T.wait(300);
    lose.restoreContext();
    await T.wait(800);
    return { said, live: T.live(host), moved: await card.to({ x: 0.2 }) };
  });
  expect(r).toEqual({ said: [false, true], live: true, moved: true });
  expect(seen.errors()).toEqual([]);
});

test("cards and stages that come and go leave nothing behind", async ({ page, seen }) => {
  // See the same test for packs: a leak would use up the browser's graphics contexts.
  for (let round = 0; round < 4; round++) {
    await page.evaluate(async () => {
      for (let i = 0; i < 5; i++) {
        const a = T.host(120, 170), b = T.host(160, 200);
        const card = F.mountCard(a, { theme: F.flagship, content: { title: "Gone soon" }, idle: false });
        const stage = F.mountStage(b, { theme: F.flagship, idle: false });
        stage.addCard({ content: { title: "Gone soon" } }).set({ inPack: 0 });
        await T.wait(60);
        a.remove();
        b.remove();
        card.destroy();
        stage.destroy();
        await T.wait(10);
      }
    });
    await page.requestGC();
  }
  expect(seen.errors()).toEqual([]);
});

// A theme whose frame notes when each card was painted, so loading can be watched from outside.
const watchPainting = () => {
  const painted: { title: string; at: number }[] = [];
  const theme = F.defineTheme(F.flagship, { name: "watched", frame: (ctx, f) => (f.layer === "color" && painted.push({ title: f.content.title ?? "", at: performance.now() }), ctx.fillRect(0, 0, f.width, f.height)) });
  return { painted, theme };
};

test("cards are painted ahead while the pack is still sealed, except lazy ones", async ({ page, seen }) => {
  const r = await page.evaluate(async (watch) => {
    const { painted, theme } = new Function(`return (${watch})()`)();
    const stage = F.mountStage(T.host(420, 560), { theme, idle: false });
    const cards = Array.from({ length: 6 }, (_, i) => stage.addCard({ content: { title: `Card ${i}` }, lazy: i >= 4 }));
    F.stack(cards);
    await T.until(() => painted.length >= 4, 8000);
    await T.wait(600);
    const early = painted.map((p: { title: string }) => p.title);
    // A lazy card is painted when asked, and not before.
    await cards[5].load();
    return { early, after: painted.map((p: { title: string }) => p.title) };
  }, watchPainting.toString());
  expect(r.early.sort()).toEqual(["Card 0", "Card 1", "Card 2", "Card 3"]);
  expect(r.after).toContain("Card 5");
  expect(r.after).not.toContain("Card 4");
  expect(seen.messages).toEqual([]);
});

test("cards are painted one after another with a pause, not all in one go", async ({ page }) => {
  const gaps = await page.evaluate(async (watch) => {
    const { painted, theme } = new Function(`return (${watch})()`)();
    const stage = F.mountStage(T.host(420, 560), { theme, hidden: true, idle: false });
    const cards = Array.from({ length: 8 }, (_, i) => stage.addCard({ content: { title: `Card ${i}` } }));
    // All eight are on screen at once, the worst case.
    cards.forEach((c, i) => c.set({ x: (i - 3.5) * 0.12, inPack: 0, scale: 0.5 }, i));
    await T.until(() => painted.length >= 8, 8000);
    return painted.slice(1).map((p: { at: number }, i: number) => p.at - painted[i].at);
  }, watchPainting.toString());
  expect(gaps).toHaveLength(7);
  expect(Math.min(...gaps)).toBeGreaterThan(25);
});

test("a card that is on screen jumps the queue", async ({ page }) => {
  const order = await page.evaluate(async (watch) => {
    const { painted, theme } = new Function(`return (${watch})()`)();
    const stage = F.mountStage(T.host(420, 560), { theme, idle: false });
    const cards = Array.from({ length: 8 }, (_, i) => stage.addCard({ content: { title: `Card ${i}` } }));
    F.stack(cards);
    // The last card is pulled out into view before anything has been painted.
    cards[7].set({ x: 0, y: 0, inPack: 0 }, 5);
    await T.until(() => painted.length >= 3, 8000);
    return painted.map((p: { title: string }) => p.title);
  }, watchPainting.toString());
  expect(order.indexOf("Card 7")).toBeLessThanOrEqual(1);
});

test("a finger moving over a card does not make it lean; a mouse does", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const stage = F.mountStage(T.host(420, 560), { theme: F.flagship, hidden: true, idle: false });
    const card = stage.addCard({ content: { title: "One" }, interactive: true });
    card.set({ x: 0, y: 0, inPack: 0 });
    await card.load();
    await T.wait(300);
    const el = card.overlay;
    const at = () => el.style.transform;
    const rest = at();
    const move = (pointerType: string) => {
      const b = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent("pointermove", { pointerType, clientX: b.left + b.width * 0.9, clientY: b.top + b.height * 0.2, bubbles: true }));
    };
    move("touch");
    await T.wait(400);
    const afterTouch = at();
    move("mouse");
    await T.wait(400);
    return { touchMoved: afterTouch !== rest, mouseMoved: at() !== rest };
  });
  expect(r).toEqual({ touchMoved: false, mouseMoved: true });
});

test("after reset the cards' HTML is out of the way and the pack can be torn again", async ({ page }) => {
  await page.evaluate(async () => {
    const host = T.host(420, 560);
    const stage = F.mountStage(host, { ...T.record(), theme: F.flagship, idle: false, hint: false });
    const cards = Array.from({ length: 6 }, (_, i) => stage.addCard({ content: { title: `Card ${i}` }, interactive: true }));
    cards.forEach((c) => c.overlay.append(Object.assign(document.createElement("button"), { textContent: "Read" })));
    F.stack(cards);
    await T.wait(300);
    stage.open();
    await T.until(() => T.events.includes("open"));
    // Laid out in a grid right over where the pack sits.
    cards.forEach((c, i) => c.set({ x: ((i % 3) - 1) * 0.5, y: i < 3 ? 0.3 : -0.3, z: 0, scale: 0.5, inPack: 0 }, i));
    await T.wait(400);
    stage.reset();
    F.stack(cards);
    await T.wait(500);
    T.events.length = 0;
  });
  const hit = await page.evaluate(() => {
    const b = document.querySelector("button[aria-label]")!.getBoundingClientRect();
    const el = document.elementFromPoint(b.left + b.width / 2, b.top + b.height * 0.12)!;
    return { isPack: el.matches("button[aria-label]"), tag: el.tagName, text: el.textContent };
  });
  expect(hit).toEqual({ isPack: true, tag: "BUTTON", text: "" });
  const b = (await page.locator("button[aria-label]").boundingBox())!;
  const y = b.y + b.height * 0.12;
  await page.mouse.move(b.x + b.width * 0.04, y);
  await page.mouse.down();
  for (let i = 1; i <= 16; i++) {
    await page.mouse.move(b.x + b.width * (0.04 + (0.86 * i) / 16), y);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  await page.waitForFunction(() => T.events.includes("open"));
});

test("a fan left to itself fits across a narrow stage; given sizes are kept", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const stage = F.mountStage(T.host(300, 520), { theme: F.flagship, hidden: true, idle: false });
    const cards = Array.from({ length: 7 }, (_, i) => stage.addCard({ content: { title: `Card ${i}` } }));
    cards.forEach((c) => c.set({ inPack: 0 }));
    const room = cards[0].room;
    const reach = () => Math.max(...cards.map((c) => Math.abs(c.pose.x) + (room.card * c.pose.scale) / 2));
    await F.fan(cards);
    const fitted = reach();
    await F.fan(cards, { scale: 0.6 });
    return { half: room.width / 2, fitted, asked: reach(), scale: cards[0].pose.scale };
  });
  expect(r.fitted).toBeLessThanOrEqual(r.half);
  expect(r.asked).toBeGreaterThan(r.half);
  expect(r.scale).toBeCloseTo(0.6, 3);
});
