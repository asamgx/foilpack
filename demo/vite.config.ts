import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { cpSync, existsSync, readdirSync } from "node:fs";

// The personal site's look finds its pictures and fonts next to its own script. Once
// bundled, that script lives in assets/, so its files are copied there. The folder is
// local only and may be missing.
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
  // Every demo page is built, so the built demo can be opened on a phone.
  build: { rollupOptions: { input: Object.fromEntries(["index", "customize", "card", "styles", "stage", "film", "tune"].map((n) => [n, fileURLToPath(new URL(`./${n}.html`, import.meta.url))])) } },
  resolve: {
    alias: { foilpack: fileURLToPath(new URL("../src/index.ts", import.meta.url)) },
  },
});
