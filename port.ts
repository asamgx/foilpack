import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const file = fileURLToPath(new URL("./.port", import.meta.url));

export const PORT = Number(process.env.FOILPACK_PORT || (existsSync(file) ? readFileSync(file, "utf8").trim() : 5199));
