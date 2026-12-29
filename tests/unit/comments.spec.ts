import { expect, test } from "@playwright/test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import ts from "typescript";

const DIRECTIVE = /eslint-disable|@ts-ignore|@ts-expect-error|^\/\* glsl \*\/$|@__PURE__/;
const MOST_NOTES = 20;

function sources(dir: string, out: string[] = []) {
  for (const name of readdirSync(dir)) {
    const path = `${dir}/${name}`;
    if (name === "node_modules" || name === "dist" || name === "examples") continue;
    if (statSync(path).isDirectory()) sources(path, out);
    else if (/\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

function comments(file: string) {
  const text = readFileSync(file, "utf8");
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const docs = new Set<number>();
  const exported = (n: ts.Node) => ts.isStatement(n) && !!(ts.getCombinedModifierFlags(n as unknown as ts.Declaration) & ts.ModifierFlags.Export);
  const note = (n: ts.Node) => {
    for (const r of ts.getLeadingCommentRanges(text, n.getFullStart()) ?? []) if (text.startsWith("/**", r.pos)) docs.add(r.pos);
  };
  const visit = (n: ts.Node, visible: boolean) => {
    const top = exported(n);
    const member = ts.isPropertySignature(n) || ts.isMethodSignature(n) || ts.isPropertyDeclaration(n) || ts.isMethodDeclaration(n);
    if (file.startsWith("src/") && (top || (visible && member))) note(n);
    const body = top && (ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isClassDeclaration(n));
    const within = visible && (ts.isTypeLiteralNode(n) || ts.isIntersectionTypeNode(n) || ts.isUnionTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n));
    ts.forEachChild(n, (c) => visit(c, body || within));
  };
  visit(src, false);

  const found = new Map<number, string>();
  const walk = (n: ts.Node) => {
    if (n.kind !== ts.SyntaxKind.JsxText) {
      for (const r of ts.getLeadingCommentRanges(text, n.getFullStart()) ?? []) found.set(r.pos, text.slice(r.pos, r.end));
      for (const r of ts.getTrailingCommentRanges(text, n.getEnd()) ?? []) found.set(r.pos, text.slice(r.pos, r.end));
    }
    n.getChildren(src).forEach(walk);
  };
  walk(src);
  const list = [...found].map(([pos, body]) => ({ body, doc: docs.has(pos) }));
  for (const shader of text.matchAll(/\/\* glsl \*\/ `([\s\S]*?)`;/g)) for (const c of shader[1].matchAll(/\/\/[^\n]*/g)) list.push({ body: c[0], doc: false });
  return list;
}

const all = ["src", "demo", "tests"].flatMap((d) => sources(d)).flatMap((file) => comments(file).map((c) => ({ file, ...c })));
const notes = all.filter((c) => c.body.startsWith("// why: "));

test("the only comments are public documentation, tool directives and why-notes", () => {
  const stray = all.filter((c) => !c.doc && !DIRECTIVE.test(c.body) && !c.body.startsWith("// why: "));
  expect(stray.map((c) => `${c.file}: ${c.body.slice(0, 80)}`)).toEqual([]);
});

test("why-notes stay few and short", () => {
  expect(notes.length).toBeLessThanOrEqual(MOST_NOTES);
  expect(notes.filter((n) => n.body.includes("\n") || n.body.length > 280).map((n) => n.file)).toEqual([]);
});

const PUBLIC = ["src/core/types.ts", "src/core/card.ts", "src/core/stage.ts", "src/core/theme.ts", "src/core/scheme.ts", "src/react/Pack.tsx", "src/react/Card.tsx", "src/react/Stage.tsx"];
const INTERNAL = new Set(["CardElements", "Face", "CardDraw", "PaintedFaces"]);

test("every exported name, and every option on it, has a doc comment", () => {
  const bare: string[] = [];
  for (const file of PUBLIC) {
    const text = readFileSync(file, "utf8");
    const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const has = (n: ts.Node) => (ts.getLeadingCommentRanges(text, n.getFullStart()) ?? []).some((r) => text.startsWith("/**", r.pos));
    src.forEachChild((n) => {
      if (!ts.isStatement(n) || !(ts.getCombinedModifierFlags(n as unknown as ts.Declaration) & ts.ModifierFlags.Export)) return;
      const named = n as unknown as { name?: ts.Identifier; declarationList?: ts.VariableDeclarationList };
      const name = named.name?.text ?? named.declarationList?.declarations[0]?.name.getText(src) ?? "?";
      if (!has(n)) bare.push(`${file}: ${name}`);
      if (ts.isInterfaceDeclaration(n) && !INTERNAL.has(name)) for (const m of n.members) if (!has(m)) bare.push(`${file}: ${name}.${m.name?.getText(src)}`);
    });
  }
  expect(bare).toEqual([]);
});
