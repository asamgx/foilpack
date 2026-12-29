/**
 * Where a card's HTML sits on screen: its centre, its two edges as vectors, and its four corners
 * after perspective. Pixels, measured from the middle of the stage, y down.
 */
export interface Placed {
  /** Centre: x, y, z. */
  at: Float64Array;
  /** One pixel along the card's width, as x, y, z. */
  across: Float64Array;
  /** One pixel along the card's height, as x, y, z. */
  down: Float64Array;
  /** The four corners on screen: x0, y0, x1, y1, x2, y2, x3, y3, going round. */
  quad: Float64Array;
  /** The box round those corners: least x, least y, most x, most y. */
  box: Float64Array;
  /** Distance of the viewer from the stage, in pixels. */
  eye: number;
}

/** An empty `Placed` to fill with `placeCard`. */
export function newPlaced(): Placed {
  return { at: new Float64Array(3), across: new Float64Array(3), down: new Float64Array(3), quad: new Float64Array(8), box: new Float64Array(4), eye: 1 };
}

/**
 * Works out where a card of `w` by `h` pixels lands on screen for the same values the stage gives CSS:
 * `perspective(eye) translate3d(x, y, z) rotateY(ry) rotateX(rx) rotateZ(rz) scale(s)`.
 */
export function placeCard(out: Placed, x: number, y: number, z: number, ry: number, rx: number, rz: number, s: number, w: number, h: number, eye: number) {
  const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
  const a = out.across, d = out.down;
  a[0] = (cz * cy + sz * sx * sy) * s;
  a[1] = sz * cx * s;
  a[2] = (-cz * sy + sz * sx * cy) * s;
  d[0] = (-sz * cy + cz * sx * sy) * s;
  d[1] = cz * cx * s;
  d[2] = (sz * sy + cz * sx * cy) * s;
  out.at[0] = x;
  out.at[1] = y;
  out.at[2] = z;
  out.eye = eye;
  const b = out.box;
  b[0] = b[1] = Infinity;
  b[2] = b[3] = -Infinity;
  for (let i = 0; i < 4; i++) {
    const u = (i === 0 || i === 3 ? -0.5 : 0.5) * w, v = (i < 2 ? -0.5 : 0.5) * h;
    const k = eye / Math.max(1e-3, eye - (z + u * a[2] + v * d[2]));
    const px = (out.quad[i * 2] = (x + u * a[0] + v * d[0]) * k), py = (out.quad[i * 2 + 1] = (y + u * a[1] + v * d[1]) * k);
    b[0] = Math.min(b[0], px);
    b[1] = Math.min(b[1], py);
    b[2] = Math.max(b[2], px);
    b[3] = Math.max(b[3], py);
  }
}

/**
 * The point on a card's own surface that shows at a point on screen. Returns false when there is
 * none in front of the viewer, as with a card seen edge on.
 */
export function onCard(card: Placed, sx: number, sy: number, out: Float64Array, at: number): boolean {
  const { at: t, across: a, down: d, eye } = card;
  const m00 = a[0] * eye + sx * a[2], m01 = d[0] * eye + sx * d[2];
  const m10 = a[1] * eye + sy * a[2], m11 = d[1] * eye + sy * d[2];
  const b0 = sx * (eye - t[2]) - t[0] * eye, b1 = sy * (eye - t[2]) - t[1] * eye;
  const det = m00 * m11 - m01 * m10;
  if (Math.abs(det) < 1e-6 * eye * eye) return false;
  const u = (b0 * m11 - m01 * b1) / det, v = (m00 * b1 - b0 * m10) / det;
  if (!(t[2] + u * a[2] + v * d[2] < eye * 0.9)) return false;
  out[at] = u;
  out[at + 1] = v;
  return true;
}

function twice(p: ArrayLike<number>) {
  let area = 0;
  for (let i = 0, n = p.length / 2; i < n; i++) area += p[i * 2] * p[((i + 1) % n) * 2 + 1] - p[((i + 1) % n) * 2] * p[i * 2 + 1];
  return area;
}

/**
 * Takes a four-cornered shape away from a set of convex pieces and returns what is left, still
 * as convex pieces. Each piece and the shape are flat lists of x, y.
 */
export function without(pieces: number[][], shape: ArrayLike<number>): number[][] {
  const turn = twice(shape) < 0 ? -1 : 1;
  const left: number[][] = [];
  for (const piece of pieces) {
    let rest = piece;
    const kept: number[][] = [];
    for (let e = 0; e < 4 && rest.length >= 6; e++) {
      const ax = shape[e * 2], ay = shape[e * 2 + 1], bx = shape[((e + 1) % 4) * 2], by = shape[((e + 1) % 4) * 2 + 1];
      const inside: number[] = [], outside: number[] = [];
      const n = rest.length / 2;
      for (let i = 0; i < n; i++) {
        const px = rest[i * 2], py = rest[i * 2 + 1], qx = rest[((i + 1) % n) * 2], qy = rest[((i + 1) % n) * 2 + 1];
        const sp = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) * turn, sq = ((bx - ax) * (qy - ay) - (by - ay) * (qx - ax)) * turn;
        (sp >= 0 ? inside : outside).push(px, py);
        if (sp >= 0 !== sq >= 0) {
          const f = sp / (sp - sq), ix = px + (qx - px) * f, iy = py + (qy - py) * f;
          inside.push(ix, iy);
          outside.push(ix, iy);
        }
      }
      if (outside.length >= 6) kept.push(outside);
      rest = inside;
    }
    if (rest.length < 6 || Math.abs(twice(rest)) < 0.5) left.push(piece);
    else for (const k of kept) left.push(k);
  }
  return left;
}

/** The CSS `clip-path` that shows only the given pieces of an element `w` by `h`, measured from its middle. */
export function clipOf(pieces: number[][], w: number, h: number): string {
  if (!pieces.length) return "inset(50%)";
  let path = "";
  for (const p of pieces) {
    if (Math.abs(twice(p)) < 16) continue;
    for (let i = 0; i < p.length; i += 2) path += `${i ? "L" : "M"}${Math.round(p[i] + w / 2)} ${Math.round(p[i + 1] + h / 2)}`;
    path += "Z";
  }
  return path ? `path("${path}")` : "inset(50%)";
}
