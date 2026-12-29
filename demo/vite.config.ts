import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { cpSync, existsSync, readdirSync } from "node:fs";

const siteLook = fileURLToPath(new URL("../reference/site-look/", import.meta.url));
const copySiteLook = {
  name: "copy-site-look",
  closeBundle() {
    if (!existsSync(siteLook)) return;
    const out = fileURLToPath(new URL("./dist/assets/", import.meta.url));
    for (const f of readdirSync(siteLook)) if (/\.(woff2|webp)$/.test(f)) cpSync(siteLook + f, out + f);
  },
};

export default defineConfig({
  plugins: [react(), copySiteLook],
  build: { rollupOptions: { input: Object.fromEntries(["index", "customize", "card", "styles", "stage", "film", "tune"].map((n) => [n, fileURLToPath(new URL(`./${n}.html`, import.meta.url))])) } },
  resolve: {
    alias: [
      { find: /^@asamgx\/foilpack\/core$/, replacement: fileURLToPath(new URL("../src/core/index.ts", import.meta.url)) },
      { find: /^@asamgx\/foilpack$/, replacement: fileURLToPath(new URL("../src/index.ts", import.meta.url)) },
    ],
  },
});
