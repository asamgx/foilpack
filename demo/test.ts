import * as F from "../src/core/index";
import { NOISE } from "../src/core/glsl";

const T = {
  NOISE,
  events: [] as string[],
  host(width = 360, height = 450) {
    const el = document.createElement("div");
    el.style.cssText = `width:${width}px;height:${height}px`;
    document.body.appendChild(el);
    return el;
  },
  wait: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
  /** Waits for a number of frames to be drawn. On a slow machine that is the honest unit, not milliseconds. */
  async frames(n: number) {
    for (let i = 0; i < n; i++) await new Promise<void>((r) => requestAnimationFrame(() => r()));
  },
  async until(check: () => boolean, ms = 25000) {
    const t0 = performance.now();
    while (!check()) {
      if (performance.now() - t0 > ms) throw new Error("timed out waiting");
      await T.wait(30);
    }
  },
  record: (): F.PackOptions => ({
    onTearStart: () => T.events.push("start"),
    onTear: (p) => T.events.push(`tear:${p.toFixed(3)}`),
    onTearEnd: (will) => T.events.push(`end:${will}`),
    onOpen: () => T.events.push("open"),
  }),
  live(el: Element) {
    const c = el.querySelector("canvas");
    const gl = c?.getContext("webgl2");
    return !!c && !!gl && !gl.isContextLost() && c.width > 1;
  },
};

declare global {
  interface Window {
    F: typeof F;
    T: typeof T;
    pack: F.PackHandle;
    keep: HTMLElement;
  }
}
window.F = F;
window.T = T;
document.documentElement.dataset.ready = "1";
