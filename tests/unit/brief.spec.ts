import { expect, test } from "@playwright/test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { GUIDES, briefFor, fontFile, type Brief } from "../../demo/brief";

const plain: Brief = { name: "Eleven", code: "const a = 1;\n", kind: "react", version: "1.2.3", hash: "#look=Eleven" };

test("the text for an AI names every guide in the library's package", () => {
  expect(GUIDES.map(([file]) => file).sort()).toEqual(readdirSync("docs").sort());
});

test("the text for an AI holds the whole code, even when the code has fences of its own", () => {
  const code = 'const words = "```js";\nconst more = "````";';
  const text = briefFor({ ...plain, code });
  expect(text).toContain(`\`\`\`\`\`tsx\n${code}\n\`\`\`\`\`\n`);
});

test("the text for an AI speaks of files only when the design needs some, and says where they are", () => {
  expect(briefFor(plain)).not.toContain("## Files it needs");
  const text = briefFor({ ...plain, code: 'const cards = [{ art: "/your-picture-1.jpg" }, { art: "/koi.webp" }], font = "Saira Condensed";', font: "Saira Condensed", folder: "tidehorn", files: ["koi.webp", "unused.webp"] });
  expect(text).toContain("`/koi.webp`: save it from https://raw.githubusercontent.com/asamgx/foilpack/v1.2.3/designs/tidehorn/koi.webp");
  expect(text).not.toContain("unused.webp");
  expect(text).toContain("Ask me for them");
  expect(text).toContain("v1.2.3/designs/fonts/saira-condensed-latin.woff2");
});

test("the text for an AI fits the kind of code it carries", () => {
  expect(briefFor(plain)).toContain("use client");
  const text = briefFor({ ...plain, kind: "plain" });
  expect(text).toContain("stage.destroy()");
  expect(text).not.toContain("use client");
});

test("the files the text for an AI points at are in the repository", () => {
  for (const name of readdirSync("designs", { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "fonts").map((d) => d.name)) {
    const source = readFileSync(`designs/${name}/index.ts`, "utf8");
    expect(existsSync(fontFile(/font: "([^"]+)"/.exec(source)![1])), name).toBe(true);
    for (const [, file] of source.matchAll(/^import \w+ from "\.\/(.+\.webp)";$/gm)) expect(existsSync(`designs/${name}/${file}`), file).toBe(true);
  }
});
