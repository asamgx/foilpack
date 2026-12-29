#!/usr/bin/env node
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { extname, isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../site/", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const args = process.argv.slice(2);
const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

if (args.includes("--help") || args.includes("-h")) {
  console.log(`foilpack playground: design a pack and its cards, then copy the settings as code.

  npx @asamgx/foilpack-playground [--port <number>] [--no-open]

  --port <number>   Port to serve on. Default 5177; if it is taken, a free one is used.
  --no-open         Do not open a browser.

It serves files from this package on this computer only (127.0.0.1) and sends nothing anywhere.`);
  process.exit(0);
}

const asked = value("--port");
const port = asked === undefined ? 5177 : Number(asked);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error(`foilpack-playground: --port needs a whole number from 0 to 65535, got "${asked}".`);
  process.exit(1);
}

const server = createServer(async (req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  } catch {
    return void res.writeHead(400).end("Bad address");
  }
  const file = join(root, path === "/" ? "customize.html" : path);
  const inside = relative(root, file);
  if (isAbsolute(inside) || inside.split(sep).some((part) => part.startsWith("."))) return void res.writeHead(403).end("Not allowed");
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-cache" }).end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
});

function ready() {
  const url = `http://127.0.0.1:${server.address().port}/`;
  console.log(`foilpack playground: ${url}\nPress Ctrl+C to stop.`);
  if (args.includes("--no-open")) return;
  const [cmd, ...rest] = process.platform === "darwin" ? ["open", url] : process.platform === "win32" ? ["cmd", "/c", "start", "", url] : ["xdg-open", url];
  spawn(cmd, rest, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}

server.once("error", (err) => {
  if (err.code !== "EADDRINUSE" || asked !== undefined) {
    console.error(`foilpack-playground: could not start on port ${port}: ${err.message}`);
    process.exit(1);
  }
  server.once("error", (again) => {
    console.error(`foilpack-playground: could not start: ${again.message}`);
    process.exit(1);
  });
  server.listen(0, "127.0.0.1", ready);
});
server.listen(port, "127.0.0.1", ready);
