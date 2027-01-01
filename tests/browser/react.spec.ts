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

for (const name of ["Pack", "Stage"] as const) {
  for (const piece of ["art", "artMask"] as const) {
    test(`a ${name} is printed again when ${piece} is swapped for another canvas`, async ({ page }) => {
      await page.goto("/test.html");
      const seen = await page.evaluate(
        async ({ name, piece, root }) => {
          const load = (path: string) => import(path);
          const [react, dom, lib] = await Promise.all([load("/@id/react"), load("/@id/react-dom/client"), load(`/@fs${root}/src/index.ts`)]);
          const { createElement } = react.default ?? react;
          const { createRoot } = dom.default ?? dom;
          const host = document.body.appendChild(document.createElement("div"));
          host.style.cssText = "width:400px;height:500px";
          const canvas = (id: string) => Object.assign(document.createElement("canvas"), { width: 64, height: 64, id });
          const printed: string[] = [];
          const draw = (_: unknown, info: { art?: HTMLCanvasElement }) => void (info.art?.id && printed.push(info.art.id));
          const view = createRoot(host);
          const show = async (picture: HTMLCanvasElement, fresh = true) => {
            view.render(createElement(lib[name], { design: { draw, [piece]: picture } }));
            const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
            for (let i = 0; i < 200 && fresh && !printed.includes(picture.id); i++) await wait(100);
            await wait(700);
            return printed.splice(0);
          };
          const first = canvas("first");
          const second = canvas("second");
          return { first: await show(first), swapped: await show(second), same: await show(second, false) };
        },
        { name, piece, root: process.cwd() },
      );
      expect(seen.first).toContain("first");
      expect(seen.swapped).toContain("second");
      expect(seen.same).toEqual([]);
    });
  }
}
