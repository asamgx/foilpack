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
    await T.until(() => cards[2].overlay.hasAttribute("data-pk-top"));
    const before = cards.map((c) => c.overlay.hasAttribute("data-pk-top"));
    cards[0].set({}, 9);
    await T.until(() => cards[0].overlay.hasAttribute("data-pk-top"));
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
    const el = card.overlay;
    const move = (pointerType: string) => {
      const b = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent("pointermove", { pointerType, clientX: b.left + b.width * 0.9, clientY: b.top + b.height * 0.2, bubbles: true }));
    };
    await T.until(() => el.style.transform !== "");
    await T.frames(12);
    const rest = el.style.transform;
    move("touch");
    await T.frames(12);
    const afterTouch = el.style.transform;
    move("mouse");
    let afterMouse = rest;
    await T.until(() => (afterMouse = el.style.transform) !== rest).catch(() => {});
    return { placed: rest !== "", touchMoved: afterTouch !== rest, mouseMoved: afterMouse !== rest };
  });
  expect(r).toEqual({ placed: true, touchMoved: false, mouseMoved: true });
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
    const reach = () => Math.max(...cards.map((c) => Math.abs(c.pose.x) + (c.pose.scale / 2) * (room.card * Math.cos(c.pose.rotZ) + room.tall * Math.abs(Math.sin(c.pose.rotZ)))));
    await F.fan(cards);
    const fitted = reach();
    await F.fan(cards, { scale: 0.6 });
    return { half: room.width / 2, fitted, asked: reach(), scale: cards[0].pose.scale };
  });
  expect(r.fitted).toBeLessThanOrEqual(r.half);
  expect(r.asked).toBeGreaterThan(r.half);
  expect(r.scale).toBeCloseTo(0.6, 3);
});

test("HTML on a card is hidden where another card lies over it, and comes back when that card moves off", async ({ page }) => {
  await page.evaluate(async () => {
    const host = T.host(520, 640);
    const stage = F.mountStage(host, { theme: F.flagship, idle: false, hint: false, hidden: true });
    const cards = Array.from({ length: 3 }, (_, i) => stage.addCard({ content: { title: `Card ${i}` } }));
    cards.forEach((c, i) => {
      const el = Object.assign(document.createElement("div"), { id: `html${i}` });
      el.style.cssText = "position:absolute;inset:0;background:rgb(255,0,200)";
      if (i < 2) c.overlay.append(el);
    });
    stage.open();
    await T.wait(200);
    cards[0].set({ x: -0.25, y: 0, z: 0, rotY: 0.5, rotX: -0.3, scale: 0.6, inPack: 0 }, 0);
    cards[1].set({ x: 0.45, y: 0.1, z: 0.01, rotZ: 0.3, scale: 0.6, inPack: 0 }, 1);
    cards[2].set({ x: 0.05, y: 0, z: 0.02, scale: 0.5, inPack: 0 }, 2);
    Object.assign(window, { cards });
    await T.frames(6);
    await T.until(() => cards[0].overlay.style.clipPath.startsWith("path"));
  });
  const top = (await page.evaluate(() => {
    const b = (window as unknown as { cards: { overlay: HTMLElement; set(pose: object): void }[] }).cards[2].overlay.getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  }))!;
  const under = (x: number, y: number) => page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.id ?? "", [x, y]);
  const midY = top.y + top.h / 2;
  expect(await under(top.x + 8, midY)).not.toMatch(/^html/);
  expect(await under(top.x + top.w - 8, midY)).not.toMatch(/^html/);
  expect(await under(top.x + top.w / 2, midY)).not.toMatch(/^html/);
  expect(await under(top.x - 8, midY)).toBe("html0");
  expect(await under(top.x + top.w + 8, midY)).toBe("html1");

  const shot = (await page.screenshot({ clip: { x: Math.round(top.x + 10), y: Math.round(midY - 20), width: Math.round(top.w - 20), height: 40 } })).toString("base64");
  const pink = await page.evaluate(async (png) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(bmp, 0, 0);
    const d = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 80 && d[i + 2] > 150) n++;
    return n;
  }, shot);
  expect(pink).toBe(0);

  const after = await page.evaluate(async () => {
    const { cards } = window as unknown as { cards: { overlay: HTMLElement; set(pose: object): void }[] };
    cards[2].set({ x: 0.05, y: 1.4 });
    await T.until(() => cards[0].overlay.style.clipPath === "" && cards[1].overlay.style.clipPath === "");
    return cards.map((c) => c.overlay.style.clipPath);
  });
  expect(after).toEqual(["", "", ""]);
});

test("a card's shape is kept in range on a stage and on its own, and can be wider than tall", async ({ page, seen }) => {
  const r = await page.evaluate(async () => {
    const ratio = (el: HTMLElement) => +(el.offsetHeight / el.offsetWidth).toFixed(1);
    const out: [number, number][] = [];
    for (const asked of [0.6, 0, -2, NaN, 99]) {
      const stage = F.mountStage(T.host(300, 520), { theme: F.flagship, hidden: true, idle: false, cardAspect: asked });
      const onStage = stage.addCard({});
      onStage.set({ inPack: 0 });
      const card = F.mountCard(T.host(300, 520), { theme: F.flagship, aspect: asked, fit: 0.3 });
      await T.frames(5);
      out.push([ratio(onStage.overlay), ratio(card.overlay)]);
      stage.destroy();
      card.destroy();
    }
    return out;
  });
  expect(r).toEqual([[0.6, 0.6], [0.5, 0.5], [0.5, 0.5], [1.4, 1.4], [2.4, 2.4]]);
  expect(seen.errors()).toEqual([]);
  expect(seen.warnings().filter((m) => m.includes("cardAspect"))).toHaveLength(1);
  expect(seen.warnings().filter((m) => m.includes("Card aspect"))).toHaveLength(1);
});

test("a card with onTap takes taps and keys on both sides, and leaves its links alone", async ({ page, seen }) => {
  await page.evaluate(async () => {
    const stage = F.mountStage(T.host(500, 600), { theme: F.flagship, idle: false, reducedMotion: true });
    const card = stage.addCard({ content: { title: "Night Shift" }, onTap: (c) => (T.events.push("tap"), void F.flip(c)) });
    const link = document.createElement("a");
    link.href = "#there";
    link.textContent = "Read";
    link.style.cssText = "position:absolute;left:10px;top:10px;width:60px;height:30px";
    card.overlay.append(link);
    stage.open();
    await T.until(() => document.querySelector("[data-pk-open]") !== null);
    card.set({ x: 0, y: 0, z: 0.2, inPack: 0 }, 5);
    await T.wait(300);
  });
  const card = page.getByRole("button", { name: "Night Shift" });
  const box = (await card.boundingBox())!;
  const middle = [box.x + box.width / 2, box.y + box.height / 2] as const;
  const taps = () => page.evaluate(() => T.events.filter((e) => e === "tap").length);
  await page.mouse.click(...middle);
  await expect.poll(taps).toBe(1);
  await page.waitForTimeout(150);
  await page.mouse.click(...middle);
  await expect.poll(taps).toBe(2);
  await page.waitForTimeout(150);
  await card.press("Enter");
  await expect.poll(taps).toBe(3);
  await page.waitForTimeout(150);
  await page.mouse.click(box.x + box.width - 40, box.y + 25);
  await expect.poll(taps).toBe(4);
  await page.waitForTimeout(150);
  await page.mouse.click(box.x + 40, box.y + 25);
  await expect.poll(() => page.evaluate(() => location.hash)).toBe("#there");
  expect(await taps()).toBe(4);
  expect(seen.errors()).toEqual([]);
});

test("onTap can be added, renamed and taken away, and is out of reach inside the pack", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const host = T.host(500, 600);
    const stage = F.mountStage(host, { theme: F.flagship, idle: false });
    const card = stage.addCard({ content: { title: "One" } });
    const button = () => host.querySelector<HTMLElement>("[data-pk-tap]");
    const none = button() === null;
    card.update({ onTap: () => {} });
    await T.wait(200);
    const sealed = getComputedStyle(button()!).visibility;
    card.update({ label: "First card" });
    const name = button()!.getAttribute("aria-label");
    card.update({ onTap: undefined });
    return { none, sealed, name, gone: button() === null };
  });
  expect(r).toEqual({ none: true, sealed: "hidden", name: "First card", gone: true });
});

test("a card changed again while it is still being printed ends up with the last change", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const printed: string[] = [];
    let slow: (() => void) | undefined;
    const theme = F.defineTheme(F.flagship, { name: "says", frame: (_ctx, f) => void (f.layer === "color" && printed.push(f.content.title ?? "")) });
    const stage = F.mountStage(T.host(500, 600), { theme, idle: false });
    const card = stage.addCard({ content: { title: "first" } });
    await card.load();
    const set = F.CardLayer.prototype.setFace, shown: string[] = [];
    F.CardLayer.prototype.setFace = function (...a) {
      shown.push(printed[printed.length - 1]);
      return set.apply(this, a);
    };
    const ready = F.CardLayer.prototype.ready;
    F.CardLayer.prototype.ready = function () {
      return slow ? false : ready.call(this);
    };
    slow = () => {};
    card.update({ content: { title: "second" } });
    void card.load();
    await T.until(() => printed.includes("second"));
    await T.frames(3);
    card.update({ content: { title: "third" } });
    const last = card.load();
    await T.frames(3);
    slow = undefined;
    await last;
    F.CardLayer.prototype.setFace = set;
    F.CardLayer.prototype.ready = ready;
    return { printed, shown };
  });
  expect(r.printed.at(-1)).toBe("third");
  expect(r.shown.at(-1)).toBe("third");
});

test("toBlob saves a card of the stage as a PNG with its own colours on a clear background, and moves nothing", async ({ page, seen }) => {
  const r = await page.evaluate(async () => {
    const fill = (color: string) => (ctx: CanvasRenderingContext2D, info: { width: number; height: number }) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, info.width, info.height);
    };
    const face = { color: fill("#ffc936"), mask: fill("#000") };
    const host = T.host();
    const stage = F.mountStage(host, { idle: false, hint: false, cardAspect: 1.5, cardResolution: 64 });
    const card = stage.addCard({ front: face, back: { color: fill("#0000ff"), mask: fill("#000") }, finish: { metal: 0, holo: 0, coat: 0, rough: 1 }, texture: "none", corner: 0.1, lazy: true });
    F.stack([card]);
    const canvas = host.querySelector("canvas")!;
    const before = JSON.stringify([canvas.width, canvas.height, card.pose, card.order]);
    const read = async (options?: Parameters<typeof card.toBlob>[0]) => {
      const blob = (await card.toBlob(options))!;
      const bmp = await createImageBitmap(blob);
      const c = document.createElement("canvas");
      c.width = bmp.width;
      c.height = bmp.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(bmp, 0, 0);
      const { data } = ctx.getImageData(0, 0, c.width, c.height);
      const at = (x: number, y: number) => [...data.slice((y * c.width + x) * 4, (y * c.width + x) * 4 + 4)];
      let touching = 0;
      for (let x = 0; x < c.width; x++) for (const y of [0, c.height - 1]) touching += +(at(x, y)[3] > 0);
      for (let y = 0; y < c.height; y++) for (const x of [0, c.width - 1]) touching += +(at(x, y)[3] > 0);
      return { type: blob.type, size: [c.width, c.height], middle: at(c.width >> 1, c.height >> 1), corner: at(0, 0), touching };
    };
    const flat = await read({ width: 300 });
    const tilted = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) tilted.push((await read({ width: 200, tilt: { x, y } })).touching);
    const usual = await read();
    return { flat, tilted, usual: usual.size, moved: before !== JSON.stringify([canvas.width, canvas.height, card.pose, card.order]), live: T.live(host) };
  });
  expect(r.flat.type).toBe("image/png");
  expect(r.flat.size).toEqual([300, 450]);
  expect(r.flat.corner[3]).toBe(0);
  expect(r.flat.middle[3]).toBe(255);
  [0xff, 0xc9, 0x36].forEach((v, i) => expect(Math.abs(r.flat.middle[i] - v), `${r.flat.middle}`).toBeLessThan(24));
  expect(r.tilted).toEqual([0, 0, 0, 0]);
  expect(r.usual).toEqual([1024, 1536]);
  expect(r.moved).toBe(false);
  expect(r.live).toBe(true);
  expect(seen.errors()).toEqual([]);
});
