import { expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import ts from "typescript";

const pages = ["README.md", ...readdirSync("docs").filter((f) => f.endsWith(".md")).map((f) => `docs/${f}`)];
const blocks = pages.flatMap((page) =>
  [...readFileSync(page, "utf8").matchAll(/```tsx?\n([\s\S]*?)```/g)]
    .map((m, i) => ({ page, index: i + 1, code: m[1] }))
    .filter((b) => /^("use client";\s*)?import /.test(b.code)),
);

test("the documentation has code to check", () => {
  expect(blocks.length).toBeGreaterThan(10);
});

test("every complete example in the documentation compiles", () => {
  const dir = "node_modules/.cache/foilpack-docs";
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const files = blocks.map((b, i) => {
    const file = `${dir}/block-${i}.tsx`;
    writeFileSync(file, b.code);
    return file;
  });
  const root = process.cwd();
  const program = ts.createProgram(files, {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ["lib.es2022.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    baseUrl: root,
    paths: { "@asamgx/foilpack": ["./src/index.ts"], "@asamgx/foilpack/core": ["./src/core/index.ts"] },
  });
  const wrong = ts
    .getPreEmitDiagnostics(program)
    .filter((d) => d.file && files.some((f) => d.file!.fileName.endsWith(f)))
    .map((d) => {
      const block = blocks[files.findIndex((f) => d.file!.fileName.endsWith(f))];
      const line = d.file!.getLineAndCharacterOfPosition(d.start ?? 0).line + 1;
      return `${block.page}, code block ${block.index}, line ${line}: ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`;
    });
  expect(wrong).toEqual([]);
});
