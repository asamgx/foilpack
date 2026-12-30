import { expect, test } from "@playwright/test";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const names = readdirSync("designs", { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "fonts").map((d) => d.name);

test("every design is in the one list that the website and the playground show", () => {
  const list = readFileSync("designs/index.ts", "utf8");
  const listed = /DESIGNS: Design\[\] = \[(.+)\]/.exec(list)![1].split(", ");
  expect([...listed].sort()).toEqual([...names].sort());
  for (const page of ["demo/customize.tsx", "site/.vitepress/theme/table.ts"]) expect(readFileSync(page, "utf8")).toMatch(/import \{ DESIGNS\b.* \} from ".*\/designs"/);
});

for (const name of names)
  test(`${name} can be copied out: its theme needs only foilpack, and its pictures and font are here`, () => {
    const theme = readFileSync(`designs/${name}/theme.ts`, "utf8");
    expect([...theme.matchAll(/from "(.+)"/g)].map((m) => m[1])).toEqual(["@asamgx/foilpack"]);
    expect(theme).toContain(`export const ${name} = defineTheme(`);
    expect(theme).toContain(`name: "${name}"`);
    const index = readFileSync(`designs/${name}/index.ts`, "utf8");
    const pictures = readdirSync(`designs/${name}`).filter((f) => f.endsWith(".webp"));
    for (const file of pictures) expect(index).toContain(`"${file}": `);
    const font = /font: "(.+)"/.exec(index)![1];
    expect(theme).toContain(`'${font}'`);
    expect(readFileSync("designs/fonts/fonts.css", "utf8")).toContain(`font-family: "${font}"`);
    expect(existsSync(`designs/fonts/${font.toLowerCase().replaceAll(" ", "-")}-OFL.txt`)).toBe(true);
  });
