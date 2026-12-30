# Writing a theme

A theme is one object that gives a pack and its cards a matching look. This guide builds one in steps, each small enough to stop at.

Read [Designing a pack](designing.md) first if you only want to change the pack. A theme is for when the cards should change too.

## What a theme holds

| Part | What it is |
|---|---|
| `name` | A short unique name |
| `colors` | Four colours. The first is the ground; the rest are for your frame to use |
| `ink`, `foil` | The colour of small printed text, and of stamped metal |
| `fontFamily`, `monoFamily` | Fonts for titles and for numbers |
| `pack` | Defaults for the pack's design |
| `card` | How cards are finished, and what changes by rarity |
| `frame` | A function that draws a card's front |
| `back` | A function that draws a card's back |
| `light` | What changes on a light page |

## 1. Recolour an existing theme

`defineTheme` copies a theme and replaces what you give it.

```ts
import { defineTheme, flagship } from "@asamgx/foilpack/core";

export const harbour = defineTheme(flagship, {
  name: "harbour",
  colors: ["#0b2a3a", "#134a63", "#f2c14e", "#f7f3e8"],
  ink: "#f7f3e8",
  foil: "#f2c14e",
});
```

Giving new colours drops the base theme's light-page colours, so yours are never swapped for someone else's. Step 6 adds your own.

## 2. Change how cards are finished

`card` sets the finish for every card, and `byRarity` adds to it for a rarity. Rarity names are `common`, `uncommon`, `rare`, `epic` and `legendary`.

```ts
import { defineTheme, flagship } from "@asamgx/foilpack/core";

export const harbour = defineTheme(flagship, {
  name: "harbour",
  card: {
    finish: { metal: 0.05, holo: 0, coat: 0.6, rough: 0.3 },
    texture: "linen",
    corner: 0.03,
    edge: "#f2c14e",
    byRarity: {
      epic: { holoPattern: "ice" },
      legendary: { finish: { metal: 0.3, holo: 0.3, coat: 0.8, rough: 0.2 }, holoPattern: "lines" },
    },
  },
});
```

The four finish numbers each run from 0 to 1: `metal` is how much foil shows through the print, `holo` how much rainbow, `coat` how much clear lacquer lies on top, and `rough` how blurred the reflections are.

## 3. Draw the front yourself

A card face is printed as two flat pictures. The **colour layer** is what is printed. The **mask layer** says what each part is made of, painted on black: red is bare metal, green is rainbow foil, blue is raised.

Your `frame` function is called once for each layer with the same information. You rarely need to think about the mask: `f.surface(colour, kind)` returns the colour on the colour layer and the right mask colour on the mask layer.

| `kind` | What it gives |
|---|---|
| `"print"` (the default) | Plain ink |
| `"metal"` | Bare mirror metal, tinted by the colour |
| `"foil"` | Stamped metal: bare and raised |
| `"holo"` | Rainbow foil |
| `"raised"` | Ink, embossed |

```ts
import { cover, type FrameDraw } from "@asamgx/foilpack/core";

export const postcardFront: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content, layer } = f;
  const u = w / 100;

  ctx.fillStyle = f.surface(f.colors[0]);
  ctx.fillRect(0, 0, w, h);

  // The picture, with a white border, cropped to fill its window.
  const x = 7 * u, y = 7 * u, pw = w - 14 * u, ph = h * 0.6;
  ctx.fillStyle = f.surface("#ffffff");
  ctx.fillRect(x - 2 * u, y - 2 * u, pw + 4 * u, ph + 4 * u);
  if (f.art) cover(ctx, f.art, x, y, pw, ph);
  else {
    // No picture: a plain panel, rainbow on rare cards and above.
    ctx.fillStyle = f.surface(f.colors[1], f.rarity >= 2 ? "holo" : "print");
    ctx.fillRect(x, y, pw, ph);
  }

  // The title is embossed, so it catches the light.
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = f.surface(f.foil, "raised");
  ctx.font = `700 ${9 * u}px ${f.font}`;
  ctx.fillText(content.title ?? "", x, y + ph + 15 * u, pw);

  // Small words are print only. On the mask they would be black, which is what is already there.
  if (layer !== "color") return;
  ctx.fillStyle = f.ink;
  ctx.font = `500 ${4 * u}px ${f.font}`;
  ctx.fillText(content.kicker ?? "", x, y + ph + 22 * u, pw);
  ctx.textAlign = "right";
  ctx.fillText(content.number ?? "", w - x, h - 7 * u);
};
```

Things to know:

- **Work in shares of the width.** The canvas is 384 to 1024 pixels wide depending on the screen. `u = w / 100` keeps your layout the same at every size.
- **`f.art` is the picture for this layer:** the card's `art` on the colour layer and its `artMask` on the mask layer, or `null`. `f.hasArt` is true on both layers when a picture was given.
- **`f.rarity`** is 0 for common up to 4 for legendary.
- **Fonts must be loaded before the card is painted.** Words are drawn onto the card, so a font that arrives later is not picked up. Wait for `document.fonts.ready`, or load the font yourself, before you mount.
- **`cover`** draws a picture cropped to fill a box. `wrap`, `tracked`, `roundRect` and `pips` are exported too.

## 4. Draw the back

The back is drawn the same way. Cards of one theme share one back, so it is painted once however many cards there are.

```ts
import type { FrameDraw } from "@asamgx/foilpack/core";

export const postcardBack: FrameDraw = (ctx, f) => {
  const { width: w, height: h } = f;
  ctx.fillStyle = f.surface(f.colors[1]);
  ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = w * 0.03;
  ctx.strokeStyle = f.surface(f.foil, "metal");
  ctx.strokeRect(w * 0.08, w * 0.08, w * 0.84, h - w * 0.16);
};
```

Large areas of bare metal on a back catch the lamp whenever a card turns. If that is too much, use `"raised"` or plain print.

## 5. Give the pack its defaults

`pack` holds any part of a pack's design. Whoever uses the theme can still override each one through `design`.

```ts
import { defineTheme, flagship } from "@asamgx/foilpack/core";

export const harbour = defineTheme(flagship, {
  name: "harbour",
  colors: ["#0b2a3a", "#134a63", "#f2c14e", "#f7f3e8"],
  pack: { pattern: "band", finish: "satin", glow: "#f2c14e", stamp: "title" },
});
```

For a pack that is printed entirely by the theme, set `pack.draw`. The built-in `ticket` theme does this; its source is `src/core/theme-ticket.ts`.

## 6. Say what changes on a light page

By default a pack follows the page it is on. A theme looks the same everywhere unless it has a `light` part, which may hold colours and anything under `pack` or `card`.

```ts
import { defineTheme, flagship } from "@asamgx/foilpack/core";

export const harbour = defineTheme(flagship, {
  name: "harbour",
  colors: ["#0b2a3a", "#134a63", "#f2c14e", "#f7f3e8"],
  ink: "#f7f3e8",
  foil: "#f2c14e",
  light: {
    colors: ["#f7f3e8", "#e8e1cf", "#0b2a3a", "#0b2a3a"],
    ink: "#0b2a3a",
    foil: "#c9962a",
    pack: { finish: "satin" },
  },
});
```

A mirror finish on a pale pack looks like chrome. `satin` or `gloss` usually suits a light look better.

## 7. Put it together

```ts
import { cover, defineTheme, flagship, type FrameDraw } from "@asamgx/foilpack/core";

const front: FrameDraw = (ctx, f) => {
  ctx.fillStyle = f.surface(f.colors[0]);
  ctx.fillRect(0, 0, f.width, f.height);
  if (f.art) cover(ctx, f.art, 0, 0, f.width, f.height * 0.7);
  ctx.fillStyle = f.surface(f.foil, "raised");
  ctx.font = `700 ${f.width * 0.09}px ${f.font}`;
  ctx.fillText(f.content.title ?? "", f.width * 0.07, f.height * 0.82, f.width * 0.86);
};

const back: FrameDraw = (ctx, f) => {
  ctx.fillStyle = f.surface(f.colors[1]);
  ctx.fillRect(0, 0, f.width, f.height);
};

export const harbour = defineTheme(flagship, {
  name: "harbour",
  colors: ["#0b2a3a", "#134a63", "#f2c14e", "#f7f3e8"],
  ink: "#f7f3e8",
  foil: "#f2c14e",
  pack: { pattern: "band" },
  card: { finish: { metal: 0.05, holo: 0, coat: 0.6, rough: 0.3 }, corner: 0.03 },
  frame: front,
  back,
  light: { colors: ["#f7f3e8", "#e8e1cf", "#0b2a3a", "#0b2a3a"], ink: "#0b2a3a", foil: "#c9962a" },
});
```

Use it as `theme={harbour}` on a `Stage`, `Pack` or `Card`, or as `theme: harbour` without React.

## Check it

- **Every rarity.** Give five cards the five rarity names and look at them side by side.
- **With and without a picture.** `f.art` is `null` when a card has none.
- **Long and short titles.** `fillText` takes a maximum width as its fourth argument, which squeezes text that is too long; `wrap` breaks it over lines.
- **Small.** Cards in a fan are often 100 pixels wide. Words under about 4% of the card's width cannot be read there.
- **Turning.** Flip a card and watch the lamp cross it. A flash means too much bare metal or too much `coat`.
- **A light page and a dark one.**

The playground is the quickest place to do all of this: clone the repository, add your theme to the list in `demo/customize.tsx`, and run `npm run playground`.

The built-in themes are worked examples. `src/core/theme.ts` has the restrained one (`flagship`) and `classic`; `src/core/themes-more.ts` has `chrome`, `arcade`, `paper` and `playful`; `src/core/theme-halftone.ts` draws both a pack and its cards.
