// Our own pack: a canvas, no WebGL. The foil's creases are lit once from three sides; tilting blends the three.
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const calm = () => document.documentElement.dataset.calm === "1" || matchMedia("(prefers-reduced-motion: reduce)").matches;
const RATIO = 1.62, FIT = 0.62, CRIMP = 0.07, TEAR = 0.115;

// Fewer creases where there are small words: the line at the top and the stub
const smoothPrint = (v) => 1 - 0.85 * Math.exp(-(((v - 0.168) / 0.028) ** 2)) - (v > 0.67 && v < 0.8 ? 0.6 : 0);

function foil(seed, W, H) {
  const r = rng(seed * 7919 + 13), z = new Float32Array(W * H), folds = [];
  for (let i = 0; i < 46; i++) {
    const end = i < 20, x = r(), y = end ? (r() < 0.5 ? CRIMP + r() * 0.05 : 1 - CRIMP - r() * 0.05) : 0.15 + r() * 0.7, a = end ? Math.PI / 2 + (r() - 0.5) * 1.1 : r() * Math.PI;
    folds.push({ x: x * W, y: y * H, c: Math.cos(a), s: Math.sin(a), long: W * (0.1 + r() * (end ? 0.3 : 0.24)), wide: W * (0.006 + r() * 0.022), tall: (r() < 0.5 ? -1 : 1) * (1.1 + r() * 2.5) });
  }
  const grid = Array.from({ length: 13 * 20 }, r);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H, i = y * W + x, e = Math.min(v, 1 - v);
    if (e < CRIMP) { z[i] = Math.sin(u * W * 0.92) * 0.9; continue; }
    // Air inside, held at the ends; pleats where it's held; soft dents
    const puff = Math.pow(1 - Math.pow(Math.abs(2 * u - 1), 5), 0.6) * Math.min(1, Math.sqrt((e - CRIMP) / 0.16));
    let h = puff * W * 0.055 + Math.sin(u * 58 + Math.sin(u * 17) * 2.4) * 2.3 * Math.exp(-(e - CRIMP) / 0.045);
    const gx = u * 11.99, gy = v * 18.99, a = gx | 0, b = gy | 0, s = (t) => t * t * (3 - 2 * t), fx = s(gx - a), fy = s(gy - b);
    h += mix(mix(grid[b * 13 + a], grid[b * 13 + a + 1], fx), mix(grid[(b + 1) * 13 + a], grid[(b + 1) * 13 + a + 1], fx), fy) * 3.4;
    z[i] = h;
  }
  for (const f of folds) {
    const R = f.long + f.wide * 4;
    for (let y = Math.max(CRIMP * H + 1, f.y - R) | 0; y < Math.min(H * (1 - CRIMP) - 1, f.y + R); y++) for (let x = Math.max(0, f.x - R) | 0; x < Math.min(W, f.x + R); x++) {
      const dx = x - f.x, dy = y - f.y, along = Math.abs(dx * f.c + dy * f.s) / f.long, off = Math.abs(dy * f.c - dx * f.s) / f.wide;
      if (along < 1 && off < 4) z[y * W + x] += f.tall * Math.exp(-off) * (1 - along * along) * smoothPrint(y / H);
    }
  }
  const maps = { shade: null, shine: [] }, lights = [-0.62, 0, 0.62], out = [canvas(W, H), canvas(W, H), canvas(W, H), canvas(W, H)], px = out.map((c) => c.getContext("2d").createImageData(W, H));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, dx = (z[y * W + Math.min(W - 1, x + 1)] - z[y * W + Math.max(0, x - 1)]) * 0.62, dy = (z[Math.min(H - 1, y + 1) * W + x] - z[Math.max(0, y - 1) * W + x]) * 0.62;
    const n = 1 / Math.hypot(dx, dy, 1), nx = -dx * n, ny = -dy * n, q = i * 4;
    const d = clamp(0.5 + (nx * -0.35 + ny * -0.6 + n * 0.72) * 0.74 - 0.05, 0.12, 1);
    px[0].data[q] = px[0].data[q + 1] = px[0].data[q + 2] = d * 255; px[0].data[q + 3] = 255;
    lights.forEach((l, k) => {
      // The half-way light, a wide sheen and a hard glint; the slope tints it, like oil on foil
      const hx = l * 0.6, hy = -0.36, hz = 0.72, a = Math.max(0, (nx * hx + ny * hy + n * hz) / Math.hypot(hx, hy, hz)), s = Math.pow(a, 10) * 0.2 + Math.pow(a, 46) * 0.5 + (a > 0.985 ? (a - 0.985) * 34 : 0), hue = (nx * 2.2 + ny * 1.4 + l) * 3;
      px[k + 1].data[q] = s * (215 + 40 * Math.cos(hue)); px[k + 1].data[q + 1] = s * (215 + 40 * Math.cos(hue + 2.1)); px[k + 1].data[q + 2] = s * (215 + 40 * Math.cos(hue + 4.2)); px[k + 1].data[q + 3] = 255;
    });
  }
  out.forEach((c, i) => c.getContext("2d").putImageData(px[i], 0, 0));
  maps.shade = out[0]; maps.shine = out.slice(1);
  const jag = Array.from({ length: 41 }, () => (r() - 0.5) * 0.011);
  return { ...maps, tear: (u) => { const p = clamp(u) * 40, a = Math.min(39, p | 0); return TEAR + mix(jag[a], jag[a + 1], p - a) + Math.sin(u * 5 + seed) * 0.004; } };
}

export function mountOwnPack(host, { draw, seed = 1, glow = "#fff", onOpen, onTear } = {}) {
  host.style.cssText += ";position:relative;aspect-ratio:4/5;touch-action:pan-y;user-select:none;-webkit-user-select:none";
  const box = `position:absolute;left:50%;top:50%;height:${FIT * 100}%;aspect-ratio:1/${RATIO};transform:translate(-50%,-50%)`;
  host.innerHTML = `<div style="position:absolute;left:50%;top:50%;width:95%;aspect-ratio:1;transform:translate(-50%,-50%);opacity:0;pointer-events:none;background:radial-gradient(closest-side,${glow},color-mix(in srgb,${glow} 45%,transparent) 32%,color-mix(in srgb,${glow} 12%,transparent) 66%,transparent)"></div><div class="slot" style="${box}"></div><canvas style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas><button type="button" aria-label="Tear the pack open" style="${box};background:none;border:0;padding:0;cursor:grab;border-radius:6px"></button>`;
  const [light, slot, view, button] = host.children, ctx = view.getContext("2d");
  let maps, art, words, front, W, H, scale, open = 0, goal = null, tilt = [0, 0], want = [0, 0], fly = 0, sag = 0, raf = 0, last = 0, seen = true, dead = false, done = false, dirty = true;
  const prepare = () => {
    const r = host.getBoundingClientRect(); if (!r.width) return;
    scale = Math.min(2, devicePixelRatio || 1); view.width = r.width * scale; view.height = r.height * scale;
    H = Math.round(r.height * FIT * scale); W = Math.round(H / RATIO);
    maps ??= foil(seed, 330, Math.round(330 * RATIO));
    art = canvas(W, H); draw(art.getContext("2d"), { width: W, height: H, crimp: H * CRIMP });
    words = canvas(W, H); draw(words.getContext("2d"), { width: W, height: H, crimp: H * CRIMP, layer: "text" }); front = canvas(W, H); dirty = true; wake();
  };
  const light3 = () => {
    const c = front.getContext("2d"), t = clamp(tilt[0], -1, 1);
    c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.drawImage(art, 0, 0);
    c.globalCompositeOperation = "multiply"; c.drawImage(maps.shade, 0, 0, W, H);
    c.globalCompositeOperation = "screen";
    [clamp(-t), 1 - Math.abs(t), clamp(t)].forEach((a, i) => { if (a > 0.01) { c.globalAlpha = a; c.drawImage(maps.shine[i], 0, 0, W, H); } });
    // One broad band of light that runs against the tilt
    c.globalAlpha = 1; const x = W * (0.5 - t * 0.75), g = c.createLinearGradient(x - W * 0.35, 0, x + W * 0.35, H * 0.3 + tilt[1] * H * 0.2);
    g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, "rgba(255,255,255,.17)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalAlpha = 0.85; c.drawImage(words, 0, 0); c.globalAlpha = 1;
    // Pinked edges
    c.globalCompositeOperation = "destination-in"; c.beginPath(); const n = 34, d = W * 0.013;
    c.moveTo(0, d); for (let i = 0; i <= n; i++) c.lineTo((i / n) * W, i % 2 ? 0 : d);
    for (let i = n; i >= 0; i--) c.lineTo((i / n) * W, H - (i % 2 ? 0 : d));
    c.closePath(); c.fillStyle = "#000"; c.fill();
  };
  const paint = () => {
    light3(); dirty = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, view.width, view.height);
    const X = (view.width - W) / 2, Y = (view.height - H) / 2, F = open * W, line = (x) => maps.tear(x / W) * H;
    ctx.save(); ctx.translate(X + W / 2, Y + H / 2 + sag * H * 0.9); ctx.rotate(tilt[0] * 0.012 + sag * 0.12); ctx.translate(-W / 2, -H / 2); ctx.globalAlpha = 1 - sag;
    const edge = (from, to) => { for (let i = 0; i <= 80; i++) { const x = mix(from, to, i / 80); ctx.lineTo(x, line(x)); } };
    if (open > 0) { // the back wall, a little higher than the front one
      ctx.save(); ctx.beginPath(); ctx.moveTo(0, H * 0.2); for (let i = 0; i <= 60; i++) { const x = (F * i) / 60; ctx.lineTo(x, line(W - x) - H * 0.012); } ctx.lineTo(F, H * 0.2); ctx.closePath();
      const g = ctx.createLinearGradient(0, H * 0.09, 0, H * 0.15); g.addColorStop(0, "#c9cad2"); g.addColorStop(1, "#33343d"); ctx.fillStyle = g; if (!slot.childElementCount) ctx.fill(); ctx.restore();
    }
    ctx.save(); ctx.beginPath(); ctx.moveTo(0, H); edge(0, F); if (open < 1) { ctx.lineTo(F, 0); ctx.lineTo(W, 0); } ctx.lineTo(W, H); ctx.closePath(); ctx.clip(); ctx.drawImage(front, 0, 0); ctx.restore();
    if (open > 0) { ctx.beginPath(); edge(0, F); ctx.lineWidth = 1.5 * scale; ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.stroke(); }
    ctx.restore();
    if (open > 0 && fly < 1) strip(X, Y, F, line);
    const el = (d) => `perspective(1100px) rotateX(${(-tilt[1] * 9 * d).toFixed(2)}deg) rotateY(${(tilt[0] * 13 * d).toFixed(2)}deg)`;
    view.style.transform = el(1); slot.style.transform = `translate(-50%,-50%) ${el(1)}`;
    light.style.opacity = (Math.sin(clamp(open * 0.6 + fly * 0.4) * Math.PI) * 0.5).toFixed(3);
  };
  // The torn end curls up and back over itself, in thin slices
  const strip = (X, Y, F, line) => {
    const R = W * 0.13, step = Math.max(1, Math.round(1.5 * scale)), most = 2.5, tall = H * (TEAR + 0.012);
    ctx.save(); ctx.translate(X + fly * W * 0.75, Y - fly * H * 0.32); ctx.rotate(fly * 0.9); ctx.globalAlpha = 1 - fly * fly;
    let px = F, up = 0;
    for (let x = F; x > 0; x -= step) {
      const a = Math.min(most, (F - x) / R), c = Math.cos(a), s = Math.sin(a), nx = px - c * step, back = c < 0, bottom = line(x), k = 1 + up / (W * 3.2), wide = Math.max(1, Math.abs(c) * step + 0.8);
      const top = Y ? -up * 0.42 : 0;
      ctx.drawImage(front, Math.max(0, x - step), 0, step, Math.max(1, bottom), Math.min(px, nx), top - (k - 1) * bottom * 0.5, wide, bottom * k);
      ctx.fillStyle = back ? `rgba(${214 - s * 40},${216 - s * 40},${226 - s * 34},.93)` : s > 0.5 ? `rgba(255,255,255,${(s - 0.5) * 0.7})` : `rgba(0,0,0,${s * 0.3})`;
      ctx.fillRect(Math.min(px, nx), top - (k - 1) * bottom * 0.5, wide, bottom * k);
      px = nx; up += s * step;
    }
    ctx.restore();
  };
  const tick = (t) => {
    raf = 0; if (dead || !seen || !front) return;
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    const idle = calm() || goal != null || open > 0 ? 0 : 1, k = 1 - Math.exp(-dt * 7);
    const w = held ? want : [want[0] + Math.sin(t / 1700) * 0.32 * idle, want[1] + Math.cos(t / 2300) * 0.22 * idle];
    tilt = [mix(tilt[0], w[0], k), mix(tilt[1], w[1], k)];
    if (goal != null) { open += (goal - open) * (1 - Math.exp(-dt * 6)) + Math.sign(goal - open) * dt * 0.35; if (Math.abs(goal - open) < 0.012) { open = goal; goal = null; if (open === 1) finish(); } onTear?.(open); }
    if (done) { fly = Math.min(1, fly + dt * 1.7); sag = fly > 0.45 ? Math.min(1, sag + dt * 1.9) : 0; }
    paint();
    if (idle || goal != null || (done && sag < 1) || Math.hypot(tilt[0] - w[0], tilt[1] - w[1]) > 0.004 || dirty) wake();
  };
  const wake = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };
  const finish = () => { if (done) return; done = true; button.hidden = true; onOpen?.(); };
  const play = () => { if (done) return; if (calm()) { host.animate([{ opacity: 1 }, { opacity: 0 }], 250).onfinish = () => { view.style.visibility = "hidden"; finish(); }; return; } goal = 1; wake(); };
  let held = null;
  button.onpointerdown = (e) => { if (done || calm()) return; held = { x: e.clientX, y: e.clientY, from: open, moved: false }; button.setPointerCapture(e.pointerId); goal = null; };
  host.onpointermove = (e) => {
    const r = button.getBoundingClientRect(); want = [clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1), clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1)]; wake();
    if (!held) return; const dx = e.clientX - held.x; if (Math.abs(dx) > 6) held.moved = true;
    if (held.moved) { open = clamp(held.from + dx / (r.width * 0.92)); button.style.cursor = "grabbing"; onTear?.(open); if (open >= 0.995) { held = null; open = 1; finish(); } }
  };
  host.onpointerleave = () => { want = [0, 0]; wake(); };
  const let_go = () => { if (!held) return; const h = held; held = null; button.style.cursor = "grab"; if (h.moved) { h.dragged = true; goal = open > 0.55 ? 1 : 0; skip = true; } wake(); };
  let skip = false;
  button.onpointerup = let_go; button.onpointercancel = () => { held = null; goal = 0; wake(); };
  button.onclick = () => { if (skip) return void (skip = false); play(); };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }); io.observe(host);
  const ro = new ResizeObserver(prepare); ro.observe(host);
  return { slot, open: play, redraw: prepare, destroy() { dead = true; io.disconnect(); ro.disconnect(); host.innerHTML = ""; }, set: (v) => { open = v; dirty = true; wake(); }, tilt: (x, y) => { want = [x, y]; wake(); } };
}
