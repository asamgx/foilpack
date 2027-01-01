import { expect, test, type Page } from "@playwright/test";

const svg = (inside: string, box = "0 0 100 100", more = "") => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${box}" width="200" height="200" ${more}>${inside}</svg>`;

const CORNERS = '<path d="M0 0h4v4h-4zM96 96h4v4h-4z"/>';

const FILES: Record<string, string> = {
  "plain shapes": svg('<circle cx="25" cy="25" r="25"/><rect x="50" y="50" width="50" height="50" rx="12"/><ellipse cx="80" cy="20" rx="20" ry="10"/><polygon points="0,100 20,60 40,100"/>'),
  "every kind of curve": svg(CORNERS + '<path transform="translate(20 20) scale(.6)" d="M0 50C0 0 50 0 50 50S100 100 100 50L100 0Q75 30 60 10T20 5a10 15 30 1 0-10 20A20 20 0 0010 40h-10z"/>'),
  "arc flags written without spaces": svg('<path d="M10 50a40 40 0 0180 0a40 40 0 01-80 0zM0 0h5v5h-5zM95 95h5v5h-5z"/>'),
  "a hole by the even-odd rule": svg('<path fill-rule="evenodd" d="M0 0H100V100H0ZM20 20H80V80H20ZM40 40H60V60H40Z"/>'),
  "a hole by winding": svg('<path d="M0 0H100V100H0ZM30 30V70H70V30Z"/>'),
  "groups that turn, flip and scale": svg(CORNERS + '<g transform="translate(50 50) rotate(30)"><g transform="scale(-1 1)"><path d="M-40 -20H10V20H-40Z"/><circle cx="25" r="15"/></g></g><path transform="matrix(.5 0 .2 .5 0 50)" d="M0 0h60v60h-60z"/>'),
  "overlapping shapes that wind opposite ways": svg('<path d="M0 0H70V70H0Z"/><path d="M30 30V100H100V30Z"/>'),
  "a symbol used twice": svg('<defs><symbol id="s"><path d="M0 0H30V50H0Z"/></symbol></defs><use href="#s"/><use xlink:href="#s" x="70" y="50"/>'),
  "colours from a style sheet": svg('<style>.a{fill:none}.b,.c{fill:#c00}</style><path class="a" d="M0 0H100V100H0Z"/><path class="b" d="M0 0H40V100H0Z"/><path class="c" d="M60 0H100V100H60Z"/>'),
  "lines only": svg('<g fill="none" stroke="#000" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5L50 95L95 5"/><line x1="5" y1="50" x2="95" y2="50"/></g>'),
};

const compare = (page: Page, text: string) =>
  page.evaluate(async (text) => {
    const [{ readLogo }, { drawLogo }] = await Promise.all([import("/logo.ts" as string), import("/test.ts" as string).then(() => (window as unknown as { F: { drawLogo: (...a: unknown[]) => void } }).F)]);
    const read = readLogo(text);
    if ("problem" in read) return { problem: read.problem as string };
    const N = 200;
    const sheet = () => Object.assign(document.createElement("canvas"), { width: N, height: N }).getContext("2d")!;
    const ours = sheet();
    drawLogo(ours, read.logo, N / 2, N / 2, N, "#000");
    const theirs = sheet();
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
    await img.decode();
    theirs.drawImage(img, 0, 0, N, N);
    const a = ours.getImageData(0, 0, N, N).data, b = theirs.getImageData(0, 0, N, N).data;
    let differ = 0, inked = 0;
    for (let i = 3; i < a.length; i += 4) {
      if (Math.abs(a[i] - b[i]) > 128) differ++;
      if (b[i] > 128) inked++;
    }
    return { differ: differ / inked, note: read.note as string | undefined };
  }, text);

for (const [name, text] of Object.entries(FILES))
  test(`an SVG logo is stamped as the browser draws it: ${name}`, async ({ page }) => {
    await page.goto("/test.html");
    const seen = await compare(page, text);
    expect(seen.problem).toBeUndefined();
    expect(seen.note).toBeUndefined();
    expect(seen.differ).toBeLessThan(0.02);
  });

test("light shapes on a dark one are cut out of it, and a page-sized background is left off", async ({ page }) => {
  await page.goto("/test.html");
  const cut = svg('<path fill-rule="evenodd" d="M0 0H100V100H0ZM30 30H70V70H30Z"/>');
  const at = (text: string) =>
    page.evaluate(async (text) => {
      const { readLogo } = await import("/logo.ts" as string);
      const { logo } = readLogo(text);
      const ctx = document.createElement("canvas").getContext("2d")!;
      const shape = new Path2D(logo.path);
      return [[50, 50], [10, 10], [90, 50]].map(([x, y]) => ctx.isPointInPath(shape, x, y));
    }, text);
  expect(await at(cut)).toEqual([false, true, true]);
  expect(await at(svg('<circle cx="50" cy="50" r="50" fill="#102040"/><path fill="#fff" d="M30 30H70V70H30Z"/>'))).toEqual([false, false, true]);
  expect(await at(svg('<rect width="100" height="100" fill="#fff"/><path d="M40 40H60V60H40Z"/>'))).toEqual([true, true, true]);
  expect(await at(svg('<path fill="#fff" d="M0 0H100V100H0Z" transform="scale(.5)"/>'))).toEqual([true, true, true]);
});

test("a file that cannot be stamped says why, and nothing in it runs", async ({ page }) => {
  await page.goto("/test.html");
  const said = (text: string) => page.evaluate(async (text) => {
    const { readLogo } = await import("/logo.ts" as string);
    const read = readLogo(text);
    return String(read.problem ?? read.note);
  }, text);
  expect(await said("not a drawing")).toContain("SVG file");
  expect(await said(svg(""))).toContain("no shape");
  expect(await said(svg("<text>Name</text>"))).toContain("Create outlines");
  expect(await said(svg('<path d="M0 0H9V9Z"/><text>Name</text>'))).toContain("text in this file was left out");
  await said(svg('<script>window.ran = 1</script><path d="M0 0H9V9Z" onload="window.ran = 1"/><image href="x:" onerror="window.ran = 1"/>', "0 0 9 9", 'onload="window.ran = 1"'));
  expect(await page.evaluate(() => "ran" in window)).toBe(false);
});
