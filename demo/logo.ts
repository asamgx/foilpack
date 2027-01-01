import type { PackLogo } from "@asamgx/foilpack";

type Matrix = [number, number, number, number, number, number];
type Segment = [number, number] | [number, number, number, number, number, number];
interface Line {
  from: [number, number];
  to: Segment[];
  closed: boolean;
}
interface Shape {
  lines: Line[];
  light: boolean;
}
export type LogoRead = { logo: PackLogo; note?: string } | { problem: string };

const BOX = 100;
const LONGEST = 120_000;
const SKIPPED = new Set(["defs", "clipPath", "mask", "symbol", "pattern", "marker", "title", "desc", "metadata", "style", "script", "foreignObject"]);
const times = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];

function transformOf(text: string | null): Matrix {
  let m: Matrix = [1, 0, 0, 1, 0, 0];
  for (const [, name, inside] of (text ?? "").matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const a = (inside.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    const r = ((a[0] ?? 0) * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    if (name === "matrix" && a.length === 6) m = times(m, a as Matrix);
    if (name === "translate") m = times(m, [1, 0, 0, 1, a[0] ?? 0, a[1] ?? 0]);
    if (name === "scale") m = times(m, [a[0] ?? 1, 0, 0, a[1] ?? a[0] ?? 1, 0, 0]);
    if (name === "rotate") m = times(times(times(m, [1, 0, 0, 1, a[1] ?? 0, a[2] ?? 0]), [c, s, -s, c, 0, 0]), [1, 0, 0, 1, -(a[1] ?? 0), -(a[2] ?? 0)]);
    if (name === "skewX") m = times(m, [1, 0, Math.tan(r), 1, 0, 0]);
    if (name === "skewY") m = times(m, [1, Math.tan(r), 0, 1, 0, 0]);
  }
  return m;
}

function arc(x0: number, y0: number, rx: number, ry: number, turn: number, large: boolean, sweep: boolean, x: number, y: number): Segment[] {
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (!rx || !ry) return [[x, y]];
  if (x0 === x && y0 === y) return [];
  const p = (turn * Math.PI) / 180, c = Math.cos(p), s = Math.sin(p);
  const hx = (x0 - x) / 2, hy = (y0 - y) / 2, ux = c * hx + s * hy, uy = -s * hx + c * hy;
  const grow = Math.sqrt(Math.max(1, (ux / rx) ** 2 + (uy / ry) ** 2));
  rx *= grow;
  ry *= grow;
  const under = (rx * uy) ** 2 + (ry * ux) ** 2;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - under) / under));
  const mx = (k * rx * uy) / ry, my = (-k * ry * ux) / rx;
  const cx = c * mx - s * my + (x0 + x) / 2, cy = s * mx + c * my + (y0 + y) / 2;
  const a0 = Math.atan2((uy - my) / ry, (ux - mx) / rx);
  let da = Math.atan2((-uy - my) / ry, (-ux - mx) / rx) - a0;
  if (sweep && da < 0) da += Math.PI * 2;
  if (!sweep && da > 0) da -= Math.PI * 2;
  const n = Math.ceil(Math.abs(da) / (Math.PI / 2) - 1e-6), step = da / n, t = (4 / 3) * Math.tan(step / 4);
  const at = (ex: number, ey: number) => [cx + c * rx * ex - s * ry * ey, cy + s * rx * ex + c * ry * ey] as const;
  return Array.from({ length: n }, (_, i): Segment => {
    const a = a0 + i * step, b = a + step;
    return [
      ...at(Math.cos(a) - t * Math.sin(a), Math.sin(a) + t * Math.cos(a)),
      ...at(Math.cos(b) + t * Math.sin(b), Math.sin(b) - t * Math.cos(b)),
      ...(i === n - 1 ? ([x, y] as const) : at(Math.cos(b), Math.sin(b))),
    ];
  });
}

const TAKES: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

export function readPath(d: string): Line[] {
  const out: Line[] = [];
  let at = 0, x = 0, y = 0, command = "", before = "", hx = 0, hy = 0;
  let line: Line | undefined;
  const take = (pattern: RegExp) => {
    pattern.lastIndex = at;
    const found = pattern.exec(d);
    if (found) at = pattern.lastIndex;
    return found?.[1];
  };
  const number = () => take(/[\s,]*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/iy);
  for (;;) {
    const letter = take(/[\s,]*([mlhvcsqtaz])/iy);
    if (letter) command = letter;
    else if (!command || /z/i.test(command)) return out;
    const kind = command.toUpperCase(), near = command !== kind;
    const a: number[] = [];
    for (let i = 0; i < TAKES[kind]; i++) {
      const v = kind === "A" && (i === 3 || i === 4) ? take(/[\s,]*([01])/y) : number();
      if (v === undefined) return out;
      a.push(Number(v));
    }
    if (kind === "Z") {
      if (line) {
        line.closed = true;
        [x, y] = line.from;
        line = undefined;
      }
      before = kind;
      continue;
    }
    const ox = near ? x : 0, oy = near ? y : 0;
    if (kind === "M") {
      x = a[0] + ox;
      y = a[1] + oy;
      out.push((line = { from: [x, y], to: [], closed: false }));
      command = near ? "l" : "L";
      before = kind;
      continue;
    }
    if (!out.length) return out;
    if (!line) out.push((line = { from: [x, y], to: [], closed: false }));
    const sx = x, sy = y, smooth = (of: string) => (of.includes(before) ? [2 * sx - hx, 2 * sy - hy] : [sx, sy]);
    if (kind === "H") line.to.push([(x = a[0] + ox), y]);
    else if (kind === "V") line.to.push([x, (y = a[0] + oy)]);
    else if (kind === "L") line.to.push([(x = a[0] + ox), (y = a[1] + oy)]);
    else if (kind === "A") line.to.push(...arc(sx, sy, a[0], a[1], a[2], !!a[3], !!a[4], (x = a[5] + ox), (y = a[6] + oy)));
    else {
      const p = a.map((v, i) => v + (i % 2 ? oy : ox));
      if (kind === "C" || kind === "S") {
        const [x1, y1] = kind === "C" ? p : smooth("CS"), [x2, y2, ex, ey] = p.slice(-4);
        line.to.push([x1, y1, (hx = x2), (hy = y2), (x = ex), (y = ey)]);
      } else {
        [hx, hy] = kind === "Q" ? p : smooth("QT");
        [x, y] = p.slice(-2);
        line.to.push([sx + (2 / 3) * (hx - sx), sy + (2 / 3) * (hy - sy), x + (2 / 3) * (hx - x), y + (2 / 3) * (hy - y), x, y]);
      }
    }
    before = kind;
  }
}

function outline(el: Element): string {
  const n = (name: string) => parseFloat(el.getAttribute(name) ?? "") || 0;
  const oval = (cx: number, cy: number, rx: number, ry: number) => (rx > 0 && ry > 0 ? `M${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}Z` : "");
  switch (el.localName) {
    case "path": return el.getAttribute("d") ?? "";
    case "circle": return oval(n("cx"), n("cy"), n("r"), n("r"));
    case "ellipse": return oval(n("cx"), n("cy"), n("rx"), n("ry"));
    case "line": return `M${n("x1")} ${n("y1")}L${n("x2")} ${n("y2")}`;
    case "polyline": return `M${el.getAttribute("points") ?? ""}`;
    case "polygon": return `M${el.getAttribute("points") ?? ""}Z`;
    case "rect": {
      const x = n("x"), y = n("y"), w = n("width"), h = n("height");
      if (!(w > 0 && h > 0)) return "";
      const rx = Math.min(w / 2, n("rx") || n("ry")), ry = Math.min(h / 2, n("ry") || n("rx"));
      if (!rx || !ry) return `M${x} ${y}h${w}v${h}h${-w}Z`;
      const c = `${rx} ${ry} 0 0 1`;
      return `M${x + rx} ${y}h${w - 2 * rx}a${c} ${rx} ${ry}v${h - 2 * ry}a${c} ${-rx} ${ry}h${2 * rx - w}a${c} ${-rx} ${-ry}v${2 * ry - h}a${c} ${rx} ${-ry}Z`;
    }
  }
  return "";
}

const moved = (lines: Line[], m: Matrix): Line[] => {
  const each = (s: number[]) => s.map((_, i) => (i % 2 ? m[1] * s[i - 1] + m[3] * s[i] + m[5] : m[0] * s[i] + m[2] * s[i + 1] + m[4]));
  return lines.map((l) => ({ ...l, from: each(l.from) as [number, number], to: l.to.map((s) => each(s) as Segment) }));
};

function corners(line: Line): [number, number][] {
  const out: [number, number][] = [line.from];
  for (const s of line.to) {
    const [x0, y0] = out[out.length - 1];
    if (s.length === 2) out.push(s);
    else
      for (let i = 1; i <= 12; i++) {
        const t = i / 12, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
        out.push([a * x0 + b * s[0] + c * s[2] + e * s[4], a * y0 + b * s[1] + c * s[3] + e * s[5]]);
      }
  }
  return out;
}
const area = (p: [number, number][]) => p.reduce((sum, [x, y], i) => sum + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) / 2;
function holds(p: [number, number][], [x, y]: [number, number]) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
  return inside;
}
function reversed(line: Line): Line {
  const ends = [line.from, ...line.to.map((s) => s.slice(-2) as [number, number])];
  return { ...line, from: ends[ends.length - 1], to: line.to.map((s, i): Segment => (s.length === 2 ? ends[i] : [s[2], s[3], s[0], s[1], ...ends[i]])).reverse() };
}

// why: the library fills by winding, so holes have to run the other way round, whichever rule the file was drawn with.
function wound(lines: Line[], evenOdd: boolean, way: 1 | -1): Line[] {
  const all = lines.map(corners), areas = all.map(area);
  if (!evenOdd) {
    const largest = areas.reduce((best, a, i) => (Math.abs(a) > Math.abs(areas[best]) ? i : best), 0);
    return Math.sign(areas[largest]) === way ? lines : lines.map(reversed);
  }
  return lines.map((line, i) => {
    const deep = all.filter((p, j) => j !== i && Math.abs(areas[j]) > Math.abs(areas[i]) && holds(p, all[i][0])).length;
    return Math.sign(areas[i]) === (deep % 2 ? -way : way) ? line : reversed(line);
  });
}

function bounds(lines: Line[]) {
  const points = lines.flatMap(corners);
  let [x0, y0] = points[0], [x1, y1] = points[0];
  for (const [x, y] of points) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function lightness(colour: string): number {
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillStyle = colour;
  const [r, g, b] = /^#/.test(ctx.fillStyle) ? [1, 3, 5].map((i) => parseInt(ctx.fillStyle.toString().slice(i, i + 2), 16)) : (ctx.fillStyle.match(/[\d.]+/g) ?? []).map(Number);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

export function readLogo(text: string): LogoRead {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const root = doc.documentElement;
  if (root.localName !== "svg" || doc.querySelector("parsererror")) return { problem: "A logo has to be an SVG file. A photo or a PNG can go across the pack as its picture instead." };
  const rules = new Map<string, string>();
  for (const sheet of doc.querySelectorAll("style"))
    for (const [, names, body] of (sheet.textContent ?? "").replace(/\/\*[^]*?\*\//g, "").matchAll(/([^{}]+)\{([^}]*)\}/g)) for (const name of names.split(",")) rules.set(name.trim(), `${rules.get(name.trim()) ?? ""};${body}`);
  const filled: (Shape & { evenOdd: boolean })[] = [];
  const drawn: { lines: Line[]; wide: number }[] = [];
  const left = new Set<string>();

  const visit = (el: Element, m: Matrix, from: Record<string, string>, deep: number): void => {
    if (SKIPPED.has(el.localName) || deep > 40) return;
    const css = [rules.get(el.localName), ...[...el.classList].map((c) => rules.get(`.${c}`)), el.id && rules.get(`#${el.id}`), el.getAttribute("style")].filter(Boolean).join(";");
    const own = Object.fromEntries([...css.matchAll(/([\w-]+)\s*:\s*([^;]+)/g)].map(([, k, v]) => [k, v.replace("!important", "").trim()]));
    const say = (k: string) => own[k] ?? el.getAttribute(k) ?? undefined;
    if (say("display") === "none" || say("visibility") === "hidden" || say("opacity") === "0") return;
    const look = { ...from };
    for (const k of ["fill", "stroke", "stroke-width", "fill-rule", "color"]) if (say(k) && say(k) !== "inherit") look[k] = say(k)!;
    const here = times(m, transformOf(el.getAttribute("transform")));
    if (el.localName === "use") {
      const id = (el.getAttribute("href") ?? el.getAttributeNS("http://www.w3.org/1999/xlink", "href") ?? "").replace(/^#/, "");
      const target = id && doc.getElementById(id);
      if (!target) return;
      const there = times(here, [1, 0, 0, 1, parseFloat(el.getAttribute("x") ?? "") || 0, parseFloat(el.getAttribute("y") ?? "") || 0]);
      return target.localName === "symbol" ? [...target.children].forEach((c) => visit(c, there, look, deep + 1)) : visit(target, there, look, deep + 1);
    }
    if (el.localName === "text") return void left.add("text");
    if (el.localName === "image") return void left.add("pictures");
    const lines = moved(readPath(outline(el)).filter((l) => l.to.length), here);
    if (lines.length) {
      const fill = look.fill === "currentColor" ? (look.color ?? "#000") : look.fill;
      if (fill !== "none" && fill !== "transparent" && el.localName !== "line") filled.push({ lines, evenOdd: look["fill-rule"] === "evenodd", light: !fill.startsWith("url") && lightness(fill) > 0.85 });
      else if (look.stroke && look.stroke !== "none") drawn.push({ lines, wide: (parseFloat(look["stroke-width"] ?? "") || 1) * Math.sqrt(Math.abs(here[0] * here[3] - here[1] * here[2])) });
    }
    for (const child of el.children) visit(child, here, look, deep + 1);
  };
  visit(root, [1, 0, 0, 1, 0, 0], { fill: "#000" }, 0);

  const size = (root.getAttribute("viewBox") ?? `0 0 ${parseFloat(root.getAttribute("width") ?? "")} ${parseFloat(root.getAttribute("height") ?? "")}`).split(/[\s,]+/).map(Number);
  const page = size[2] * size[3];
  if (filled.length + drawn.length > 1 && filled[0]?.lines.length === 1 && Math.abs(area(corners(filled[0].lines[0]))) >= page * 0.98) filled.shift();

  const wordless = "Turn its words into shapes first. Design apps call this Create outlines, Outline stroke or Flatten.";
  if (!filled.length && !drawn.length) return { problem: left.has("text") ? `This file holds text, not shapes. ${wordless}` : "There is no shape in this file to stamp." };
  const mode = filled.length ? "fill" : "stroke";
  if (mode === "fill" && drawn.length) left.add("thin lines");
  const dark = filled.filter((s) => !s.light);
  const lines = filled.length
    ? filled.flatMap((s, i) => {
        const cut = s.light && dark.length > 0 && filled.slice(0, i).some((b) => !b.light && b.lines.some((l) => holds(corners(l), s.lines[0].from)));
        return wound(s.lines, s.evenOdd, cut ? -1 : 1);
      })
    : drawn.flatMap((s) => s.lines);

  const around = bounds(lines);
  const widest = mode === "stroke" ? Math.max(...drawn.map((s) => s.wide)) : 0;
  const k = BOX / (Math.max(around.w, around.h) + widest || 1);
  const fitted = moved(lines, [k, 0, 0, k, BOX / 2 - (around.x + around.w / 2) * k, BOX / 2 - (around.y + around.h / 2) * k]);
  const short = (s: number[]) => s.map((v) => Math.round(v * 100) / 100).join(" ");
  const path = fitted.map((l) => `M${short(l.from)}${l.to.map((s) => (s.length === 2 ? "L" : "C") + short(s)).join("")}${l.closed ? "Z" : ""}`).join("");
  if (path.length > LONGEST) return { problem: "This file has too much detail to stamp. A simpler version of the logo will look better at this size too." };
  return {
    logo: mode === "fill" ? { path, mode } : { path, mode, strokeWidth: Math.round(widest * k * 10) / 10 },
    note: left.size ? `The ${[...left].join(" and ")} in this file ${left.size > 1 || !left.has("text") ? "were" : "was"} left out. ${left.has("text") || left.has("thin lines") ? wordless.replace("its words", "them") : ""}`.trim() : undefined,
  };
}
