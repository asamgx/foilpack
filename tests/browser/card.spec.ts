import { expect, test } from "./setup";

test("a card mounts, reports ready, and flips", async ({ page, seen }) => {
  const r = await page.evaluate(async () => {
    const flips: boolean[] = [];
    let ready = 0;
    const host = T.host(300, 420);
    const card = F.mountCard(host, { theme: F.flagship, content: { title: "First light" }, idle: false, onReady: () => ready++, onFlip: (f) => flips.push(f) });
    await T.until(() => ready > 0);
    card.flip();
    await T.wait(900);
    card.flip(false);
    await T.wait(900);
    return { webgl: card.webgl, live: T.live(host), ready, flips };
  });
  expect(r).toEqual({ webgl: true, live: true, ready: 1, flips: [true, false] });
  expect(seen.messages).toEqual([]);
});

test("toBlob gives a PNG of the card at the asked width", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const card = F.mountCard(T.host(300, 420), { theme: F.flagship, content: { title: "First light" }, idle: false });
    await T.wait(500);
    await T.frames(3);
    const blob = (await card.toBlob({ width: 400 }))!;
    const bmp = await createImageBitmap(blob);
    return { type: blob.type, size: blob.size, width: bmp.width, tall: bmp.height > bmp.width };
  });
  expect(r.type).toBe("image/png");
  expect(r.size).toBeGreaterThan(2000);
  expect(r.width).toBe(400);
  expect(r.tall).toBe(true);
});

test("printed colour comes out as it went in", async ({ page }) => {
  const rgb = await page.evaluate(async () => {
    const fill = (color: string) => (ctx: CanvasRenderingContext2D, info: { width: number; height: number }) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, info.width, info.height);
    };
    const face = { color: fill("#ffc936"), mask: fill("#000") };
    const card = F.mountCard(T.host(300, 420), { front: face, back: face, frame: false, finish: { metal: 0, holo: 0, coat: 0, rough: 1 }, texture: "none", idle: false, shadow: false });
    await T.wait(500);
    await T.frames(3);
    const bmp = await createImageBitmap((await card.toBlob({ width: 300, tilt: { x: 0, y: 0 } }))!);
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(bmp, 0, 0);
    return [...ctx.getImageData(bmp.width >> 1, bmp.height >> 1, 1, 1).data].slice(0, 3);
  });
  const want = [0xff, 0xc9, 0x36];
  rgb.forEach((v, i) => expect(Math.abs(v - want[i]), `channel ${i} of ${rgb}`).toBeLessThan(24));
});

test("a picture that fails to load is asked for once and reported once", async ({ page, seen }) => {
  let asked = 0;
  page.on("request", (r) => void (r.url().includes("/no-such-picture.png") && asked++));
  const live = await page.evaluate(async () => {
    const host = T.host(300, 420);
    const card = F.mountCard(host, { theme: F.flagship, art: "/no-such-picture.png", content: { title: "No picture" } });
    await T.wait(1500);
    return card.webgl && T.live(host);
  });
  expect(live).toBe(true);
  expect(asked).toBe(1);
  expect(seen.warnings().filter((w) => w.includes("foilpack"))).toHaveLength(1);
});

test("card settings outside their limits do not break it", async ({ page, seen }) => {
  const live = await page.evaluate(async () => {
    const host = T.host(300, 420);
    const card = F.mountCard(host, { thickness: 99, bend: -5, shadow: 12, tiltRange: 40, light: { angle: 1e6, exposure: 0 }, finish: { metal: 9, holo: 9, coat: 9, rough: 9 } });
    await T.wait(500);
    await T.frames(3);
    card.flip();
    await T.wait(600);
    await T.frames(3);
    return T.live(host);
  });
  expect(live).toBe(true);
  expect(seen.errors()).toEqual([]);
  expect(seen.warnings().length).toBeGreaterThan(5);
});

test("content with no theme to lay it out is pointed out, once", async ({ page, seen }) => {
  await page.evaluate(async () => {
    F.mountCard(T.host(300, 420), { content: { title: "Lost" } });
    F.mountCard(T.host(300, 420), { art: "/no-such-picture.png" });
    await T.wait(600);
    await T.frames(3);
  });
  expect(seen.warnings()).toHaveLength(1);
  expect(seen.warnings()[0]).toContain("no theme");
});

test("under holo the picture keeps its light and dark", async ({ page }) => {
  const r = await page.evaluate(async () => {
    const halves = (ctx: CanvasRenderingContext2D, info: { width: number; height: number }) => {
      ctx.fillStyle = "#101010";
      ctx.fillRect(0, 0, info.width, info.height);
      ctx.fillStyle = "#f0f0f0";
      ctx.fillRect(0, 0, info.width / 2, info.height);
    };
    const plain = (ctx: CanvasRenderingContext2D, info: { width: number; height: number }) => {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, info.width, info.height);
    };
    const face = { color: halves, mask: plain };
    const card = F.mountCard(T.host(300, 420), { front: face, back: face, frame: false, finish: "holo", holoPattern: "lines", idle: false, shadow: false });
    await T.wait(600);
    await T.frames(3);
    const bmp = await createImageBitmap((await card.toBlob({ width: 300, tilt: { x: 0, y: 0 } }))!);
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(bmp, 0, 0);
    const mean = (x: number) => {
      const d = ctx.getImageData(x, bmp.height * 0.3, 40, 120).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      return sum / (d.length / 4);
    };
    return { light: mean(bmp.width * 0.2), dark: mean(bmp.width * 0.68) };
  });
  expect(r.light).toBeGreaterThan(195);
  expect(r.dark).toBeLessThan(75);
});

test("textureDepth changes how strongly a texture shows, and 0 is the same as no texture", async ({ page }) => {
  const [none, zero, one, three] = await page.evaluate(async () => {
    const shot = async (o: Parameters<typeof F.mountCard>[1]) => {
      const host = T.host(300, 400);
      let ready = false;
      const card = F.mountCard(host, { front: { color: (ctx, i) => ((ctx.fillStyle = "#777"), ctx.fillRect(0, 0, i.width, i.height)) }, finish: "satin", idle: false, onReady: () => (ready = true), ...o });
      await T.until(() => ready);
      const bitmap = await createImageBitmap((await card.toBlob({ tilt: { x: 0.3, y: 0.2 }, width: 300 }))!);
      const cv = document.createElement("canvas");
      cv.width = cv.height = 100;
      const ctx = cv.getContext("2d")!;
      ctx.drawImage(bitmap, -bitmap.width / 2 + 50, -bitmap.height / 2 + 50);
      const d = ctx.getImageData(0, 0, 100, 100).data;
      let rough = 0;
      for (let i = 4; i < d.length; i += 4) rough += Math.abs(d[i] - d[i - 4]);
      card.destroy();
      return rough / 10000;
    };
    return [await shot({}), await shot({ texture: "linen", textureDepth: 0 }), await shot({ texture: "linen" }), await shot({ texture: "linen", textureDepth: 3 })];
  });
  expect(zero).toBeCloseTo(none, 1);
  expect(one).toBeGreaterThan(none);
  expect(three).toBeGreaterThan(one * 1.3);
});
