import { expect, test } from "@playwright/test";
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";

function files(dir: string, out: string[] = []) {
  for (const name of readdirSync(dir)) {
    const path = `${dir}/${name}`;
    if (statSync(path).isDirectory()) files(path, out);
    else out.push(path);
  }
  return out;
}

function serve(...args: string[]) {
  return serveFrom("playground", ...args);
}

function serveFrom(folder: string, ...args: string[]) {
  const child = spawn(process.execPath, [`${folder}/bin/foilpack-playground.mjs`, "--no-open", ...args]);
  const url = new Promise<string>((resolve, reject) => {
    let said = "";
    child.stdout.on("data", (d) => {
      said += d;
      const found = /http:\/\/\S+/.exec(said);
      if (found) resolve(found[0]);
    });
    child.on("exit", (code) => reject(new Error(`stopped with code ${code}`)));
  });
  return { child, url };
}

test("the packaged playground holds nothing from other projects", () => {
  const all = files("playground/site");
  expect(all).toContain("playground/site/customize.html");
  const theirs = /wtfsiw|site-look|rethink|archivo|grotesk|manrope/i;
  const ours = /\/(instrument-sans-latin|libre-caslon-condensed-latin|martian-mono-latin|bowlby-one-latin|unbounded-latin|saira-condensed-latin|(tidehorn|moon|eye|gate|knot|core|flux|bloom|field)(-foil)?)-[\w-]+\.(woff2|webp)$/;
  expect(all.filter((f) => theirs.test(f) || (/\.(woff2?|webp|png|jpe?g)$/.test(f) && !ours.test(f)))).toEqual([]);
  expect(all.filter((f) => ours.test(f))).toHaveLength(24);
  for (const font of ["instrument-sans", "libre-caslon-condensed", "martian-mono", "saira-condensed", "bowlby-one", "unbounded"]) expect(readFileSync(`playground/site/${font}-OFL.txt`, "utf8")).toContain("SIL OPEN FONT LICENSE Version 1.1");
  expect(all.filter((f) => theirs.test(readFileSync(f, "utf8")))).toEqual([]);
});

test("the library's package has no command and no playground in it", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  expect(pkg.files).toEqual(["dist", "docs", "CHANGELOG.md"]);
  expect(pkg.bin).toBeUndefined();
});

test("the playground's package ships its command, its pages and its changelog, and depends on nothing", () => {
  const pkg = JSON.parse(readFileSync("playground/package.json", "utf8"));
  expect(pkg.name).toBe("@asamgx/foilpack-playground");
  expect(pkg.files).toEqual(["bin", "site", "CHANGELOG.md"]);
  expect(pkg.bin).toEqual({ "foilpack-playground": "bin/foilpack-playground.mjs" });
  expect(pkg.dependencies ?? {}).toEqual({});
  expect(pkg.peerDependencies ?? {}).toEqual({});
  expect(statSync("playground/bin/foilpack-playground.mjs").mode & 0o111).not.toBe(0);
  expect(readFileSync("playground/bin/foilpack-playground.mjs", "utf8").startsWith("#!/usr/bin/env node\n")).toBe(true);
  expect(readFileSync("playground/LICENSE", "utf8")).toBe(readFileSync("LICENSE", "utf8"));
});

test("the command serves the playground to this computer only and nothing outside its folder", async () => {
  const { child, url } = serve("--port", "0");
  try {
    const base = await url;
    expect(base).toContain("127.0.0.1");
    const page = await fetch(base);
    expect(page.status).toBe(200);
    expect(page.headers.get("content-type")).toContain("text/html");
    const html = await page.text();
    const script = /src="\.\/(assets\/[^"]+\.js)"/.exec(html)?.[1];
    expect(script).toBeTruthy();
    const code = await fetch(base + script);
    expect(code.status).toBe(200);
    expect(code.headers.get("content-type")).toContain("javascript");
    expect((await fetch(`${base}..%2fpackage.json`)).status).toBe(403);
    expect((await fetch(`${base}..%2f..%2fpackage.json`)).status).toBe(403);
    expect((await fetch(`${base}%E0%A4%A`)).status).toBe(400);
    expect((await fetch(`${base}missing.js`)).status).toBe(404);
  } finally {
    child.kill();
  }
});

test("the command takes another port when its usual one is taken, and refuses a port that is not a number", async () => {
  const first = serve();
  const second = serve();
  try {
    const [a, b] = await Promise.all([first.url, second.url]);
    expect(a).not.toBe(b);
    expect((await fetch(b)).status).toBe(200);
  } finally {
    first.child.kill();
    second.child.kill();
  }
  const bad = spawn(process.execPath, ["playground/bin/foilpack-playground.mjs", "--no-open", "--port", "eighty"]);
  let said = "";
  bad.stderr.on("data", (d) => (said += d));
  const code = await new Promise((resolve) => bad.on("exit", resolve));
  expect(code).toBe(1);
  expect(said).toContain("--port needs a whole number");
});

test("the command works from a folder whose path has a hidden part, as npx installs it", async () => {
  const home = mkdtempSync(`${tmpdir()}/foilpack-`);
  const folder = `${home}/.npm/_npx/node_modules/@asamgx/foilpack-playground`;
  cpSync("playground/bin", `${folder}/bin`, { recursive: true });
  cpSync("playground/site", `${folder}/site`, { recursive: true });
  const { child, url } = serveFrom(folder, "--port", "0");
  try {
    const base = await url;
    expect((await fetch(base)).status).toBe(200);
    expect((await fetch(`${base}.hidden`)).status).toBe(403);
  } finally {
    child.kill();
    rmSync(home, { recursive: true, force: true });
  }
});

test("the playground's newest changelog entry is for its own version and names the foilpack it draws with", () => {
  const lib = JSON.parse(readFileSync("package.json", "utf8"));
  const pkg = JSON.parse(readFileSync("playground/package.json", "utf8"));
  const log = readFileSync("playground/CHANGELOG.md", "utf8");
  const entries = log.split(/^## /m).slice(1);
  const newest = entries[0];
  expect(["Unreleased", pkg.version]).toContain(newest.split(/\s/)[0]);
  expect(newest).toContain(`Draws with foilpack ${lib.version}.`);
});
