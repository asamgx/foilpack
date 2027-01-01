import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitepress";

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const version = JSON.parse(readFileSync(at("../../package.json"), "utf8")).version;
const apiFile = at("../content/api/sidebar.json");
const api = existsSync(apiFile) ? JSON.parse(readFileSync(apiFile, "utf8")) : [];
const REPO = "https://github.com/asamgx/foilpack";
const ORIGIN = "https://foilpack.andrewsam.xyz";

const main = [
  {
    text: "Start",
    items: [
      { text: "Getting started", link: "/guide/getting-started" },
      { text: "Frameworks", link: "/guide/frameworks" },
      { text: "Built-in styles", link: "/styles" },
      { text: "Playground", link: "/guide/playground" },
    ],
  },
  {
    text: "Guides",
    items: [
      { text: "Recipes", link: "/guide/recipes" },
      { text: "Designing a pack", link: "/guide/designing" },
      { text: "Writing a theme", link: "/guide/themes" },
      { text: "Performance", link: "/guide/performance" },
      { text: "Troubleshooting", link: "/guide/troubleshooting" },
    ],
  },
  { text: "Reference", items: [{ text: "Overview", link: "/guide/reference" }, { text: "Full API", link: "/api/" }] },
  {
    text: "Project",
    items: [
      { text: "Changelog", link: "/project/changelog" },
      { text: "Roadmap", link: "/project/roadmap" },
      { text: "Contributing", link: "/project/contributing" },
    ],
  },
];

export default defineConfig({
  srcDir: "content",
  outDir: "dist",
  title: "foilpack",
  description: "Foil card packs for the web that rip open like the real thing. Gum not included.",
  lang: "en",
  cleanUrls: true,
  ignoreDeadLinks: [/^https?:\/\/localhost/, /^\/playground\//],
  sitemap: { hostname: ORIGIN },
  head: [
    ["link", { rel: "icon", href: "/favicon.ico", sizes: "32x32" }],
    ["link", { rel: "icon", href: "/icon.svg?2", type: "image/svg+xml" }],
    ["link", { rel: "apple-touch-icon", href: "/apple-touch-icon.png" }],
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:image", content: `${ORIGIN}/preview.jpg` }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
  ],
  transformHead: ({ page, assets }) =>
    page === "index.md" ? assets.filter((a) => /\/eye(-foil)?\.[^/]+\.webp$/.test(a)).map((href) => ["link", { rel: "preload", as: "image", type: "image/webp", href }]) : [],
  transformPageData(page) {
    const path = page.relativePath.replace(/(^|\/)index\.md$/, "$1").replace(/\.md$/, "");
    (page.frontmatter.head ??= []).push(
      ["link", { rel: "canonical", href: `${ORIGIN}/${path}` }],
      ...(page.frontmatter.editFrom?.startsWith("docs/") ? [["link", { rel: "alternate", type: "text/markdown", href: `/${path}.md` }] as [string, Record<string, string>]] : []),
      ["meta", { property: "og:title", content: page.title }],
      ["meta", { property: "og:description", content: page.description || "Foil card packs for the web that rip open like the real thing. Gum not included." }],
    );
  },
  themeConfig: {
    logo: { light: "/brand/mark-black.svg", dark: "/brand/mark-white.svg" },
    siteTitle: "foilpack",
    nav: [
      { text: "Guide", link: "/guide/getting-started", activeMatch: "^/guide/(?!reference)" },
      { text: "Styles", link: "/styles" },
      { text: "API", link: "/guide/reference", activeMatch: "^/(api|guide/reference)" },
      { text: "Playground", link: "/playground/", target: "_self" },
      { text: `v${version}`, items: [{ text: "Changelog", link: "/project/changelog" }, { text: "Roadmap", link: "/project/roadmap" }, { text: "npm", link: "https://www.npmjs.com/package/@asamgx/foilpack" }] },
    ],
    sidebar: { "/api/": [{ text: "Reference", items: [{ text: "Overview", link: "/guide/reference" }, { text: "Full API", link: "/api/" }] }, ...api, { text: "Back to the guides", link: "/guide/getting-started" }], "/": main },
    outline: { level: [2, 3] },
    search: {
      provider: "local",
      options: {
        _render: (src, env, md) => {
          const html = md.render(src, env);
          return /^(project|content\/project)\//.test(env.relativePath) ? "" : html;
        },
      },
    },
    socialLinks: [{ icon: "github", link: REPO }],
    editLink: {
      pattern: ({ frontmatter, filePath }) => `https://github.com/asamgx/foilpack/edit/main/${frontmatter.editFrom ?? (filePath.startsWith("api/") ? "src/core/index.ts" : `site/pages/${filePath}`)}`,
      text: "Edit this page",
    },
    footer: { message: "Made with ❤️" },
  },
  vite: {
    publicDir: at("../public"),
    resolve: { alias: [{ find: "@asamgx/foilpack/core", replacement: at("../../src/core/index.ts") }] },
    server: { fs: { allow: [at("../..")] } },
  },
});
