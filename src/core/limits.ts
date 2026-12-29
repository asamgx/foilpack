const told = new Set<string>();

export function within(name: string, value: number | undefined, lo: number, hi: number, fallback: number): number {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "number" || Number.isNaN(value)) {
    warn(name, `${name} must be a number; using ${fallback}`);
    return fallback;
  }
  if (value < lo || value > hi) {
    warn(name, `${name} is ${value}; it is kept between ${lo} and ${hi}`);
    return value < lo ? lo : hi;
  }
  return value;
}

/** Says something in the console once, however often it comes up. */
export function warn(name: string, message: string) {
  if (told.has(name) || typeof console === "undefined") return;
  told.add(name);
  console.warn(`foilpack: ${message}`);
}
