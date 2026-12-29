// The pack by itself, idle, in a fixed 560 x 700 box. Used to measure foilpack's cost.
const t0 = performance.now();
const { mountPack } = await import("../../src/core/index");
const host = document.getElementById("host")!;
mountPack(host, {
  design: { title: "Unwrapped", kicker: "Series 01", edition: "2026", smallPrint: "12 stories inside", logo: { path: "M50 6 5 75 50 94 95 75ZM41 20 50 26 59 20M50 26V94M5 75 50 54 95 75" } },
});
const canvas = host.querySelector("canvas")!;
const gl = canvas.getContext("webgl2")!;
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    gl.finish();
    (window as any).bench = { startupMs: +(performance.now() - t0).toFixed(1), canvas: [canvas.width, canvas.height], samples: gl.getParameter(gl.SAMPLES) };
  }),
);
export {};

// Raw cost of one frame: draw n frames back to back at 1120 x 1400, then wait for the graphics card.
(window as any).throughput = async (n: number) => {
  const { PackRenderer, drawPackArt, DEFAULT_COLORS, DEFAULT_INK, DEFAULT_FOIL } = await import("../../src/core/index");
  const cv = document.createElement("canvas");
  const r = new PackRenderer(cv, 1.62, 0.62);
  r.resize(560, 700, 2);
  const layers = (["color", "mask"] as const).map((layer) => {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 1244;
    drawPackArt(c.getContext("2d")!, 768, 1244, { colors: DEFAULT_COLORS as [string, string, string, string], ink: DEFAULT_INK, foil: DEFAULT_FOIL, title: "Unwrapped" }, layer, 1);
    return c;
  });
  r.setArt(layers[0], layers[1]);
  r.bake(1, 1);
  const g = cv.getContext("webgl2")!;
  const px = new Uint8Array(4);
  const run = (count: number) => {
    for (let i = 0; i < count; i++) r.render({ open: 0, fly: 0, pull: 0, tiltX: Math.sin(i * 0.11) * 0.06, tiltY: Math.sin(i * 0.07) * 0.2, bob: 0, dir: 1, metal: 1, holo: 0, coat: 0.6, rough: 0.34, glow: 1, back: 0, film: 0, sink: 0 });
    g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
  };
  run(30);
  const t = performance.now();
  run(n);
  const ms = (performance.now() - t) / n;
  r.dispose();
  return { msPerFrame: +ms.toFixed(3), samples: g.getParameter(g.SAMPLES) };
};
