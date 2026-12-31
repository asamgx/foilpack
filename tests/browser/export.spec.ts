import { expect, test, type Locator, type Page } from "@playwright/test";
import { build } from "esbuild";
import { globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";

const DESIGNS: Record<string, string> = {
  "a changed Flagship": `#words.title=${encodeURIComponent('A "b" & <c> {d} \\ `e` ${f}')}&words.lot=&colors.0=#224466&tear.ragged=1.5&light.angle=-40&finish.metal=0.4&layout.title.off=true&move.stagger=10&move.stiffness=200&card.shadowOff=Off&cardFinish.holo=1&cardAspect=2&count=3&cards.1.title=${encodeURIComponent('It\'s "two"')}`,
  "Tidehorn, a ready-made design": "#look=Tidehorn&words.title=Mine&cards.0.title=Renamed",
  "Relics, a ready-made design": "#look=Relics&words.title=Mine&cards.0.title=Renamed",
  "Machines, a ready-made design": "#look=Machines&cards.0.title=Renamed",
  "Eleven, a ready-made design": "#look=Eleven&cards.0.title=Renamed",
  "Longwave, a ready-made design": "#look=Longwave&cards.0.title=Renamed",
  "Orbit, a ready-made design": "#look=Orbit&cards.0.number=1%2C950",
  "a pack that shows its cards one at a time": "#look=Flagship&count=2&opening=One+at+a+time",
  "Ticket with a picture": "#look=Ticket+lime&art=Sample+picture&artMask=Sample+foil&move.bring=reveal&cards.0.art=None",
  "no theme": "#look=Default&logo=None&glow=Off",
  "an own ground": "#example=Own+ground",
  "own printing": "#example=Own+printing",
  "an own card theme": "#example=Own+card+theme",
  "own card faces": "#example=Own+card+faces",
  "an own move": "#example=Own+move",
};
const PICTURES = Object.fromEntries(globSync("designs/*/*.webp").map((path) => [path.split("/").at(-1)!, path]));
const alias = { "@asamgx/foilpack/core": resolve("src/core/index.ts"), "@asamgx/foilpack": resolve("src/index.ts") };

const TAPPED = new Set(["a changed Flagship", "an own move"]);

const settled = (card: Locator) =>
  card.evaluate(async (e) => {
    const read = () => {
      const pose = e.parentElement!.style.transform;
      return { scale: Number(/ scale\(([\d.]+)\)/.exec(pose)?.[1] ?? NaN), turn: Number(/rotateY\(([-\d.]+)rad/.exec(pose)?.[1] ?? NaN) };
    };
    let was = read();
    for (let still = 0; still < 5; ) {
      for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r));
      const now = read();
      still = Math.abs(now.scale - was.scale) < 0.01 && Math.abs(now.turn - was.turn) < 0.02 ? still + 1 : 0;
      was = now;
    }
    return { scale: was.scale, side: Math.sign(Math.cos(was.turn)) };
  });

async function written(page: Page, address: string, form: string) {
  await page.goto("about:blank");
  await page.goto(`/customize.html${address}`);
  await page.waitForSelector("canvas");
  await page.getByRole("button", { name: "Get the code" }).locator("visible=true").click();
  await page.getByRole("button", { name: form, exact: true }).click();
  return (await page.locator(".settings pre").textContent())!;
}

async function run(page: Page, code: string, kind: "react" | "plain") {
  code = code.replace(/"\/([\w-]+\.webp)"/g, (_, file) => `"data:image/webp;base64,${readFileSync(PICTURES[file], "base64")}"`);
  const shown = kind === "react" ? `${code}\nimport { createRoot } from "react-dom/client";\ncreateRoot(document.getElementById("pack")!).render(<CardPack />);` : code;
  const out = await build({ stdin: { contents: shown, loader: kind === "react" ? "tsx" : "js", resolveDir: process.cwd() }, bundle: true, write: false, format: "iife", jsx: "automatic", alias, define: { "process.env.NODE_ENV": '"production"' } });
  await page.goto("about:blank");
  const place = /<div id="pack".*<\/div>/.exec(code)?.[0] ?? '<div id="pack"></div>';
  await page.setContent(`<body style="margin:0;background:#445">${place}</body>`);
  await page.addScriptTag({ content: out.outputFiles[0].text });
}

for (const [name, address] of Object.entries(DESIGNS))
  test(`the code for ${name} runs as copied, in React and without it`, async ({ page }) => {
    test.slow(TAPPED.has(name) || address.startsWith("#look=Eleven"));
    const said: string[] = [];
    page.on("pageerror", (e) => said.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && !m.location().url.endsWith("/favicon.ico")) said.push(m.text());
    });
    const count = /count=(\d+)/.exec(address)?.[1] ?? (/Tidehorn|Relics|Machines|Eleven|Longwave/.test(address) ? "4" : "5");
    for (const [form, kind] of [["React", "react"], ["Plain JavaScript", "plain"]] as const) {
      const code = await written(page, address, form);
      expect(code).not.toContain("your function");
      await run(page, code, kind);
      const cards = page.locator('button[aria-label]:not([aria-label="Open the pack"])');
      await expect(cards).toHaveCount(Number(count));
      const stage = (await page.locator("canvas").boundingBox())!;
      expect(stage.width).toBe(await page.evaluate(() => document.body.clientWidth));
      await page.getByRole("button", { name: "Open the pack" }).press("Enter");
      await page.waitForFunction(() => document.querySelector("[data-pk-open]") !== null);
      const second = cards.nth(1);
      await expect(second).toBeVisible();
      if (address.startsWith("#look=Eleven")) {
        await expect(page.locator("[data-walkout]")).toBeAttached({ timeout: 60000 });
        await page.mouse.click(5, 5);
        await expect(page.locator("[data-walkout]")).toHaveCount(0);
      }
      if (!TAPPED.has(name)) continue;
      await expect.poll(async () => (await settled(second)).scale, { timeout: 40000 }).toBeLessThan(0.8);
      let now = await settled(second);
      await expect(async () => {
        await second.click();
        now = await settled(second);
        expect(now.scale).toBeGreaterThan(0.8);
      }).toPass({ timeout: 40000 });
      await second.click();
      expect((await settled(second)).side).toBe(-now.side);
      await second.click();
      expect((await settled(second)).side).toBe(now.side);
    }
    expect(said).toEqual([]);
  });

test("the React code passes strict type checking", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium", "the text is the same in every browser");
  const dir = "node_modules/.cache/foilpack-export";
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const files: string[] = [];
  for (const address of Object.values(DESIGNS)) {
    files.push(`${dir}/design-${files.length}.tsx`);
    writeFileSync(files.at(-1)!, await written(page, address, "React"));
  }
  const program = ts.createProgram(files, {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ["lib.es2022.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    noUnusedLocals: true,
    skipLibCheck: true,
    noEmit: true,
    baseUrl: process.cwd(),
    paths: { "@asamgx/foilpack": ["./src/index.ts"] },
  });
  const wrong = ts
    .getPreEmitDiagnostics(program)
    .filter((d) => d.file && files.some((f) => d.file!.fileName.endsWith(f)))
    .map((d) => `${d.file!.fileName.split("/").at(-1)}: ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`);
  expect(wrong).toEqual([]);
});

test("a design file saved in the playground opens again, and a wrong one changes nothing", async ({ page }) => {
  const file = await written(page, "#look=Paper&page=moss&words.title=Kept&cards.2.title=Third", "Design file");
  await written(page, "", "Design file");
  const status = page.getByRole("status");
  const open = (name: string, text: string) => page.locator('input[accept*="json"]').setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(text) });
  await open("wrong.json", '{"some":"file"}');
  await expect(status).toContainText("not a foilpack design");
  await open("other.json", file.replace("Paper", "Velvet"));
  await expect(status).toContainText("Velvet");
  expect(await page.evaluate(() => location.hash)).toBe("");
  await open("design.json", file);
  await expect(status).toHaveText("Design opened.");
  await expect.poll(() => page.evaluate(() => location.hash)).toBe("#look=Paper&page=moss&words.title=Kept&cards.2.title=Third");
});
