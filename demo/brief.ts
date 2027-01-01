export interface Brief {
  name: string;
  code: string;
  kind: "react" | "plain";
  version: string;
  hash: string;
  folder?: string;
  files?: string[];
  font?: string;
}

export const GUIDES = [
  ["getting-started.md", "first pack, with and without React"],
  ["reference.md", "every component, function and option"],
  ["designing.md", "changing the pack, and the range of every number"],
  ["themes.md", "drawing your own card fronts and backs"],
  ["recipes.md", "grids, reveals, sound, Next.js, no WebGL"],
  ["frameworks.md", "React, Next.js, Svelte, Vue and plain JavaScript"],
  ["performance.md", "what it costs and how to measure it"],
  ["troubleshooting.md", "what goes wrong most often"],
] as const;

export const fontFile = (font: string) => `designs/fonts/${font.toLowerCase().replaceAll(" ", "-")}-latin.woff2`;

export function briefFor({ name, code, kind, version, hash, folder, files = [], font }: Brief): string {
  const at = (path: string) => `https://raw.githubusercontent.com/asamgx/foilpack/v${version}/${path}`;
  const pictures = files.filter((f) => code.includes(`"/${f}"`));
  const lettering = font && code.includes(font) ? font : undefined;
  const react = kind === "react";
  const longest = Math.max(2, ...[...code.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = "`".repeat(longest + 1);
  const own = /"\/your-picture-\d+\.(jpg|png)"/.test(code);
  return [
    `# A foil card pack made with foilpack: ${name}`,
    "",
    `foilpack is a browser library that draws a foil pack people tear open, and the cards that come out. The npm package is \`@asamgx/foilpack\`. The code below was written by its playground for version ${version}. Help me put it into my project and change it.`,
    "",
    "## What to know first",
    "",
    "- Install it with `npm install @asamgx/foilpack`. It has no dependencies of its own. Do not install a 3D library for it.",
    react
      ? "- This code uses the React components. Without React, import from `@asamgx/foilpack/core` and use `mountStage`."
      : "- This code uses `@asamgx/foilpack/core`, which has no React in it. In React, import `Stage` and `StageCard` from `@asamgx/foilpack`.",
    react ? '- In Next.js, put `"use client"` at the top of the file.' : "- Run it in the browser, after the element exists. Call `stage.destroy()` when the element goes away.",
    "- The element around it needs a size in CSS. Without one the pack is tiny or does not show.",
    "- To show many cards, put them on one stage. A browser allows only a limited number of canvases of this kind on a page.",
    "- Every number has a range. A value outside it is pulled back in, and the browser console says so.",
    "- Do not guess the name of an option. Look it up in the guides below or in the package's types.",
    ...(pictures.length || own || lettering ? ["", "## Files it needs", "", "Serve them from my own site. In Vite and Next.js that means saving them in the `public` folder.", ""] : []),
    ...pictures.map((p) => `- \`/${p}\`: save it from ${at(`designs/${folder}/${p}`)}`),
    ...(own ? ["- The `/your-picture` paths stand for pictures of mine. Ask me for them."] : []),
    ...(lettering ? [`- The lettering uses the font "${lettering}": ${at(fontFile(lettering))}. Declare it with @font-face and wait for it (\`document.fonts.load\`) before showing the pack, or another font is drawn.`] : []),
    "",
    "## Guides",
    "",
    "They are in the installed package, under `node_modules/@asamgx/foilpack/docs/`:",
    "",
    ...GUIDES.map(([file, about]) => `- \`${file}\`: ${about}`),
    "",
    "They are also at https://foilpack.andrewsam.xyz, and an index for language models is at https://foilpack.andrewsam.xyz/llms.txt.",
    "",
    `To change this design by hand: https://foilpack.andrewsam.xyz/playground/${hash}`,
    "",
    "## The code",
    "",
    `${fence}${react ? "tsx" : "js"}`,
    code.trimEnd(),
    fence,
    "",
  ].join("\n");
}
