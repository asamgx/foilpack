import type { Theme } from "./theme";

/** Which look to use: follow the page, or always one of the two. */
export type Scheme = "auto" | "dark" | "light";

/** The default pack on a light page: pearl paper, dark ink, the same gold. */
export const LIGHT_COLORS = ["#f2efe8", "#cfc9bb", "#b8a26a", "#8a7a4a"];
export const LIGHT_INK = "#22212a";
export const LIGHT_FOIL = "#d9b869";

let reader: CanvasRenderingContext2D | null = null;

/** Any CSS colour as red, green, blue and alpha from 0 to 1, or null if it cannot be read. */
function rgba(color: string): [number, number, number, number] | null {
  if (!color || color === "transparent" || color === "rgba(0, 0, 0, 0)") return null;
  // Computed colours are usually plain rgb(), which needs no canvas.
  const m = /^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/.exec(color);
  if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255, m[4] === undefined ? 1 : +m[4]];
  try {
    reader ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!reader) return null;
    reader.canvas.width = reader.canvas.height = 1;
    reader.clearRect(0, 0, 1, 1);
    reader.fillStyle = color;
    reader.fillRect(0, 0, 1, 1);
    const d = reader.getImageData(0, 0, 1, 1).data;
    return [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255];
  } catch {
    return null;
  }
}

const brightness = (c: readonly number[]) => 0.2126 * c[0] ** 2.2 + 0.7152 * c[1] ** 2.2 + 0.0722 * c[2] ** 2.2;

/**
 * Whether the element sits on a light page: the first solid background colour found on
 * it or above it. With no background anywhere, the text colour decides, since text is
 * light on a dark page.
 */
export function pageIsLight(el: Element): boolean {
  if (typeof getComputedStyle !== "function") return false;
  for (let e: Element | null = el; e; e = e.parentElement) {
    const c = rgba(getComputedStyle(e).backgroundColor);
    if (c && c[3] > 0.5) return brightness(c) > 0.3;
  }
  const text = rgba(getComputedStyle(el).color);
  return text ? brightness(text) < 0.3 : true;
}

/** True if the light look applies: asked for outright, or the page is light and nothing was asked. */
export const wantsLight = (scheme: Scheme | undefined, pageLight: boolean) => (scheme === "light" ? true : scheme === "dark" ? false : pageLight);

const lights = new WeakMap<Theme, Theme>();

/** The theme as it should look on a light or dark page. The same object comes back each time. */
export function themeFor<T extends Theme | undefined>(theme: T, light: boolean): T {
  if (!theme || !light || !theme.light) return theme;
  let made = lights.get(theme);
  if (!made) {
    const l = theme.light;
    made = { ...theme, ...l, pack: { ...theme.pack, ...l.pack }, card: { ...theme.card, ...l.card }, light: undefined };
    lights.set(theme, made);
  }
  return made as T;
}
