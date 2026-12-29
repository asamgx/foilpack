import { readFile } from "node:fs/promises";
import { defineConfig, type Options } from "tsup";

/**
 * Shrinks the shader source inside the bundle: comments out, whitespace collapsed.
 * Lines that start with # (such as #version) keep their own line, as GLSL requires.
 */
function minifyGlsl(body: string) {
  return body
    .replace(/\/\/[^\n]*/g, "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (l.startsWith("#") ? `${l}\n` : `${l} `))
    .join("")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?([{}();,=+\-*/<>?:]) ?/g, "$1")
    .trim();
}

const glsl: NonNullable<Options["esbuildPlugins"]>[number] = {
  name: "minify-glsl",
  setup(build) {
    build.onLoad({ filter: /src\/core\/.*\.ts$/ }, async (args) => {
      const src = await readFile(args.path, "utf8");
      if (!src.includes("/* glsl */")) return;
      return { contents: src.replace(/\/\* glsl \*\/ `([\s\S]*?)`;/g, (_m, body: string) => "`" + minifyGlsl(body) + "`;"), loader: "ts" };
    });
  },
};

export default defineConfig([
  {
    entry: { index: "src/index.ts" },
    format: ["esm"],
    dts: true,
    clean: true,
    minify: true,
    external: ["react", "react-dom"],
    esbuildPlugins: [glsl],
    // The React entry uses hooks, so Next.js must treat it as a client module.
    banner: { js: '"use client";' },
  },
  {
    entry: { core: "src/core/index.ts" },
    format: ["esm"],
    dts: true,
    minify: true,
    esbuildPlugins: [glsl],
  },
]);
