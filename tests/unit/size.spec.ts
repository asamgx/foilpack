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
