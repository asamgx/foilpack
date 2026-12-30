/** How the foil of the pack catches light. */
export type PackFinish = "gloss" | "satin" | "metal" | "holo" | "film";

/** Built-in grounds: one ink colour, with at most one plain shape in a second. */
export type PackPattern = "plain" | "band" | "split" | "stripe";

/** Where one piece of the pack's built-in layout sits. Leave out what you do not want to change. */
export interface PackSlot {
  /** Share of the pack's width, from the left. */
  x?: number;
  /** Share of the pack's height, from the top. */
  y?: number;
  /** Share of the pack's width. For text it is the letter size. */
  size?: number;
  /** Which point of the piece `x` refers to, and for text how it is aligned. */
  align?: "left" | "center" | "right";
}

/** Which way the tear runs: left to right, or right to left. */
export type TearDirection = "ltr" | "rtl";

/** A logo given as SVG path data, so it can be drawn into the pack art. */
export interface PackLogo {
  /** SVG path data (the `d` attribute). */
  path: string;
  /** Side of the square box the path is drawn in. Default 100. */
  viewBox?: number;
  /** Whether the path is a set of lines or a filled shape. Default "stroke". */
  mode?: "stroke" | "fill";
  /** Line width in viewBox units, for mode "stroke". Default 6. */
  strokeWidth?: number;
}

/** Colors after CSS variables have been resolved; what `design.draw` receives. */
export interface PackArtInfo {
  /** Width of the canvas being drawn on, in pixels. */
  width: number;
  /** Height of the canvas being drawn on, in pixels. */
  height: number;
  /** Height of each crimped end, in pixels. */
  crimp: number;
  /** The design's four colours, with CSS variables resolved. */
  colors: [string, string, string, string];
  /** The colour of small printed text, resolved. */
  ink: string;
  /** The colour of stamped metal, resolved. */
  foil: string;
  /** The rest of the design as given: title, kicker, edition, smallPrint, note, logo, fonts. */
  design: PackDesign;
  /** The pack's seed, for anything that should vary from pack to pack. */
  seed: number;
  /**
   * "color" is the printed artwork. "mask" says what the surface is made of, on black:
   * red for bare mirror metal, green for rainbow holo, blue for raised (embossed) areas.
   * "text" is only asked for with `textLayer`: small words on a clear canvas.
   */
  layer: "color" | "mask" | "text";
  /** The design's picture for this layer, once it has loaded: `art` on "color", `artMask` on "mask". The front only. */
  art: CanvasImageSource | null;
}

/** What is printed on the pack and what it is made of. Everything is optional; what you leave out comes from the theme, or from the built-in design. */
export interface PackDesign {
  /** Up to four artwork colors. Any CSS color, including `var(--x)`. */
  colors?: string[];
  /** Color of the small printed text. */
  ink?: string;
  /** Color of the stamped metal. By default the mark is the only metal on the pack. */
  foil?: string;
  /**
   * A picture for the whole front: an image, a canvas, SVG markup or a URL. It is laid
   * over the ground, and the layout pieces are drawn on top unless `layout` is false.
   */
  art?: TexImageSource | string;
  /** What `art` is made of, on black: red bare metal, green holo, blue raised. Optional. */
  artMask?: TexImageSource | string;
  /**
   * Move, resize or switch off the pieces of the built-in layout: kicker, edition, mark,
   * title, rule, strip, smallPrint, lot. `false` for a piece removes it; `layout: false`
   * removes them all, leaving only the ground or your picture.
   */
  layout?: false | Partial<Record<"kicker" | "edition" | "mark" | "title" | "rule" | "strip" | "smallPrint" | "lot", PackSlot | false>>;
  /** Which piece is stamped in metal. Default: the mark, or the title when there is no logo. */
  stamp?: "mark" | "title" | "both" | "none";
  /** The lot number in the corner. Default "Lot 0001", from the seed. `false` removes it. */
  lot?: string | false;
  /** CSS font-family for the small technical text. */
  monoFamily?: string;
  /** Small label at the top left, such as "Series 01". */
  kicker?: string;
  /** Small label at the top right, such as "2026". */
  edition?: string;
  /** Your mark, as SVG path data. Drawn large on the front and stamped in metal by default. */
  logo?: PackLogo;
  /** Use "\n" for a second line. */
  title?: string;
  /** One line of small print at the foot, such as "12 cards inside". */
  smallPrint?: string;
  /** A second, longer line of small print. Used by designs that have room for it, such as the ticket style. */
  note?: string;
  /** A built-in ground, or a function that draws your own (called once per layer). */
  pattern?: PackPattern | ((ctx: CanvasRenderingContext2D, info: PackArtInfo) => void);
  /** A named finish, or the numbers behind one. */
  finish?: PackFinish | FinishNumbers;
  /** CSS font-family for the title and small print. */
  fontFamily?: string;
  /** Colour of the soft light that swells behind the pack as it opens. `false` for none. */
  glow?: string | false;
  /**
   * For the "film" finish: stretches of the pack that should stay smoother, so small
   * print on them stays readable. Each is [from, to] measured from the top (0 to 1),
   * with an optional amount (default 0.85).
   */
  calm?: [number, number, number?][];
  /**
   * For the "film" finish with your own `draw`: ask for a third layer, "text".
   * Whatever you draw on it (on a clear canvas) is laid over the light at the end.
   */
  textLayer?: boolean;
  /** Replace the built-in artwork entirely. Called once per layer. */
  draw?: (ctx: CanvasRenderingContext2D, info: PackArtInfo) => void;
}

/**
 * Fine control. Every number here has a safe range; a value outside it is pulled back
 * in and reported once in the console, so no setting can stop the pack being readable,
 * tearable or smooth. None of these cost anything at run time.
 */

/** The creases in the foil. Multipliers: 0 is none, 1 is the default. */
export interface PackCreases {
  /** How deep the creases are. 0 to 2. */
  amount?: number;
  /** How large the folds are: below 1 is a fine crumple, above 1 is a few big folds. 0.5 to 2. */
  size?: number;
  /** The short pleats running out of each sealed end. 0 to 2. */
  pleats?: number;
  /** The ribs pressed into the sealed ends. 0 to 2. */
  ribs?: number;
}

/** The tear. */
export interface PackTear {
  /** Where the tear runs, as a share of the height from the top. 0.09 to 0.3. Default 0.12. */
  at?: number;
  /** How ragged the torn edge is. 0 is a straight cut. 0 to 2. Default 1. */
  ragged?: number;
  /** How wide the torn strip curls. 0.5 to 2. Default 1. */
  curl?: number;
  /** How long the tear takes when it is played by a click or key. 0.4 to 3 seconds. Default 0.95. */
  seconds?: number;
}

/** How the pack moves. Multipliers: 0 is off, 1 is the default. */
export interface PackMotion {
  /** How far it tilts towards the pointer. 0 to 2. */
  tilt?: number;
  /** How far it sways by itself while idle. 0 to 2. */
  sway?: number;
  /** How far it bobs up and down while idle. 0 to 2. */
  float?: number;
  /** How stiff the springs are: below 1 is lazier, above 1 is snappier. 0.5 to 2. */
  spring?: number;
}

/** The room the pack and cards are lit by. */
export interface StageLight {
  /** Turns the lights round the object, in degrees. -180 to 180. Default 0: key light from the right. */
  angle?: number;
  /** Overall brightness of reflections. 0.5 to 1.6. Default 1. Does not change printed colours. */
  exposure?: number;
  /** How strongly light spills over the lip of the opened pack. 0 to 2. Default 1. */
  lip?: number;
}

/** The four numbers behind a finish, each 0 to 1. */
export interface FinishNumbers {
  /** How much the foil shows through the ink. */
  metal?: number;
  /** How much rainbow shows where the light catches. Dark ink blocks it; foil shows all of it. */
  holo?: number;
  /** How much clear lacquer lies over the print. */
  coat?: number;
  /** How blurred the reflections are. */
  rough?: number;
  /** Thin film instead of stiff foil: print first, soft creases. The other numbers are ignored. */
  film?: boolean;
}

/** The shape of the pack as a 3D model. */
export interface PackShape {
  /** How far the middle bulges, in pack widths. Default 0.095. */
  puff?: number;
  /** How much the sides draw in where it bulges. Default 0.045. */
  waist?: number;
  /** Number of teeth along each sealed end, 4 to 60. Default 26, or 17 on the film finish. Fewer teeth are cut deeper and more are cut shallower, as on a real pack. */
  teeth?: number;
  /** How deep the teeth cut, as a multiple of the usual depth. 0 to 2.5; 0 is a straight edge. Default 1. */
  teethDepth?: number;
}

/** Every setting of a pack. All are optional: a pack with no options is a plain foil pack that can be torn open. */
export interface PackOptions {
  /** A matching style for the pack and its cards. `design` still wins over it. */
  theme?: import("./theme").Theme;
  /**
   * "auto" (the default) uses the light look on a light page and the dark look on a dark
   * one. "dark" or "light" fixes it. Colours you set yourself are never changed.
   */
  scheme?: import("./scheme").Scheme;
  /**
   * "tear": dragging tears the pack. "orbit": dragging turns the pack right round,
   * back included, and a click or Enter opens it. Default "tear".
   */
  control?: "tear" | "orbit";
  /** The pack as a 3D model: how far it bulges, how much its sides draw in, and its teeth. */
  shape?: PackShape;
  /** How creased the foil is. */
  creases?: PackCreases;
  /** Where the tear runs, how ragged it is, and how long it takes. */
  tear?: PackTear;
  /** How far the pack tilts, sways and floats, and how stiff its springs are. */
  motion?: PackMotion;
  /** The direction and brightness of the light. */
  light?: StageLight;
  /** What is printed on the pack and what it is made of. Anything set here wins over the theme. */
  design?: PackDesign;
  /** Height divided by width of the pack. Default 1.62. */
  aspect?: number;
  /** Share of the element's height the sealed pack takes up. Default 0.62. */
  fit?: number;
  /** Which way the tear runs. Default "ltr". */
  tearDirection?: TearDirection;
  /** Same seed, same wrinkles and tear line. Default 1. */
  seed?: number;
  /**
   * Tear amount from 0 (sealed) to 1 (open), set from outside. The pack still
   * reports what the visitor does through `onTear`; feed that back in here.
   */
  open?: number;
  /** Draw no pack at all. For a stage that only shows cards. */
  hidden?: boolean;
  /** Stops floating, tilting and drawing. */
  paused?: boolean;
  /** Set false to ignore pointer and keyboard. Default true. */
  interactive?: boolean;
  /** Tear amount past which letting go finishes the tear. Default 0.6. */
  openThreshold?: number;
  /** "auto" follows the visitor's system setting. Default "auto". */
  reducedMotion?: boolean | "auto";
  /** What a screen reader calls the pack. Default "Open the pack". */
  label?: string;
  /** Lift the corner now and then while idle, to show the pack can be torn. Default true. */
  hint?: boolean;
  /** Float and sway when nobody is touching it. Default true. */
  idle?: boolean;
  /** Let the empty wrapper fall away once open. Default true. */
  dropOnOpen?: boolean;
  /** Called when the visitor starts to tear. */
  onTearStart?: () => void;
  /** Called with the tear amount, 0 to 1, each time it changes. Not called on mount. */
  onTear?: (progress: number) => void;
  /** Fired when the visitor lets go. `willOpen` says which way it will settle. */
  onTearEnd?: (willOpen: boolean) => void;
  /** Called once, when the pack is fully open. */
  onOpen?: () => void;
}

/** What `mountPack`, `createPack` and a `<Pack>` ref give back: the pack, to drive from code. */
export interface PackHandle {
  /** Play the tear from where it is to fully open. */
  open(): void;
  /** Seal the pack again. */
  reset(): void;
  /** Change any options. What you leave out stays as it is. */
  update(options: PackOptions): void;
  /** Ask for a new frame. Needed only if you change something the pack cannot see. */
  redraw(): void;
  /** Stop everything and give the graphics memory back. */
  destroy(): void;
  /** False when WebGL 2 is missing and the flat fallback is showing. */
  readonly webgl: boolean;
}
