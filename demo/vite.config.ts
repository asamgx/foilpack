import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  // Every demo page is built, so the built demo can be opened on a phone.
  build: { rollupOptions: { input: Object.fromEntries(["index", "card", "styles", "stage", "film", "tune"].map((n) => [n, fileURLToPath(new URL(`./${n}.html`, import.meta.url))])) } },
  resolve: {
    alias: { foilpack: fileURLToPath(new URL("../src/index.ts", import.meta.url)) },
  },
});
