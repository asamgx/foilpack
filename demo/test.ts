// The page the browser tests run on. It puts the library on the page and adds a few
// helpers, so each test can build exactly what it needs.
import * as F from "../src/core/index";
import { NOISE } from "../src/core/glsl";

const T = {
  /** The shader noise shared by the pack and the cards, for tests that run it by itself. */
  NOISE,
  /** Everything the library reported through callbacks, in order. */
  events: [] as string[],
  /** A new empty box of the given size, added to the page. */
  host(width = 360, height = 450) {
    const el = document.createElement("div");
    el.style.cssText = `width:${width}px;height:${height}px`;
    document.body.appendChild(el);
    return el;
  },
  wait: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
  /** Waits until `check` is true, or fails after `ms`. */
  async until(check: () => boolean, ms = 6000) {
    const t0 = performance.now();
    while (!check()) {
      if (performance.now() - t0 > ms) throw new Error("timed out waiting");
      await T.wait(30);
    }
  },
  /** Pack callbacks that write to `events`. */
  record: (): F.PackOptions => ({
    onTearStart: () => T.events.push("start"),
    onTear: (p) => T.events.push(`tear:${p.toFixed(3)}`),
    onTearEnd: (will) => T.events.push(`end:${will}`),
    onOpen: () => T.events.push("open"),
  }),
  /** True if the canvas inside has a live WebGL context and a real size. */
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
    /** A place for a test to keep a handle between steps. */
    pack: F.PackHandle;
    keep: HTMLElement;
  }
}
window.F = F;
window.T = T;
document.documentElement.dataset.ready = "1";
