import { picture } from "./probe";

export interface Place {
  x: number;
  y: number;
  zoom: number;
}

const WIDEST = 1024;
const KEPT = 20;
const made = new Map<string, HTMLCanvasElement>();

export function shapeOf(draw: (art: CanvasImageSource) => void): number | undefined {
  const size = (w: number, h: number) => {
    const probe = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const proto = CanvasRenderingContext2D.prototype;
    const real = proto.drawImage;
    let seen: [number, number] | undefined;
    proto.drawImage = function (this: CanvasRenderingContext2D, ...a: unknown[]) {
      if (a[0] === probe && !seen) seen = (a.length === 9 ? [a[7], a[8]] : [a[3], a[4]]) as [number, number];
      return (real as (...a: unknown[]) => void).apply(this, a);
    } as typeof real;
    try {
      draw(probe);
    } finally {
      proto.drawImage = real;
    }
    return seen;
  };
  const wide = size(1000, 1), tall = size(1, 1000);
  return wide && tall && wide[1] > 0 && tall[0] > 0 ? tall[0] / wide[1] : undefined;
}

export function windowOn(art: { width: number; height: number }, shape: number, { x, y, zoom }: Place) {
  const w = Math.min(art.width, art.height * shape) / Math.max(1, zoom), h = w / shape;
  return { x: (art.width - w) * x, y: (art.height - h) * y, w, h, roomX: art.width - w, roomY: art.height - h };
}

export function sizeOf(art: CanvasImageSource): { width: number; height: number } {
  const img = art as HTMLImageElement;
  return { width: img.naturalWidth || img.width || 1, height: img.naturalHeight || img.height || 1 };
}

export function cropped(src: string, shape: number | undefined, place: Place, loaded: () => void): HTMLCanvasElement | undefined {
  const art = picture(src, loaded);
  if (!art) return undefined;
  const size = sizeOf(art);
  const key = [src, shape, place.x, place.y, place.zoom].join();
  const hit = made.get(key);
  if (hit) {
    made.delete(key);
    made.set(key, hit);
    return hit;
  }
  const at = windowOn(size, shape ?? size.width / size.height, place);
  // why: Stage compares designs as JSON, where every canvas looks the same.
  const canvas = Object.assign(document.createElement("canvas"), { toJSON: () => key });
  canvas.width = Math.round(Math.min(WIDEST, Math.max(at.w, WIDEST / 2)));
  canvas.height = Math.max(1, Math.round((canvas.width * at.h) / at.w));
  const k = canvas.width / at.w;
  canvas.getContext("2d")!.drawImage(art, -at.x * k, -at.y * k, size.width * k, size.height * k);
  made.set(key, canvas);
  if (made.size > KEPT) made.delete(made.keys().next().value!);
  return canvas;
}

const clear = new WeakMap<HTMLCanvasElement, boolean>();
export function seeThrough(canvas: HTMLCanvasElement): boolean {
  const known = clear.get(canvas);
  if (known !== undefined) return known;
  const small = Object.assign(document.createElement("canvas"), { width: 48, height: 48 }).getContext("2d", { willReadFrequently: true })!;
  small.drawImage(canvas, 0, 0, 48, 48);
  const found = small.getImageData(0, 0, 48, 48).data.some((v, i) => i % 4 === 3 && v < 250);
  clear.set(canvas, found);
  return found;
}

export const pictureFile = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The picture could not be written."))), seeThrough(canvas) ? "image/png" : "image/jpeg", 0.9));

export async function readable(file: Blob): Promise<boolean> {
  if (file.type === "image/svg+xml") {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    return img.decode().then(() => true, () => false).finally(() => URL.revokeObjectURL(url));
  }
  return createImageBitmap(file).then((b) => (b.close(), true), () => false);
}
