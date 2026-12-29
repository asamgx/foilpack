import { expect, test } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

// Small is part of fast. These are budgets, not measurements: raise one only on purpose.
const BUDGET_KB = { "dist/index.js": 40, "dist/core.js": 38 };

for (const [file, budget] of Object.entries(BUDGET_KB)) {
  test(`${file} stays under ${budget} KB gzipped`, () => {
    test.skip(!existsSync(file), "run `npm run build` first");
    const kb = gzipSync(readFileSync(file), { level: 9 }).length / 1024;
    expect(kb).toBeLessThan(budget);
  });
}

test("the built core has no runtime dependencies", () => {
  test.skip(!existsSync("dist/core.js"), "run `npm run build` first");
  const code = readFileSync("dist/core.js", "utf8");
  expect(code.match(/^import .* from/gm) ?? []).toEqual([]);
});

// A page that uses one part should not pay for the others. Each case bundles a one-line
// page against the built file, as an app's bundler would, and checks what came along.
const PARTS = {
  "the card's shaders": /u_edgePass/,
  "the pack's shaders": /u_creaseAmt/,
  "the stage": /data-pk-top/,
  "the built-in styles": /ticket-lime|playful|arcade/,
};
const CASES: [string, string, number, (keyof typeof PARTS)[]][] = [
  ["mountPack", "mountPack(document.body, {})", 18, ["the card's shaders", "the stage", "the built-in styles"]],
  ["mountCard", "mountCard(document.body, {})", 11.5, ["the pack's shaders", "the stage", "the built-in styles"]],
];

for (const [name, use, budget, absent] of CASES) {
  test(`a page that only uses ${name} gets under ${budget} KB and none of the rest`, async () => {
    test.skip(!existsSync("dist/core.js"), "run `npm run build` first");
    const { build } = await import("esbuild");
    const out = await build({ stdin: { contents: `import { ${name} } from "./dist/core.js"; ${use};`, resolveDir: process.cwd() }, bundle: true, minify: true, format: "esm", write: false, logLevel: "silent" });
    const code = out.outputFiles[0].text;
    expect(gzipSync(code, { level: 9 }).length / 1024).toBeLessThan(budget);
    for (const part of absent) expect(PARTS[part].test(code), `${part} should be left out`).toBe(false);
  });
}
