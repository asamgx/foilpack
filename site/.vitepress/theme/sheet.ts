import {
  arcade, halftone, cover, defineTheme, flagship, flip, mountPack, mountStage, paper, ticket,
  type CardTexture, type HoloPattern, type PackFinish, type StageCard, type StageCardOptions,
} from "@asamgx/foilpack/core";
import { relics } from "../../../designs/relics/theme";
import eyeShape from "./eye-shape.webp";
import { FILES, loadFont, loadPicture } from "./pictures";
import { INKS, ROWS, nest, type Settings } from "./variety";

const MONO = "'Martian Mono', ui-monospace, monospace";
const LOGO = "M20 6H80V28L20 64ZM80 42V94H20V78Z";

const bare = defineTheme(flagship, {
  name: "bare",
  colors: ["#0b0722", "#2a1a66", "#f3c878", "#fff6e2"],
  foil: "#f3c878",
  frame: (ctx, f) => f.art && cover(ctx, f.art, 0, 0, f.width, f.height),
  back: relics.back,
  card: { finish: "gloss", holoPattern: "plain", texture: "none", corner: 0.045, edge: "#f3c878", byRarity: {} },
});

const THEMES = { halftone, arcade, paper, ticket };
const content = { title: "Glass Garden", kicker: "Machines", number: "03", rarity: "rare", facts: [{ label: "Petals", value: "62" }] };

function tinted(shape: HTMLImageElement | HTMLCanvasElement, color: string) {
  const c = document.createElement("canvas");
  c.width = shape.width;
  c.height = shape.height;
  const ctx = c.getContext("2d")!;
  ctx.arc(c.width / 2, c.height * 0.48, c.width * 0.47, 0, 7);
  ctx.save();
  ctx.clip();
  ctx.drawImage(shape, 0, 0);
  ctx.restore();
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

type Option = (typeof ROWS)[number]["option"];

/** Each row's picture, and the two colours its cards wear until it arrives. */
const PICTURE: Record<Option, [name: string, from: string, to: string]> = {
  theme: ["bloom", "#c9c8f0", "#8f7fd6"],
  holoPattern: ["gate", "#2a1250", "#e8715f"],
  texture: ["field", "#3fc7b0", "#062a55"],
  finish: ["flux", "#ff5a1f", "#d3103c"],
  artMask: ["eye", "#0d5a4c", "#04110f"],
  corner: ["core", "#2456c9", "#050a18"],
};
const CAMERA = 4.2;
/** How each row is turned to the light. A card off to the side is turned a little more, so that a row is lit alike. */
const LEAN: Record<Option, number> = { theme: 0, holoPattern: 0.04, texture: 0.12, finish: -0.12, artMask: 0.04, corner: 0.08 };
const MASKS: Record<string, string> = { metal: "#ff0000", holo: "#00ff00", raised: "#0000ff" };

function plain(from: string, to: string) {
  const c = document.createElement("canvas");
  c.width = 50;
  c.height = 70;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 70);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 50, 70);
  return c;
}

async function print(card: StageCard, option: Option, value: string) {
  const name = PICTURE[option][0];
  const tint = option === "artMask" ? MASKS[value] : undefined;
  const mask = tint ? eyeShape : ["theme", "holoPattern", "corner"].includes(option) ? FILES[`${name}-foil.webp`] : undefined;
  const [art, foil] = await Promise.all([loadPicture(FILES[`${name}.webp`]), mask ? loadPicture(mask) : undefined]);
  if (art) card.update({ art, ...(foil && { artMask: tint ? tinted(foil, tint) : foil }) });
}

function setting(option: Option, value: string): StageCardOptions {
  switch (option) {
    case "theme": return { theme: THEMES[value as keyof typeof THEMES], content };
    case "holoPattern": return { finish: "holo", holoPattern: value as HoloPattern };
    case "texture": return { finish: "satin", texture: value as CardTexture, textureDepth: 0.6 };
    case "finish": return { finish: value as PackFinish };
    case "artMask": return {};
    case "corner": return { corner: Number(value) };
  }
}

/** Lays out one card for every cell, all in one canvas. Pictures are printed on as they arrive. */
export function sheet(host: HTMLElement, cells: HTMLElement[], say: (picked: number, foot?: number) => void) {
  const stage = mountStage(host, { hidden: true, interactive: false, idle: false, scheme: "dark", theme: bare, light: { angle: 30 }, fit: 1, cardWidth: 1, cardResolution: innerWidth < 600 ? 320 : 448 });
  const all = ROWS.flatMap((row) => row.values.map((value) => ({ row, value })));
  if (!stage.webgl) {
    stage.destroy();
    all.forEach(({ row, value }, i) => {
      cells[i].style.background = `center / cover url(${FILES[`${PICTURE[row.option][0]}.webp`]})`;
      if (row.option === "corner") cells[i].style.borderRadius = `${+value * 100}% / ${(+value * 100) / 1.4}%`;
    });
    return { flat: true, destroy() {} };
  }

  const grounds = Object.fromEntries(Object.entries(PICTURE).map(([option, [, from, to]]) => [option, plain(from, to)]));

  let picked = -1;
  const dealt = new Set<number>();

  function place(i: number) {
    const card = stage.cards[i];
    const h = host.getBoundingClientRect(), c = cells[i].getBoundingClientRect();
    const u = card.room.height / h.height;
    const x = (c.left + c.width / 2 - h.left - h.width / 2) * u;
    return {
      x,
      y: (h.top + h.height / 2 - c.top - c.height / 2) * u,
      z: 0, rotX: 0, rotY: LEAN[all[i].row.option] - Math.atan(x / CAMERA) / 2, rotZ: 0, inPack: 0,
      scale: (c.width * u) / card.room.card,
    };
  }

  function lift(card: StageCard) {
    const h = host.getBoundingClientRect(), u = card.room.height / h.height;
    const top = Math.max(h.top, 72), foot = Math.min(h.bottom, innerHeight);
    const tall = Math.min((foot - top) * 0.84, h.width * 1.2, 620);
    say(stage.cards.indexOf(card), (top + foot) / 2 - h.top + tall / 2 + host.offsetTop - 8);
    return card.to(
      { x: 0, y: (h.top + h.height / 2 - (top + foot) / 2 + 20) * u, z: 0.3, rotX: 0, rotY: 0, rotZ: 0, scale: (tall * u * 0.94) / card.room.tall },
      { order: 999, stiffness: 130 },
    );
  }

  function back() {
    if (picked < 0) return;
    const i = picked;
    picked = -1;
    say(-1);
    void stage.cards[i].to(place(i), { stiffness: 150 }).then((there) => there && stage.cards[i].set({}, i));
  }

  all.forEach(({ row, value }, i) => {
    const card = stage.addCard({ ...setting(row.option, value), art: grounds[row.option], interactive: true });
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pick";
    button.setAttribute("aria-label", `${row.option}: ${value}`);
    button.addEventListener("click", () => {
      if (picked === i) return void flip(card);
      back();
      picked = i;
      void lift(card);
    });
    card.overlay.style.backfaceVisibility = "visible";
    card.overlay.append(button);
    card.set({ ...place(i), scale: 0.001 }, i);
  });

  const outside = (e: MouseEvent) => {
    if (!(e.target as Element).closest?.(".pick")) back();
  };
  const escape = (e: KeyboardEvent) => e.key === "Escape" && back();
  document.addEventListener("click", outside);
  document.addEventListener("keydown", escape);

  const relay = new ResizeObserver(() => {
    for (const i of dealt) if (i !== picked) stage.cards[i].set(place(i), i);
  });
  relay.observe(host);

  stage.cards.forEach(async (card, i) => {
    await card.load();
    if (!host.isConnected) return;
    dealt.add(i);
    cells[i].classList.add("dealt");
    const at = place(i);
    card.set({ ...at, y: at.y - 0.1, rotY: -1.4 }, i);
    void card.to(at, { stiffness: 80 });
    void print(card, all[i].row.option, all[i].value);
  });

  return {
    flat: false,
    destroy() {
      document.removeEventListener("click", outside);
      document.removeEventListener("keydown", escape);
      relay.disconnect();
      stage.destroy();
    },
  };
}

/** The pack people change. */
export function bench(host: HTMLElement, start: Settings, say: (opened: boolean) => void) {
  void loadFont("Martian Mono");
  const dressed = (settings: Settings) => {
    const { design, ...rest } = nest(settings);
    const { name: _, ...ink } = INKS[design.colors];
    return {
      ...rest,
      design: {
        ...design, ...ink,
        title: "Your name here",
        kicker: "Series 01",
        edition: "Yours",
        smallPrint: "Gum not included",
        logo: { path: LOGO, mode: "fill" as const },
        fontFamily: MONO,
        monoFamily: MONO,
        glow: false as const,
      },
    };
  };
  const pack = mountPack(host, { ...dressed(start), scheme: "dark", idle: false, hint: false, fit: 0.74, label: "Open the pack", onOpen: () => say(true) });

  return {
    show(settings: Settings, tearing: boolean) {
      say(false);
      pack.update({ ...dressed(settings), open: tearing ? 0.55 : 0 });
    },
    seal() {
      say(false);
      pack.reset();
    },
    destroy: () => pack.destroy(),
  };
}
