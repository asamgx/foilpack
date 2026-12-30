import { cpSync, renameSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));

rmSync(at("dist/playground"), { recursive: true, force: true });
cpSync(at("../playground/site"), at("dist/playground"), { recursive: true });
renameSync(at("dist/playground/customize.html"), at("dist/playground/index.html"));
