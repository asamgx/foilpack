import { DESIGNS } from "../../../designs";

/** The address of every design's pictures, by file name. */
export const FILES: Record<string, string> = Object.assign({}, ...DESIGNS.map((d) => d.files));

const loading = new Map<string, Promise<HTMLImageElement | undefined>>();

/** The picture, or nothing when it does not load. */
export function loadPicture(address: string) {
  if (!loading.has(address)) {
    const img = new Image();
    img.src = address;
    loading.set(address, img.decode().then(() => img, () => void loading.delete(address)));
  }
  return loading.get(address)!;
}

export const loadFont = (family: string) => document.fonts.load(`500 40px "${family}"`).catch(() => []);
