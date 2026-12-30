/** One row of the sheet: a real card option and the values shown for it. */
export const ROWS = [
  { option: "theme", values: ["halftone", "arcade", "paper", "ticket"] },
  { option: "holoPattern", values: ["plain", "ice", "lines", "dots"] },
  { option: "texture", values: ["none", "linen", "brushed", "etched"] },
  { option: "finish", values: ["gloss", "satin", "metal", "holo"] },
  { option: "artMask", values: ["none", "metal", "holo", "raised"] },
  { option: "corner", values: ["0", "0.045", "0.14", "0.3"] },
] as const;

export type Value = string | number;

/** The pack's settings, by the path of the option. `usual` is the library's default. */
export const DIALS: { path: string; values: Value[]; usual: Value }[] = [
  { path: "design.finish", values: ["metal", "gloss", "satin", "holo", "film"], usual: "metal" },
  { path: "design.pattern", values: ["plain", "band", "split", "stripe"], usual: "plain" },
  { path: "creases.amount", values: [0, 0.5, 1, 2], usual: 1 },
  { path: "shape.puff", values: [0, 0.095, 0.3], usual: 0.095 },
  { path: "shape.teeth", values: [6, 26, 60], usual: 26 },
  { path: "aspect", values: [1, 1.62, 2.4], usual: 1.62 },
  { path: "tear.at", values: [0.12, 0.2, 0.3], usual: 0.12 },
  { path: "tear.ragged", values: [0, 1, 2], usual: 1 },
];

export const INKS = [
  { name: "black", colors: ["#08080a", "#2c2c33", "#f3c878", "#ffffff"], ink: "#f5efe2", foil: "#f3c878" },
  { name: "blue", colors: ["#0a37ff", "#0620a8", "#cfd6ea", "#ffffff"], ink: "#ffffff", foil: "#e9ebf5" },
  { name: "red", colors: ["#e3170a", "#8c0a12", "#ffd9a0", "#ffffff"], ink: "#fff3e0", foil: "#ffcf87" },
  { name: "pearl", colors: ["#ece9f4", "#b9b2e6", "#5b2be0", "#111111"], ink: "#111111", foil: "#c9cede" },
];

export type Settings = Record<string, Value>;
const USUAL: Settings = { "light.angle": 0, ...Object.fromEntries(DIALS.map((d) => [d.path, d.usual])) };
export const START: Settings = { ...USUAL, "design.colors": 0, "design.finish": "holo", "creases.amount": 0.5, "light.angle": 35 };

/** `{ "tear.at": 0.2 }` as `{ tear: { at: 0.2 } }`. */
export function nest(settings: Settings) {
  const out: Record<string, any> = {};
  for (const [path, value] of Object.entries(settings)) {
    const [group, name] = path.split(".");
    if (name) (out[group] ??= {})[name] = value;
    else out[group] = value;
  }
  return out;
}

/** The call that makes the pack as it is now, leaving out what is already the default. */
export function code(settings: Settings) {
  const film = settings["design.finish"] === "film";
  const { "design.colors": ink, ...rest } = Object.fromEntries(Object.entries(settings).filter(([path, value]) => value !== USUAL[path] || (film && path.startsWith("shape."))));
  const { name: _, ...inks } = INKS[ink as number];
  const { design, ...others } = nest(rest);
  const groups = { design: { ...inks, ...design }, ...others };
  const say = (v: unknown) => JSON.stringify(v).replaceAll('","', '", "');
  const lines = Object.entries(groups).map(([group, v]) => {
    if (typeof v !== "object") return `  ${group}: ${say(v)},`;
    const parts = Object.entries(v).map(([k, x]) => `${k}: ${say(x)}`);
    const flat = `  ${group}: { ${parts.join(", ")} },`;
    return flat.length < 60 ? flat : `  ${group}: {\n${parts.map((t) => `    ${t},`).join("\n")}\n  },`;
  });
  return `mountPack(element, {\n${lines.join("\n")}\n});`;
}
