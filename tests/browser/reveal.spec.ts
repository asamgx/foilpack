import { expect, test } from "./setup";

const quick = { hold: 60, stay: 20 };

test("revealAll shows each card in turn, waits on the rare ones, and ends in a fan", async ({ page, seen }) => {
  const r = await page.evaluate(async (quick) => {
    const stage = F.mountStage(T.host(500, 600), { ...T.record(), theme: F.halftone, idle: false });
    const cards = ["common", "Rare", undefined].map((rarity, i) => stage.addCard({ content: { title: `Card ${i}`, rarity } }));
    F.stack(cards);
    stage.open();
    await T.until(() => T.events.includes("open"));
    const said: string[] = [];
    let lit = 0;
    const done = await F.revealAll(cards, {
      byRarity: { common: { stay: 20 }, rare: quick },
      onMoment: (m) => {
        said.push(`${m.type} ${m.index} ${m.rarity} ${m.level}`);
        if (m.type === "show") lit = Math.max(lit, m.card.pose.glow);
      },
    });
    return { said, done, lit, poses: cards.map((c) => ({ ...c.pose })), orders: cards.map((c) => c.order) };
  }, quick);
  expect(r.said).toEqual([
    ...["lift", "show", "land"].map((t) => `${t} 0 common 0`),
    ...["lift", "hold", "turn", "show", "land"].map((t) => `${t} 1 rare 2`),
    ...["lift", "show", "land"].map((t) => `${t} 2 common 0`),
  ]);
  expect(r.done).toBe(true);
  expect(r.lit).toBeGreaterThan(0.2);
  expect(r.orders).toEqual([0, 1, 2]);
  for (const p of r.poses) {
    expect(p.rotY).toBeCloseTo(0, 2);
    expect(p.glow).toBeCloseTo(0, 2);
    expect(p.scale).toBeLessThan(0.7);
  }
  expect(seen.messages).toEqual([]);
});

test("revealAll skips to the end when its signal is aborted, during a wait or before it starts", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const run = async (early: boolean) => {
      const stage = F.mountStage(T.host(400, 500), { hidden: true, idle: false });
      const cards = [0, 1, 2].map(() => stage.addCard({ content: { rarity: "legendary" } }));
      const stop = new AbortController();
      if (early) stop.abort();
      let ended = 0;
      const said: string[] = [];
      const done = await F.revealAll(cards, { signal: stop.signal, onMoment: (m) => (said.push(`${m.type} ${m.index}`), m.type === "hold" && stop.abort()), end: (all) => void (ended = all.length) });
      stage.destroy();
      return { done, ended, said };
    };
    return [await run(false), await run(true)];
  });
  expect(r).toEqual([{ done: true, ended: 3, said: ["lift 0", "hold 0"] }, { done: true, ended: 3, said: [] }]);
});

test("revealAll stops with false when a card is taken over or removed", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const run = async (meddle: (c: ReturnType<ReturnType<typeof F.mountStage>["addCard"]>) => void) => {
      const stage = F.mountStage(T.host(400, 500), { hidden: true, idle: false });
      const cards = [0, 1].map(() => stage.addCard());
      let ended = false;
      const done = await F.revealAll(cards, { onMoment: (m) => m.type === "lift" && setTimeout(() => meddle(m.card), 30), end: () => (ended = true) });
      stage.destroy();
      return { done, ended };
    };
    return [await run((c) => void F.present(c)), await run((c) => c.remove())];
  });
  expect(r).toEqual([{ done: false, ended: false }, { done: false, ended: false }]);
});

test("with next, revealAll goes on only when told to", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const stage = F.mountStage(T.host(400, 500), { hidden: true, idle: false, reducedMotion: true });
    const cards = [0, 1].map(() => stage.addCard());
    let go = () => {};
    let shown = 0;
    const all = F.revealAll(cards, { next: () => new Promise<void>((r) => (go = r)), onMoment: (m) => m.type === "land" && shown++ });
    await T.until(() => shown === 1);
    await T.wait(250);
    const waited = shown === 1;
    go();
    await T.until(() => shown === 2);
    go();
    return { waited, done: await all, none: await F.revealAll([]) };
  });
  expect(r).toEqual({ waited: true, done: true, none: true });
});

test("glow lights the page around a card in the colour given, on dark and light pages", async ({ page }) => {
  const shot = (background: string, glow: number, glowColor?: string) =>
    page.evaluate(
      async ({ background, glow, glowColor }) => {
        document.body.replaceChildren();
        document.body.style.background = background;
        const stage = F.mountStage(T.host(400, 500), { hidden: true, idle: false, theme: F.flagship });
        const card = stage.addCard({ content: { title: "Lit" }, glowColor, shadow: false });
        card.set({ x: 0, y: 0, inPack: 0, scale: 0.8, glow }, 1);
        await card.load();
        await T.frames(6);
      },
      { background, glow, glowColor },
    ).then(async () => {
      const png = (await page.locator("canvas").first().screenshot()).toString("base64");
      return page.evaluate(async (src) => {
        const img = new Image();
        img.src = `data:image/png;base64,${src}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext("2d")!;
        g.drawImage(img, 0, 0);
        return [...g.getImageData(Math.round(img.width * 0.29), img.height / 2, 1, 1).data].slice(0, 3);
      }, png);
    });
  expect(await shot("#000", 0)).toEqual([0, 0, 0]);
  const [r, g, b] = await shot("#000", 1, "#ff0000");
  expect(r).toBeGreaterThan(40);
  expect(g + b).toBeLessThan(r / 2);
  const onWhite = await shot("#fff", 1, "#0000ff");
  expect(onWhite[2]).toBeGreaterThan(onWhite[0] + 20);
});

test("sizes far out of range are kept within it", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const stage = F.mountStage(T.host(400, 500), { hidden: true, cardWidth: 50, cardResolution: 1, idle: false });
    const card = stage.addCard();
    await card.load();
    const host = T.host(300, 420);
    let ready = false;
    F.mountCard(host, { fit: 40, resolution: 1, idle: false, onReady: () => (ready = true) });
    await T.until(() => ready);
    return { wide: card.room.card, live: T.live(host) };
  });
  expect(r).toEqual({ wide: 2, live: true });
});
