import { CRIMP, DEFAULT_COLORS, DEFAULT_INK, DEFAULT_FOIL, drawPackArt, type ResolvedDesign } from "./art";
import { within } from "./limits";
import { LIGHT_COLORS, LIGHT_FOIL, LIGHT_INK, pageIsLight, themeFor, wantsLight } from "./scheme";
import { PackRenderer, type FoilSettings, type RenderState, type SceneLayers } from "./renderer";
import type { FinishNumbers, PackDesign, PackFinish, PackHandle, PackOptions } from "./types";

/** The elements a pack is made of. The React component renders these; `mountPack` builds them. */
export interface PackElements {
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Invisible button over the pack. Takes the drag, the click and the keyboard. */
  button: HTMLElement;
  glow?: HTMLElement | null;
  shadow?: HTMLElement | null;
  /** Where the cards go. `--pk-open` is set here, so only the cards restyle as the tear moves. */
  slot?: HTMLElement | null;
  /** Other things drawn in the same canvas as the pack. Used by the stage for cards. */
  scene?: PackScene | null;
}

/** What the pack is doing this frame, for anything sharing its canvas. */
export interface PackFrame {
  dt: number;
  tiltX: number;
  tiltY: number;
  bob: number;
  open: number;
  opened: boolean;
  calm: boolean;
}

export interface PackScene extends SceneLayers {
  /**
   * Called every frame before drawing. Returns 0 if nothing in the scene changed, 1 if it
   * must be redrawn but is only idling along with the pack, 2 if something is animating.
   */
  step(frame: PackFrame): 0 | 1 | 2;
  /** Called when the page's theme may have changed. */
  themed?(): void;
}

export const DEFAULT_ASPECT = 1.62;
export const DEFAULT_FIT = 0.62;

/** metal, holo, lacquer, roughness */
export const FINISH: Record<PackFinish, [number, number, number, number]> = {
  gloss: [0.12, 0, 1, 0.12],
  satin: [0.5, 0, 0.3, 0.55],
  metal: [1, 0, 0.6, 0.34],
  holo: [0.9, 0.9, 0.7, 0.3],
  // Film is print first: none of the metal settings apply.
  film: [0, 0, 0, 0],
};

/** Frames a second while only the idle float is moving. It is slow enough that more cannot be seen. */
const IDLE_FPS = 30;
const AUTO_SECONDS = 0.95;
const FLY_SECONDS = 0.55;
const DROP_SECONDS = 0.85;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Inline styles for each element, shared by the React component and `mountPack`. */
export function packStyles(aspect = DEFAULT_ASPECT, fit = DEFAULT_FIT) {
  const top = `${((1 - fit) / 2) * 100}%`;
  const packBox = {
    position: "absolute",
    top,
    left: "50%",
    height: `${fit * 100}%`,
    aspectRatio: `1 / ${aspect}`,
    transform: "translateX(-50%)",
  } as const;
  return {
    host: {
      position: "relative",
      aspectRatio: "4 / 5",
      touchAction: "pan-y",
      userSelect: "none",
      WebkitUserSelect: "none",
      WebkitTapHighlightColor: "transparent",
    },
    shadow: {
      position: "absolute",
      left: "50%",
      top: `${((1 + fit) / 2) * 100 + 3}%`,
      width: `${(fit / aspect) * 100}%`,
      height: "5%",
      transform: "translateX(-50%)",
      background: "radial-gradient(ellipse at center, rgba(22,20,31,.26), rgba(22,20,31,0) 70%)",
      pointerEvents: "none",
    },
    glow: {
      position: "absolute",
      left: "50%",
      top,
      width: `${(fit / aspect) * 210}%`,
      aspectRatio: "1",
      transform: "translate(-50%,-50%)",
      // Light from inside the pack: one soft round swell behind the mouth, nothing else.
      background: "radial-gradient(closest-side, rgba(255,246,224,.95), rgba(255,246,224,.42) 32%, rgba(255,246,224,.1) 66%, rgba(255,246,224,0))",
      opacity: 0,
      pointerEvents: "none",
    },
    slot: { ...packBox },
    canvas: { position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", display: "block" },
    button: {
      ...packBox,
      appearance: "none",
      background: "none",
      border: 0,
      padding: 0,
      margin: 0,
      borderRadius: "6px",
      cursor: "grab",
      font: "inherit",
      color: "inherit",
    },
  } as const;
}

/** The numbers behind a finish, from its name or from the numbers given, each inside its limits. */
export function finishOf(f: PackFinish | FinishNumbers | undefined, fallback: PackFinish = "metal"): { metal: number; holo: number; coat: number; rough: number; film: boolean } {
  if (typeof f === "object" && f) {
    return { metal: within("finish.metal", f.metal, 0, 1, 0.12), holo: within("finish.holo", f.holo, 0, 1, 0), coat: within("finish.coat", f.coat, 0, 1, 1), rough: within("finish.rough", f.rough, 0, 1, 0.15), film: !!f.film };
  }
  const name = f ?? fallback;
  const [metal, holo, coat, rough] = FINISH[name] ?? FINISH[fallback];
  return { metal, holo, coat, rough, film: name === "film" };
}

/** Crease, tear and light settings from the options, each inside its limits. */
export function foilSettings(o: PackOptions): FoilSettings {
  return {
    creaseAmount: within("creases.amount", o.creases?.amount, 0, 2, 1),
    creaseSize: within("creases.size", o.creases?.size, 0.5, 2, 1),
    pleats: within("creases.pleats", o.creases?.pleats, 0, 2, 1),
    ribs: within("creases.ribs", o.creases?.ribs, 0, 2, 1),
    tearAt: within("tear.at", o.tear?.at, 0.09, 0.3, 0.12),
    ragged: within("tear.ragged", o.tear?.ragged, 0, 2, 1),
    curl: within("tear.curl", o.tear?.curl, 0.5, 2, 1),
    lightAngle: (within("light.angle", o.light?.angle, -180, 180, 0) * Math.PI) / 180,
    exposure: within("light.exposure", o.light?.exposure, 0.5, 1.6, 1),
  };
}

export function createPack(els: PackElements, initial: PackOptions = {}): PackHandle {
  const { host, canvas, button } = els;
  let opts: PackOptions = { ...initial };
  const aspect = () => within("aspect", opts.aspect, 1, 2.4, DEFAULT_ASPECT);
  const fit = () => within("fit", opts.fit, 0.2, 1, DEFAULT_FIT);
  const dir = (): 1 | -1 => (opts.tearDirection === "rtl" ? -1 : 1);
  const seed = () => opts.seed ?? 1;

  let renderer: PackRenderer | null = null;
  try {
    renderer = new PackRenderer(canvas, aspect(), fit());
  } catch (err) {
    renderer = null;
    if (typeof console !== "undefined") console.warn(err);
  }
  const flat = renderer ? null : canvas.getContext("2d");

  const art = document.createElement("canvas");
  const mask = document.createElement("canvas");
  // Lives inside the canvas so it inherits CSS variables without being laid out.
  const probe = document.createElement("span");
  canvas.appendChild(probe);

  const motionQuery = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const still = () => (opts.reducedMotion === "auto" || opts.reducedMotion === undefined ? !!motionQuery?.matches : opts.reducedMotion);

  const st = {
    value: 0,
    vel: 0,
    goal: 0,
    mode: "idle" as "idle" | "drag" | "settle" | "auto",
    autoT: 0,
    autoFrom: 0,
    fly: 0,
    drop: 0,
    opened: false,
    pull: 0,
    tiltX: 0,
    tiltY: 0,
    hover: false,
    hx: 0,
    hy: 0,
    t: 0,
    emitted: 0,
    cssOpen: -1,
  };

  let destroyed = false;
  let visible = true;
  let raf = 0;
  let prev = 0;
  let quiet = 0;
  let artKey = "";
  let bakeKey = `${seed()}|${dir()}`;
  let needBake = false;
  let shownFns: unknown[] = [];
  let lost = false;
  let sceneBusy: 0 | 1 | 2 = 0;
  const gone = () => !!opts.hidden || (st.opened && st.fly >= 1 && st.drop >= 1);
  // Drawing resolution is lowered, never raised, if the device cannot keep up.
  let resScale = 1;
  let slow = 0;
  let wasActive = false;
  let hintAt = 2.5;
  const rs: RenderState = { open: 0, fly: 0, pull: 0, tiltX: 0, tiltY: 0, bob: 0, dir: 1, metal: 0, holo: 0, coat: 0, rough: 0, glow: 1, back: 0, film: 0, sink: 0 };
  const pf: PackFrame = { dt: 0, tiltX: 0, tiltY: 0, bob: 0, open: 0, opened: false, calm: false };
  // Free rotation, for control "orbit": where the pack has been turned to and how fast it is still spinning.
  const orb = { yaw: 0, pitch: 0, spin: 0, returning: false };
  const facing = () => Math.abs(Math.sin(orb.yaw / 2)) < 0.03 && Math.abs(orb.pitch) < 0.03;

  /** The pack's design: the theme's settings with the pack's own `design` on top. */
  // The look follows the page unless told otherwise.
  let pageLight = pageIsLight(host);
  const light = () => wantsLight(opts.scheme, pageLight);
  function design(): PackDesign {
    const t = themeFor(opts.theme, light());
    if (!t) return light() ? { colors: LIGHT_COLORS, ink: LIGHT_INK, foil: LIGHT_FOIL, finish: "satin", ...opts.design } : (opts.design ?? {});
    return { colors: t.colors, ink: t.ink, foil: t.foil, fontFamily: t.fontFamily, ...t.pack, ...opts.design };
  }
  const orbit = () => opts.control === "orbit";

  function resolve(value: string, fallback: string) {
    probe.style.color = "";
    probe.style.color = value;
    if (!probe.style.color) return fallback;
    return getComputedStyle(probe).color || fallback;
  }

  // Pictures the design points at (images, SVG markup, URLs), loaded once and kept.
  const pictures = new Map<unknown, CanvasImageSource | "loading">();
  function picture(src: TexImageSource | string | undefined): CanvasImageSource | null {
    if (!src) return null;
    if (typeof src !== "string") return src as CanvasImageSource;
    const hit = pictures.get(src);
    if (hit) return hit === "loading" ? null : hit;
    pictures.set(src, "loading");
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.decoding = "async";
    el.src = src.trimStart().startsWith("<") ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}` : src;
    el.decode().then(
      () => {
        pictures.set(src, el);
        if (!destroyed) refreshArt(true);
      },
      (err) => typeof console !== "undefined" && console.warn("foilpack: pack art failed to load", err),
    );
    return null;
  }

  function refreshArt(force = false) {
    const d = design();
    const colors = [0, 1, 2, 3].map((i) => resolve(d.colors?.[i] ?? DEFAULT_COLORS[i], DEFAULT_COLORS[i])) as ResolvedDesign["colors"];
    const resolved: ResolvedDesign = {
      ...d,
      colors,
      ink: resolve(d.ink ?? DEFAULT_INK, DEFAULT_INK),
      foil: resolve(d.foil ?? DEFAULT_FOIL, DEFAULT_FOIL),
    };
    const key = JSON.stringify([colors, resolved.ink, resolved.foil, d.logo, d.title, d.smallPrint, d.kicker, d.edition, d.pattern, d.fontFamily, aspect(), seed(), orbit(), finishOf(d.finish).film, d.calm, d.textLayer, d.glow, d.note, d.layout, d.stamp, d.lot, d.monoFamily, typeof d.art === "string" ? d.art : 0, typeof d.artMask === "string" ? d.artMask : 0]);
    const fns = [d.draw, d.pattern, d.art, d.artMask];
    if (!force && key === artKey && fns.every((f, i) => f === shownFns[i])) return;
    shownFns = fns;
    const pics = { art: picture(d.art), artMask: picture(d.artMask) };
    artKey = key;
    const w = artWidth();
    drawnWidth = w;
    const h = Math.round(w * aspect());
    for (const [cv, layer] of [
      [art, "color"],
      [mask, "mask"],
    ] as const) {
      cv.width = w;
      cv.height = h;
      drawPackArt(cv.getContext("2d")!, w, h, resolved, layer, seed(), "front", pics);
    }
    renderer?.setArt(art, mask);
    if (renderer && orbit()) {
      // A pack that can be turned round needs a back. Same canvases, drawn again.
      for (const [cv, layer] of [
        [art, "color"],
        [mask, "mask"],
      ] as const)
        drawPackArt(cv.getContext("2d")!, w, h, resolved, layer, seed(), "back");
      renderer.setBackArt(art, mask);
    }
    if (renderer) {
      const film = finishOf(d.finish).film;
      // The built-in layout keeps its two rows of small print smooth unless told otherwise.
      renderer.setFilm(film, (d.calm as number[][] | undefined) ?? (d.draw || d.layout === false ? [] : [[0.085, 0.135, 0.8], [0.8, 0.915, 0.8]]));
      // Film can carry a third layer: small words laid over the light so they stay readable.
      if (film && d.textLayer && d.draw) {
        const ctx = art.getContext("2d")!;
        ctx.clearRect(0, 0, w, h);
        ctx.save();
        d.draw(ctx, { width: w, height: h, crimp: h * CRIMP, colors, ink: resolved.ink, foil: resolved.foil, design: resolved, seed: seed(), layer: "text" });
        ctx.restore();
        renderer.setText(art);
      } else renderer.setText(null);
    }
    lightUp(d);
    needBake = true;
    // The graphics card has its own copy now, so give the memory of ours back.
    if (renderer) art.width = art.height = mask.width = mask.height = 0;
    bakeKey = `${seed()}|${dir()}`;
    kick();
  }

  // The art is drawn at the size it will be seen, not bigger: a phone needs a quarter of the pixels.
  let cssHeight = 0;
  let drawnWidth = 0;
  function artWidth() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const shown = ((cssHeight || 700) * fit()) / aspect() * dpr;
    return clamp(Math.ceil((shown * 1.2) / 128) * 128, 384, 1024);
  }

  let cssWidth = 0;
  function size(rect?: { width: number; height: number }) {
    box = null;
    const r = rect ?? (cssWidth ? { width: cssWidth, height: cssHeight } : host.getBoundingClientRect());
    cssWidth = r.width;
    cssHeight = r.height;
    if (drawnWidth && artWidth() > drawnWidth * 1.25) refreshArt(true);
    // Never below one canvas pixel per CSS pixel, however slow the device.
    const full = Math.min(window.devicePixelRatio || 1, 2);
    const dpr = Math.max(Math.min(1, full), full * resScale);
    if (renderer) renderer.resize(r.width, r.height, dpr);
    else {
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
    }
    kick();
  }

  // The light behind the pack is one soft round swell, in a colour the design can set.
  let glowLayer = false;
  function lightUp(d: PackDesign) {
    const el = els.glow;
    if (!el) return;
    el.style.display = d.glow === false ? "none" : "";
    if (!d.glow) return;
    const c = d.glow;
    el.style.background = `radial-gradient(closest-side, ${c}, color-mix(in srgb, ${c} 45%, transparent) 32%, color-mix(in srgb, ${c} 12%, transparent) 66%, transparent)`;
  }

  function setOpenVar(v: number) {
    if (Math.abs(v - st.cssOpen) < 0.002) return;
    st.cssOpen = v;
    (els.slot ?? host).style.setProperty("--pk-open", v.toFixed(3));
    if (!els.glow) return;
    // While the light is changing it gets its own layer, so fading it costs no repaint.
    // The layer is given back as soon as the pack is sealed again or the light has settled.
    const lit = v > 0.005 && !(st.opened && st.fly >= 1 && st.drop >= 1);
    if (lit !== glowLayer) els.glow.style.willChange = (glowLayer = lit) ? "opacity" : "";
    // The light swells as the pack tears and is gone once the strip has flown off.
    els.glow.style.opacity = (Math.sin(clamp(v * 0.6 + st.fly * 0.4, 0, 1) * Math.PI) * 0.6).toFixed(3);
  }

  function emit() {
    const resting = st.value === 0 || st.value === 1;
    if (st.value === st.emitted || (!resting && Math.abs(st.value - st.emitted) < 0.0005)) return;
    st.emitted = st.value;
    opts.onTear?.(st.value);
  }

  function finishOpen() {
    if (st.opened) return;
    st.opened = true;
    st.value = 1;
    st.vel = 0;
    st.mode = "idle";
    button.style.display = "none";
    host.setAttribute("data-pk-open", "");
    emit();
    opts.onOpen?.();
  }

  function drawFlat() {
    if (!flat) return;
    const W = canvas.width;
    const H = canvas.height;
    const ph = H * fit();
    const pw = ph / aspect();
    flat.clearRect(0, 0, W, H);
    flat.drawImage(art, (W - pw) / 2, (H - ph) / 2, pw, ph);
  }

  function frame(now: number) {
    raf = 0;
    if (destroyed) return;
    if (lost) return;
    if (renderer) {
      let ok = false;
      try {
        ok = renderer.ready();
      } catch (err) {
        if (typeof console !== "undefined") console.warn(err);
        renderer = null;
        canvas.style.visibility = "hidden";
      }
      if (renderer && !ok) return schedule();
      if (renderer && needBake) {
        needBake = false;
        renderer.bake(seed(), dir());
      }
    }
    const raw = prev ? (now - prev) / 1000 : 0;
    const dt = Math.min(0.05, raw || 0.016);
    prev = now;
    // Thirty slow frames in a row while animating means the device is struggling: draw fewer pixels.
    if (wasActive && raw > 0.024) {
      if (++slow >= 30 && resScale > 0.6) {
        resScale = Math.max(0.6, resScale * 0.8);
        slow = 0;
        size();
      }
    } else slow = 0;
    const calm = still();
    const move = opts.motion;
    const tiltK = within("motion.tilt", move?.tilt, 0, 2, 1);
    st.t += dt;

    // Tear amount.
    if (st.mode === "drag" || st.mode === "settle") {
      const steps = Math.ceil(dt / 0.006);
      const h = dt / steps;
      const closing = st.mode === "settle" && st.goal < 0.5;
      const k = (st.mode === "drag" ? 900 : closing ? 300 : 150) * within("motion.spring", opts.motion?.spring, 0.5, 2, 1);
      const c = 2 * Math.sqrt(k) * (closing ? 0.62 : 1);
      for (let i = 0; i < steps; i++) {
        st.vel += (k * (st.goal - st.value) - c * st.vel) * h;
        st.value += st.vel * h;
        if (st.value < 0) {
          st.value = 0;
          st.vel = Math.abs(st.vel) * 0.35;
        }
      }
      if (st.mode === "settle" && Math.abs(st.goal - st.value) < 0.001 && Math.abs(st.vel) < 0.02) {
        st.value = st.goal;
        st.vel = 0;
        st.mode = "idle";
      }
    } else if (st.mode === "auto") {
      st.autoT = Math.min(1, st.autoT + dt / within("tear.seconds", opts.tear?.seconds, 0.4, 3, AUTO_SECONDS));
      const e = st.autoT < 0.5 ? 4 * st.autoT ** 3 : 1 - (-2 * st.autoT + 2) ** 3 / 2;
      st.value = st.autoFrom + (1 - st.autoFrom) * e;
      st.pull = Math.sin(st.autoT * Math.PI) * 0.5;
      if (st.autoT >= 1) st.mode = "idle";
    }
    st.value = clamp(st.value, 0, 1);
    if (st.mode !== "drag") st.pull *= Math.exp(-dt * 6);
    if (!st.opened && st.value >= 0.999 && st.mode !== "drag") finishOpen();
    emit();

    if (st.opened) {
      st.fly = Math.min(1, st.fly + dt / FLY_SECONDS);
      if ((opts.dropOnOpen ?? true) && st.fly > 0.35) st.drop = Math.min(1, st.drop + dt / DROP_SECONDS);
    }

    // Tilt and float.
    const idle = (opts.idle ?? true) && !calm;
    let tx = 0;
    let ty = 0;
    if (!calm) {
      if ((st.hover && !orbit()) || st.mode === "drag") {
        ty = st.hx * 0.36 * tiltK;
        tx = st.hy * 0.2 * tiltK;
      } else if (idle && !(gone() && !els.scene)) {
        const swayK = within("motion.sway", move?.sway, 0, 2, 1);
        ty = Math.sin(st.t * 0.75) * 0.2 * swayK;
        tx = Math.sin(st.t * 0.95 + 1) * 0.06 * swayK;
      }
      // The pack leans into the pull while it is being torn.
      ty += dir() * 0.14 * Math.sin(st.value * Math.PI);
    }
    const ease = 1 - Math.exp(-dt * 7);
    st.tiltX += (tx - st.tiltX) * ease;
    st.tiltY += (ty - st.tiltY) * ease;
    // Now and then the corner lifts by itself, to show the pack can be torn.
    // Orbit: carry on spinning after a throw, or swing back to the front before opening.
    if (orb.returning) {
      const front = Math.round(orb.yaw / (Math.PI * 2)) * Math.PI * 2;
      const k = calm ? 1 : 1 - Math.exp(-dt * 10);
      orb.yaw += (front - orb.yaw) * k;
      orb.pitch += -orb.pitch * k;
      orb.spin = 0;
      if (Math.abs(front - orb.yaw) < 0.02 && Math.abs(orb.pitch) < 0.02) {
        orb.yaw = front;
        orb.pitch = 0;
        orb.returning = false;
        autoOpen();
      }
    } else if (!drag) {
      orb.yaw += orb.spin * dt;
      orb.spin *= Math.exp(-dt * 2.4);
      if (Math.abs(orb.spin) < 0.01) orb.spin = 0;
    }
    let hint = 0;
    if ((opts.hint ?? true) && !opts.hidden && facing() && idle && !st.hover && st.mode === "idle" && st.value === 0 && !st.opened && opts.interactive !== false) {
      const h = (st.t - hintAt) / 1.2;
      if (h > 1) hintAt = st.t + 4.5;
      else if (h > 0) hint = 0.05 + Math.sin(Math.PI * h) ** 2 * 0.15;
    } else hintAt = Math.max(hintAt, st.t + 1.5);
    const calmDown = 1 - smooth(0, 0.25, st.value);
    const bob = idle ? Math.sin(st.t * 1.5) * 0.016 * calmDown * within("motion.float", move?.float, 0, 2, 1) : 0;

    // The light keeps changing while the strip flies off, after the tear amount has stopped.
    if (st.opened && st.fly < 1) st.cssOpen = -1;
    setOpenVar(st.value);
    if (st.drop > 0 && els.shadow) els.shadow.style.opacity = (1 - st.drop).toFixed(3);
    if (opts.hidden && els.shadow) els.shadow.style.opacity = "0";

    const { metal, holo, coat, rough, film } = finishOf(design().finish);
    let drew = false;
    if (renderer) {
      rs.open = st.value + hint;
      rs.fly = st.fly;
      rs.pull = st.pull + Math.max(0, hint - 0.05) * 4;
      rs.tiltX = st.tiltX + orb.pitch;
      rs.tiltY = st.tiltY + orb.yaw;
      rs.back = orbit() && st.value === 0 && hint === 0 ? 1 : 0;
      const sh = opts.shape;
      // Film is a flat sachet with straight sides; foil is a puffed pillow with a waist.
      rs.film = film ? 1 : 0;
      renderer.setModel(within("shape.puff", sh?.puff, 0, 0.3, film ? 0.02 : 0.095), within("shape.waist", sh?.waist, 0, 0.15, film ? 0 : 0.045), Math.round(within("shape.teeth", sh?.teeth, 4, 60, film ? 17 : 26)));
      if (renderer.setFoil(foilSettings(opts))) needBake = true;
      rs.bob = bob;
      rs.dir = dir();
      rs.metal = metal;
      rs.holo = holo;
      rs.coat = coat;
      rs.rough = rough;
      // Light only spills out for a real tear, not for the idle hint.
      rs.glow = smooth(0, 0.1, st.value) * within("light.lip", opts.light?.lip, 0, 2, 1);
      rs.sink = opts.hidden ? 1 : st.drop;
      pf.dt = dt;
      pf.tiltX = st.tiltX;
      pf.tiltY = st.tiltY;
      pf.bob = bob;
      pf.open = st.value;
      pf.opened = st.opened || !!opts.hidden;
      pf.calm = calm;
      sceneBusy = els.scene?.step(pf) ?? 0;
      drew = renderer.render(rs, sceneBusy > 0, els.scene ?? undefined);
    } else if (quiet === 0) {
      drawFlat();
      canvas.style.opacity = String(1 - st.value);
    }

    // Stop asking for frames once nothing has changed for a while.
    const moving = sceneBusy === 2 || st.mode !== "idle" || (st.opened && (st.fly < 1 || ((opts.dropOnOpen ?? true) && st.drop < 1)));
    quiet = drew || moving ? 0 : quiet + 1;
    idling = !moving && !st.hover && !drag && (st.value === 0 || st.opened) && orb.spin === 0 && !orb.returning;
    wasActive = !idling && drew;
    if (quiet < 20 && !(st.opened && !moving && quiet > 2)) schedule();
  }

  let nap = 0;
  let idling = false;
  function schedule() {
    if (raf || nap || destroyed || !visible || opts.paused) return;
    // While only the idle float is moving the pack, sleep between frames.
    if (idling) nap = window.setTimeout(wake, 1000 / IDLE_FPS - 4);
    else raf = requestAnimationFrame(frame);
  }
  function wake() {
    nap = 0;
    if (!raf && !destroyed) raf = requestAnimationFrame(frame);
  }

  /** Wake the loop after something changed. */
  function kick() {
    quiet = 0;
    idling = false;
    if (nap) {
      clearTimeout(nap);
      nap = 0;
    }
    if (!raf) prev = 0;
    schedule();
  }

  function autoOpen() {
    if (st.opened || st.mode === "auto") return;
    if (!facing() && !still() && renderer) {
      // Turned away: swing round to the front first, then tear.
      orb.returning = true;
      return kick();
    }
    orb.yaw = orb.pitch = orb.spin = 0;
    opts.onTearStart?.();
    if (still() || !renderer) {
      // Fade the whole canvas, unless cards share it: then the pack simply goes.
      if (!els.scene) {
        canvas.style.transition = "opacity .35s ease";
        canvas.style.opacity = "0";
      }
      st.fly = 1;
      st.drop = 1;
      st.value = 1;
      setOpenVar(1);
      finishOpen();
      return;
    }
    st.mode = "auto";
    st.autoFrom = st.value;
    st.autoT = 0;
    kick();
  }

  // Pointer and keyboard.
  let drag: { id: number; x0: number; y0: number; from: number; w: number; h: number; tearing: boolean; vel: number; at: number; was: number; yaw0: number; pitch0: number } | null = null;

  // Measured once and reused, so moving the pointer never forces the browser to lay the page out.
  let box: DOMRect | null = null;
  const forget = () => {
    box = null;
  };

  function trackHover(e: PointerEvent) {
    const r = (box ??= host.getBoundingClientRect());
    st.hx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    st.hy = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
  }

  const onDown = (e: PointerEvent) => {
    if (opts.interactive === false || st.opened || e.button > 0) return;
    const r = button.getBoundingClientRect();
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, from: st.value, w: r.width, h: r.height, tearing: false, vel: 0, at: e.timeStamp, was: orbit() ? orb.yaw : st.value, yaw0: orb.yaw, pitch0: orb.pitch };
    if (orbit()) orb.spin = 0;
    button.setPointerCapture?.(e.pointerId);
    button.style.cursor = "grabbing";
    st.hover = true;
    trackHover(e);
    kick();
  };

  const onMove = (e: PointerEvent) => {
    // Once the pack is open the pointer still matters if cards share the canvas: they lean with it.
    if (st.opened && !els.scene) return;
    if (e.pointerType === "mouse" || drag) {
      st.hover = true;
      trackHover(e);
      kick();
    }
    if (!drag || e.pointerId !== drag.id) return;
    if (orbit()) {
      // Dragging across the pack's width turns it half way round.
      const ox = e.clientX - drag.x0;
      const oy = e.clientY - drag.y0;
      if (!drag.tearing && (Math.hypot(ox, oy) < 6 || still() || orb.returning)) return;
      drag.tearing = true;
      orb.yaw = drag.yaw0 + (ox / drag.w) * Math.PI;
      orb.pitch = clamp(drag.pitch0 + (oy / drag.h) * 1.1, -0.6, 0.6);
      const ms = e.timeStamp - drag.at;
      if (ms > 0) {
        drag.vel = drag.vel * 0.6 + ((orb.yaw - drag.was) / ms) * 400;
        drag.at = e.timeStamp;
        drag.was = orb.yaw;
      }
      return;
    }
    const dx = (e.clientX - drag.x0) * dir();
    const dy = e.clientY - drag.y0;
    if (!drag.tearing) {
      if (Math.hypot(dx, dy) < 6 || still() || !renderer) return;
      drag.tearing = true;
      st.mode = "drag";
      st.vel = 0;
      opts.onTearStart?.();
    }
    st.goal = clamp(drag.from + dx / (drag.w * 0.9), 0, 1);
    // How fast the tear is being pulled, in pack widths a second, for flick-to-open.
    const ms = e.timeStamp - drag.at;
    if (ms > 0) {
      drag.vel = drag.vel * 0.6 + ((st.goal - drag.was) / ms) * 400;
      drag.at = e.timeStamp;
      drag.was = st.goal;
    }
    st.pull = clamp(-dy / (drag.h * 0.3), -0.3, 1);
  };

  const end = (e: PointerEvent, cancelled: boolean) => {
    if (!drag || e.pointerId !== drag.id) return;
    const was = drag;
    drag = null;
    button.style.cursor = "grab";
    if (e.pointerType !== "mouse") st.hover = false;
    if (orbit() && was.tearing) {
      // Let go while turning and it keeps spinning, then slows.
      orb.spin = !cancelled && e.timeStamp - was.at < 90 ? clamp(was.vel, -14, 14) : 0;
      return kick();
    }
    if (!was.tearing) {
      if (!cancelled) autoOpen();
      return;
    }
    // Past the threshold it opens. So does a quick flick that was let go while still moving.
    const flick = e.timeStamp - was.at < 90 && was.vel > 1.6 && st.goal > 0.12;
    const will = !cancelled && (flick || Math.max(st.goal, st.value) >= within("openThreshold", opts.openThreshold, 0.2, 0.9, 0.6));
    st.goal = will ? 1 : 0;
    st.mode = "settle";
    opts.onTearEnd?.(will);
    kick();
  };
  const onUp = (e: PointerEvent) => end(e, false);
  const onCancel = (e: PointerEvent) => end(e, true);
  const onLeave = () => {
    if (!drag) st.hover = false;
    kick();
  };
  const onKey = (e: KeyboardEvent) => {
    if (opts.interactive === false) return;
    if (orbit() && !st.opened && e.key.startsWith("Arrow")) {
      e.preventDefault();
      if (e.key === "ArrowLeft") orb.spin -= 2.2;
      if (e.key === "ArrowRight") orb.spin += 2.2;
      if (e.key === "ArrowUp") orb.pitch = clamp(orb.pitch - 0.15, -0.6, 0.6);
      if (e.key === "ArrowDown") orb.pitch = clamp(orb.pitch + 0.15, -0.6, 0.6);
      return kick();
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      autoOpen();
    }
  };
  const onClick = (e: MouseEvent) => {
    // Clicks from assistive tech arrive with no pointer events before them.
    if (e.detail === 0 && opts.interactive !== false) autoOpen();
  };

  button.addEventListener("pointerdown", onDown);
  button.addEventListener("pointerup", onUp);
  button.addEventListener("pointercancel", onCancel);
  button.addEventListener("keydown", onKey);
  button.addEventListener("click", onClick);
  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerleave", onLeave);
  host.addEventListener("pointerenter", forget);
  window.addEventListener("scroll", forget, { passive: true, capture: true });
  button.setAttribute("aria-label", opts.label ?? "Open the pack");

  // The observer hands over the new size, so resizing never asks the browser to lay the page out.
  if (opts.hidden) button.style.display = "none";
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver((entries) => size(entries[entries.length - 1].contentRect)) : null;
  ro?.observe(host);
  const io =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver((entries) => {
          visible = entries[entries.length - 1].isIntersecting;
          if (visible) kick();
        })
      : null;
  io?.observe(host);
  const onTheme = () => {
    pageLight = pageIsLight(host);
    refreshArt();
    els.scene?.themed?.();
  };
  const mo = typeof MutationObserver === "function" ? new MutationObserver(onTheme) : null;
  mo?.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
  const scheme = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
  scheme?.addEventListener?.("change", onTheme);
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  const onRestored = () => {
    lost = false;
    try {
      renderer = new PackRenderer(canvas, aspect(), fit());
    } catch {
      renderer = null;
    }
    size();
    refreshArt(true);
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  const onVisibility = () => {
    if (!document.hidden) kick();
  };
  document.addEventListener("visibilitychange", onVisibility);
  document.fonts?.ready.then(() => !destroyed && refreshArt(true));

  size();
  refreshArt(true);
  if (opts.open !== undefined) {
    st.value = st.goal = clamp(opts.open, 0, 1);
    st.emitted = st.value;
  }

  function reset() {
    st.value = st.vel = st.goal = st.fly = st.drop = st.pull = 0;
    st.mode = "idle";
    st.opened = false;
    // Whoever follows the tear hears that it is back at zero, as after any other move.
    emit();
    orb.yaw = orb.pitch = orb.spin = 0;
    orb.returning = false;
    button.style.display = "";
    host.removeAttribute("data-pk-open");
    canvas.style.opacity = "";
    canvas.style.transition = "";
    if (els.shadow) els.shadow.style.opacity = "";
    setOpenVar(0);
    kick();
  }

  // Built again on elements an earlier pack left open. React does this when it shows a
  // hidden page again (its effects are run afresh, the elements are kept). The pack carries
  // on open and does not announce the opening a second time.
  if (host.hasAttribute("data-pk-open")) {
    st.opened = true;
    st.value = st.goal = st.emitted = 1;
    st.fly = 1;
    st.drop = (opts.dropOnOpen ?? true) ? 1 : 0;
    button.style.display = "none";
  }

  return {
    get webgl() {
      return !!renderer;
    },
    open: autoOpen,
    reset,
    redraw: kick,
    update(next) {
      const before = opts;
      opts = { ...opts, ...next };
      if (renderer && (aspect() !== (before.aspect ?? DEFAULT_ASPECT) || fit() !== (before.fit ?? DEFAULT_FIT))) {
        renderer.setShape(aspect(), fit());
        bakeKey = "";
      }
      const bk = `${seed()}|${dir()}`;
      if (renderer && bk !== bakeKey) {
        bakeKey = bk;
        needBake = true;
      }
      button.setAttribute("aria-label", opts.label ?? "Open the pack");
      refreshArt();
      // A value we did not just report ourselves is the outside world moving the tear.
      if (next.open !== undefined && Math.abs(next.open - st.emitted) > 0.0006 && !drag && st.mode !== "auto") {
        const v = clamp(next.open, 0, 1);
        if (st.opened && v < 0.999) reset();
        st.value = st.goal = st.emitted = v;
        st.vel = 0;
        st.mode = "idle";
      }
      kick();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      clearTimeout(nap);
      button.removeEventListener("pointerdown", onDown);
      button.removeEventListener("pointerup", onUp);
      button.removeEventListener("pointercancel", onCancel);
      button.removeEventListener("keydown", onKey);
      button.removeEventListener("click", onClick);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointerenter", forget);
      window.removeEventListener("scroll", forget, { capture: true });
      ro?.disconnect();
      io?.disconnect();
      mo?.disconnect();
      scheme?.removeEventListener?.("change", onTheme);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      probe.remove();
      renderer?.dispose();
    },
  };
}

/**
 * Builds a pack inside any element, for use without React.
 * Returns the handle plus `slot`, the element to put your cards in.
 */
export function mountPack(host: HTMLElement, options: PackOptions = {}): PackHandle & { slot: HTMLElement } {
  const css = packStyles(options.aspect, options.fit);
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, style: object) => {
    const el = document.createElement(tag);
    Object.assign(el.style, style);
    host.appendChild(el);
    return el;
  };
  const keepAspect = host.style.aspectRatio || getComputedStyle(host).aspectRatio;
  const positioned = getComputedStyle(host).position !== "static";
  Object.assign(host.style, css.host, positioned ? { position: host.style.position } : null);
  if (keepAspect && keepAspect !== "auto") host.style.aspectRatio = keepAspect;
  const shadow = make("div", css.shadow);
  const glow = make("div", css.glow);
  const slot = make("div", css.slot);
  const canvas = make("canvas", css.canvas);
  canvas.setAttribute("aria-hidden", "true");
  const button = make("button", css.button);
  button.type = "button";
  const handle = createPack({ host, canvas, button, glow, shadow, slot }, options);

  return {
    get webgl() {
      return handle.webgl;
    },
    open: handle.open,
    reset: handle.reset,
    update: handle.update,
    redraw: handle.redraw,
    slot,
    destroy() {
      handle.destroy();
      [shadow, glow, slot, canvas, button].forEach((el) => el.remove());
    },
  };
}
