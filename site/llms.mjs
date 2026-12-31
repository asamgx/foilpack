import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = `${root}site/dist/`;
const SITE = "https://foilpack.andrewsam.xyz/";
const REPO = "https://github.com/asamgx/foilpack/blob/main/";
const read = (path) => readFileSync(root + path, "utf8");
const write = (path, text) => writeFileSync(dist + path, text);

const readme = read("README.md");
const about = /^# foilpack\n[\s\S]*?\n(Foil card packs .+)\n/m.exec(readme)[1];
const guides = [...readme.matchAll(/^- \[(.+)\]\(docs\/(.+)\.md\): (.+)$/gm)].map(([, title, name, what]) => ({ title, name, what }));
const missing = readdirSync(`${root}docs`).filter((f) => !guides.some((g) => `${g.name}.md` === f));
if (missing.length) throw new Error(`README.md does not list ${missing.join(", ")} under Documentation`);

const linked = (text) =>
  text.replace(/\]\((?!https?:|#|mailto:)([^)#\s]*)(#[^)\s]*)?\)/g, (_, path, hash = "") => {
    const target = new URL(path, "file:///docs/").pathname.slice(1);
    return target.startsWith("docs/") ? `](${SITE}${target.replace("docs/", "guide/")}${hash})` : `](${REPO}${target}${hash})`;
  });
const pages = guides.map((g) => ({ ...g, text: linked(read(`docs/${g.name}.md`)) }));
mkdirSync(`${dist}guide`, { recursive: true });
for (const p of pages) write(`guide/${p.name}.md`, p.text);

const names = /DESIGNS: Design\[\] = \[(.+)\]/.exec(read("designs/index.ts"))[1].split(", ");
const designs = names.map((name) => {
  const index = read(`designs/${name}/index.ts`), theme = read(`designs/${name}/theme.ts`);
  const [title, what, font] = ["label", "from", "font"].map((key) => new RegExp(`^  ${key}: "(.+)",$`, "m").exec(index)[1]);
  const pictures = readdirSync(`${root}designs/${name}`).filter((f) => f.endsWith(".webp"));
  const stage = /^  stage: \{ (.+) \},$/m.exec(index)?.[1];
  mkdirSync(`${dist}designs/${name}`, { recursive: true });
  for (const f of pictures) cpSync(`${root}designs/${name}/${f}`, `${dist}designs/${name}/${f}`);
  write(
    `designs/${name}.md`,
    `# ${title}

${what}

This is the source of a finished foilpack design: a pack and its cards. \`theme.ts\` needs only \`@asamgx/foilpack\` and can be copied whole. \`index.ts\` holds the words, the cards and the pictures; its \`Design\` type is ${REPO}designs/design.ts.

To use it, give a stage \`theme={look.theme}\` and \`design={{ ...look.words, ...look.design }}\`, and give each \`StageCard\` one entry of \`look.deck\`.${stage ? ` The stage also needs \`${stage}\`, for the shape of these cards.` : ""} Load the font "${font}" before mounting. To see it, open ${SITE}playground/#look=${title}
${pictures.length ? `\n## Pictures\n\nA file ending in \`-foil\` is the mask of the picture with the same name: red is metal, green is holo, blue is raised. Save them where your page can load them, such as \`public/\`, and use their addresses in place of the imports at the top of \`index.ts\`.\n\n${pictures.map((f) => `- ${SITE}designs/${name}/${f}`).join("\n")}\n` : "\nIt has no pictures: everything is drawn in code.\n"}
## theme.ts

\`\`\`ts
${theme.trim()}
\`\`\`

## index.ts

\`\`\`ts
${index.trim()}
\`\`\`
`,
  );
  return { name, title, what };
});

const llms = `# foilpack

> ${about}

Install it with \`npm install @asamgx/foilpack\`. There are two entry points: \`@asamgx/foilpack\` has the React components and everything else, and \`@asamgx/foilpack/core\` is the same without React. The npm package holds these guides in \`docs/\` and a comment on every option in its types.

All the guides in one file: ${SITE}llms-full.txt

## Guides

${guides.map((g) => `- [${g.title}](${SITE}guide/${g.name}.md): ${g.what}`).join("\n")}

## Finished designs, with their source

${designs.map((d) => `- [${d.title}](${SITE}designs/${d.name}.md): ${d.what}`).join("\n")}

## Optional

- [Changelog](https://raw.githubusercontent.com/asamgx/foilpack/main/CHANGELOG.md): what changed in each version.
- [Playground](${SITE}playground/): a control for every setting, which writes your choices out as code. For people, not for reading.
`;
write("llms.txt", llms);
write("llms-full.txt", `${llms}\n${pages.map((p) => `---\n\nSource: ${SITE}guide/${p.name}.md\n\n${p.text.trim()}\n`).join("\n")}`);

const all = [llms, ...pages.map((p) => p.text), ...designs.map((d) => readFileSync(`${dist}designs/${d.name}.md`, "utf8"))].join("\n");
for (const [, path] of all.matchAll(/https:\/\/foilpack\.andrewsam\.xyz\/([\w/.-]+\.(?:md|txt|webp))/g)) if (!existsSync(dist + path)) throw new Error(`the pages for language models link to ${path}, which the site does not have`);
