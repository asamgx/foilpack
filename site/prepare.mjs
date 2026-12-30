import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Application } from "typedoc";

const site = fileURLToPath(new URL(".", import.meta.url));
const root = fileURLToPath(new URL("../", import.meta.url));
const out = `${site}content/`;
const REPO = "https://github.com/asamgx/foilpack/blob/main/";

const PAGES = {
  ...Object.fromEntries(readdirSync(`${root}docs`).filter((f) => f.endsWith(".md")).map((f) => [`docs/${f}`, `guide/${f}`])),
  "CHANGELOG.md": "project/changelog.md",
  "ROADMAP.md": "project/roadmap.md",
  "CONTRIBUTING.md": "project/contributing.md",
  "playground/CHANGELOG.md": "project/playground-changelog.md",
};

rmSync(out, { recursive: true, force: true });
cpSync(`${site}pages`, out, { recursive: true });

for (const [from, to] of Object.entries(PAGES)) {
  const text = readFileSync(root + from, "utf8").replace(/\]\((?!https?:|#|mailto:)([^)#\s]*)(#[^)\s]*)?\)/g, (_, path, hash = "") => {
    const target = new URL(path, `file:///${from}`).pathname.slice(1);
    if (PAGES[target]) return `](/${PAGES[target].replace(/\.md$/, "")}${hash})`;
    if (!existsSync(root + target)) throw new Error(`${from} links to ${path}, which does not exist`);
    return `](${REPO}${target}${hash})`;
  });
  mkdirSync(dirname(out + to), { recursive: true });
  writeFileSync(out + to, `---\neditFrom: ${from}\n---\n\n${text}`);
}

const api = await Application.bootstrapWithPlugins({
  entryPoints: [`${root}src/index.ts`],
  tsconfig: `${root}tsconfig.json`,
  plugin: ["typedoc-plugin-markdown"],
  readme: "none",
  out: `${out}api`,
  router: "kind",
  excludeInternal: true,
  excludePrivate: true,
  excludeExternals: true,
  githubPages: false,
  hideGenerator: true,
  hidePageHeader: true,
  hideBreadcrumbs: true,
  disableSources: true,
  entryFileName: "index",
  parametersFormat: "table",
  interfacePropertiesFormat: "table",
  typeDeclarationFormat: "table",
  classPropertiesFormat: "table",
  tableColumnSettings: { hideInherited: true, hideOverrides: true, hideModifiers: true, hideSources: true },
  expandObjects: true,
  useCodeBlocks: true,
  pageTitleTemplates: { index: "Full API", member: ({ name }) => name, module: ({ name }) => name },
  logLevel: "Warn",
});
const project = await api.convert();
if (!project) process.exit(1);
await api.generateOutputs(project);

const pages = Object.fromEntries(
  readdirSync(`${out}api`, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) => readdirSync(`${out}api/${d.name}`).map((f) => [f.slice(0, -3), `/api/${d.name}/${f.slice(0, -3)}`])),
);
const left = new Set(Object.keys(pages));
const group = (text, names, collapsed = true) => {
  for (const n of names) if (!left.delete(n)) throw new Error(`site/prepare.mjs lists ${n} under "${text}", which the library does not export`);
  return { text, collapsed, items: names.map((n) => ({ text: n, link: pages[n] })) };
};
const sidebar = [
  group("React components", ["Pack", "Stage", "StageCard", "Card", "PackProps", "StageProps", "StageCardProps", "CardProps"], false),
  group("Without React", ["mountPack", "mountStage", "mountCard", "PackHandle", "StageHandle", "StageCardHandle", "CardHandle"], false),
  group("Moves", ["stack", "rise", "fan", "deal", "pile", "present", "reveal", "revealAll", "flip", "CardPose", "MoveOptions", "RevealOptions", "RevealStep", "RevealMoment"], false),
  group("Options", ["PackOptions", "StageOptions", "StageCardOptions", "CardOptions", "CardContent", "PackDesign", "PackSlot", "PackLogo", "PackCreases", "PackTear", "PackShape", "PackMotion", "StageLight", "PackFinish", "FinishNumbers", "PackPattern", "CardFinish", "CardFace", "ArtSource", "HoloPattern", "CardTexture", "Scheme", "TearDirection"]),
  group("Themes", ["flagship", "classic", "chrome", "arcade", "paper", "playful", "halftone", "ticket", "ticketLime", "ticketViolet", "defineTheme", "Theme", "CardLook"]),
  group("Drawing your own", ["FrameDraw", "FrameInfo", "PackArtInfo", "cover", "wrap", "tracked", "roundRect", "pips", "drawLogo", "surfaceFor", "RARITIES"]),
];
sidebar.push(group("Low level", [...left].sort()));
writeFileSync(`${out}api/sidebar.json`, JSON.stringify(sidebar));
writeFileSync(
  `${out}api/index.md`,
  `# Full API\n\nEverything the package exports, made from the comments in its source. For how the parts fit together, start with the [overview](/guide/reference).\n\n${sidebar.map((g) => `## ${g.text}\n\n${g.items.map((i) => `[\`${i.text}\`](${i.link})`).join(" · ")}\n`).join("\n")}`,
);
