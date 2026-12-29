// Bundles each page the way a production build would and reports what goes over the wire.
import { build } from "esbuild";
import { gzipSync, brotliCompressSync } from "node:zlib";
for (const name of ["foilpack", "three"]) {
  const out = await build({ entryPoints: [`demo/bench/${name}.ts`], bundle: true, minify: true, format: "esm", write: false, treeShaking: true, target: "es2022", logLevel: "silent" });
  const code = out.outputFiles[0].contents;
  console.log(`${name}: ${(code.length / 1024).toFixed(1)} KB minified, ${(gzipSync(code, { level: 9 }).length / 1024).toFixed(1)} KB gzip, ${(brotliCompressSync(code).length / 1024).toFixed(1)} KB brotli`);
}
