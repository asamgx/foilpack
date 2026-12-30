import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));

test("nothing is installed alongside the package unless asked for", () => {
  expect(pkg.dependencies ?? {}).toEqual({});
  for (const peer of Object.keys(pkg.peerDependencies ?? {})) expect(pkg.peerDependenciesMeta?.[peer]?.optional, `${peer} must be an optional peer`).toBe(true);
});

test("the version is the same in the package, the lock file and the code", () => {
  expect(readFileSync("src/core/index.ts", "utf8")).toContain(`VERSION = "${pkg.version}"`);
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  expect(lock.version).toBe(pkg.version);
  expect(lock.packages[""].version).toBe(pkg.version);
});

test("both packages point at the repository npm is told to trust, and the publish workflow keeps its name", () => {
  const playground = JSON.parse(readFileSync("playground/package.json", "utf8"));
  for (const p of [pkg, playground]) expect(p.repository.url).toBe("git+https://github.com/asamgx/foilpack.git");
  const workflow = readFileSync(".github/workflows/publish.yml", "utf8");
  expect(workflow).toContain("id-token: write");
  expect(workflow.match(/npm publish/g)?.length).toBe(2);
  expect(workflow).toContain('tags: ["v*", "playground-v*"]');
});

test("the newest changelog entry is for this version", () => {
  const first = /^## (\S+)/m.exec(readFileSync("CHANGELOG.md", "utf8"))?.[1];
  expect(["Unreleased", pkg.version]).toContain(first);
});
