import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { cpSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { PORT } from "../port";
import { plainJs } from "./plain";

const siteLook = fileURLToPath(new URL("../reference/site-look/", import.meta.url));
const copySiteLook = {
  name: "copy-site-look",
  closeBundle() {
    if (!existsSync(siteLook)) return;
    const out = fileURLToPath(new URL("./dist/assets/", import.meta.url));
    for (const f of readdirSync(siteLook)) if (/\.(woff2|webp)$/.test(f)) cpSync(siteLook + f, out + f);
  },
};

const designs = fileURLToPath(new URL("../designs/fonts/", import.meta.url));
const copyFontLicences = {
  name: "copy-font-licences",
  writeBundle({ dir }: { dir?: string }) {
    for (const f of readdirSync(designs)) if (f.endsWith("-OFL.txt")) cpSync(designs + f, `${dir}/${f}`);
  },
};

const plainSource = {
  name: "plain-source",
  enforce: "pre" as const,
  load(id: string) {
    if (!id.endsWith("?plain")) return null;
    return `export default ${JSON.stringify(plainJs(readFileSync(id.slice(0, -6), "utf8")))}`;
  },
};

const page = (n: string) => fileURLToPath(new URL(`./${n}.html`, import.meta.url));
const PAGES = ["index", "customize", "card", "styles", "stage", "film", "tune"];

export default defineConfig(({ mode }) => {
  const packaged = mode === "package";
  return {
    base: "./",
    server: { port: PORT },
    plugins: [plainSource, react(), copyFontLicences, ...(packaged ? [] : [copySiteLook])],
    build: packaged
      ? { outDir: fileURLToPath(new URL("../playground/site/", import.meta.url)), emptyOutDir: true, rollupOptions: { input: { customize: page("customize") } } }
      : { rollupOptions: { input: Object.fromEntries(PAGES.map((n) => [n, page(n)])) } },
    resolve: {
      alias: [
        ...(packaged ? [{ find: /^\.\/extra-looks$/, replacement: fileURLToPath(new URL("./no-extra-looks.ts", import.meta.url)) }] : []),
        { find: /^@asamgx\/foilpack\/core$/, replacement: fileURLToPath(new URL("../src/core/index.ts", import.meta.url)) },
        { find: /^@asamgx\/foilpack$/, replacement: fileURLToPath(new URL("../src/index.ts", import.meta.url)) },
      ],
    },
  };
});
