# Designing with foilpack

You can get a pack on screen with no design at all, and you can replace every part of it. This guide goes from the least work to the most.

There are two things to design: the **pack** and the **cards**. Both are printed the same way, as two flat pictures:

- the **colour layer**: what is printed
- the **mask layer**: what the surface is made of, painted on black
  - red: bare mirror metal
  - green: holo
  - blue: raised (embossed)
  - mix them: magenta is raised metal, which is how stamped lettering is done

Under red, the colour layer sets the tint of the metal: paint gold there and you get gold.

The built-in look follows one idea, and it helps to keep it when you design your own: **one flat ink colour, one piece of metal, quiet type**. The more of the pack you make shiny, the less any of it stands out.

## 1. Use the default and set a few values

```ts
mountPack(host, {
  design: {
    title: "Unwrapped",
    logo: { path: "M50 6 5 75 50 94 95 75Z" },   // SVG path data in a 100 x 100 box
    kicker: "Series 01",
    edition: "2026",
    smallPrint: "12 stories inside",
    colors: ["#111015", "#39364a", "#c9a45c", "#efe4c8"],   // ground, second, and two more for the colour strip
    ink: "#ece6d8",        // printed text
    foil: "#e9c877",       // the stamped metal
    pattern: "plain",      // plain | band | split | stripe
    finish: "metal",       // metal | holo | gloss | satin | film
  },
});
```

Colours can be CSS variables. With a logo, the logo is the stamped metal and the title is printed. With no logo, the title is stamped instead. `stamp: "mark" | "title" | "both" | "none"` overrides that.

## 2. Rearrange the built-in layout

The layout is eight pieces. Each can be moved, resized, re-aligned or switched off. Positions are shares of the pack's width (x) and height (y) from the top left; `size` is a share of the width.

| Piece | What it is | Default position |
|---|---|---|
| `kicker` | small label, top left | x 0.08, y 0.115 |
| `edition` | small label, top right | x 0.92, y 0.115 |
| `mark` | the logo | x 0.5, y 0.40, size 0.46 |
| `title` | the title | x 0.5, y 0.668, size 0.082 |
| `rule` | hairline above the foot | x 0.08, y 0.802, size 0.84 |
| `strip` | the colour strip | x 0.08, y 0.84, size 0.03 |
| `smallPrint` | bottom left text | x 0.08, y 0.888 |
| `lot` | lot number, bottom right | x 0.92, y 0.888 |

```ts
design: {
  title: "Rouge\nNo. 7",
  pattern: "split",
  layout: {
    title: { y: 0.34, size: 0.17 },              // bigger and higher
    strip: { x: 0.5, align: "center", y: 0.9 },  // centred
    edition: false,                              // gone
    lot: false,
    rule: false,
  },
}
```

`lot: "Batch 12"` changes the lot text. `layout: false` removes every piece and leaves only the ground or your picture.

The foil is kept smoother over the two rows of small print so they stay readable. If you move small text elsewhere, tell it where with `calm: [[from, to, amount]]`, measured from the top.

## 3. Bring a picture

Export the front of the pack from any design tool, at the pack's proportions (1 wide by 1.62 tall by default), and hand it over. PNG, JPEG, SVG markup or a URL all work.

```ts
design: {
  art: "/packs/matcha.png",        // or an <svg>…</svg> string, an <img>, a canvas
  artMask: "/packs/matcha-mask.png", // optional: black, with red / green / blue where you want metal, holo, raised
  layout: false,                   // your picture is the whole design
}
```

Leave `layout` on if you want the built-in pieces printed over your picture. With no `artMask` the picture is plain print and the finish alone decides how it shines.

Making the mask in a design tool: duplicate the artboard, fill it black, then recolour only the parts you want to be special. Pure `#ff00ff` for stamped lettering, pure `#00ff00` for a holo area. Raised areas look best on shapes at least 1% of the width thick.

## 4. Draw your own ground

Keep the layout pieces but draw what is behind them. The function is called once for each layer.

```ts
design: {
  title: "Dots",
  pattern(ctx, info) {
    const color = info.layer === "color";
    ctx.fillStyle = color ? info.colors[0] : "#000";
    ctx.fillRect(0, 0, info.width, info.height);
    ctx.fillStyle = color ? info.colors[1] : "#003300";   // faint holo on the mask
    for (let y = 0; y < 30; y++)
      for (let x = 0; x < 16; x++) {
        ctx.beginPath();
        ctx.arc(((x + (y % 2) / 2) * info.width) / 15, (y * info.height) / 28, info.width * 0.012, 0, 7);
        ctx.fill();
      }
  },
}
```

## 5. Draw everything

`draw` replaces the whole artwork. It gets `{ width, height, crimp, colors, ink, foil, layer, art, design }`. `crimp` is the height of each sealed end in pixels; keep important things clear of it. `art` is the picture from `design.art` once it has loaded, or its `artMask` on the mask layer; it is `null` before that and on the back. `design` has the words.

```ts
design: {
  draw(ctx, { width: w, height: h, layer }) {
    if (layer === "color") {
      ctx.fillStyle = "#12331f";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#e9c877";
      ctx.font = `600 ${w * 0.16}px Georgia`;
      ctx.textAlign = "center";
      ctx.fillText("Matcha", w / 2, h / 2);
    } else {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#ff00ff";           // the word is stamped metal
      ctx.font = `600 ${w * 0.16}px Georgia`;
      ctx.textAlign = "center";
      ctx.fillText("Matcha", w / 2, h / 2);
    }
  },
}
```

If your `draw` uses web fonts, load them first (`document.fonts.load(...)`), then mount.

## 6. Cards

A card works the same way. The quick route is a theme plus content:

```tsx
<Card theme={flagship} content={{ title, kicker, number, rarity, facts, text, logo }} art={picture} artMask={pictureMask} />
```

To design the whole face yourself, give it layers. Each is an image, canvas, SVG markup, URL or draw function:

```tsx
<Card front={{ color: frontArt, mask: frontMask }} back={{ color: backArt, mask: backMask }} finish="gloss" holoPattern="lines" texture="linen" edge="#e9c877" />
```

`finish` is a preset or four numbers from 0 to 1: `{ metal, holo, coat, rough }`.

## 7. Your own style

A style (a `Theme`) dresses a pack and its cards as a set. Start from one and change values:

```ts
import { defineTheme, flagship } from "@asamgx/foilpack";

export const royal = defineTheme(flagship, {
  name: "royal",
  colors: ["#0a1740", "#16307a", "#7dd3fc", "#e0f2fe"],
  ink: "#e7eefc",
  foil: "#dfe6f2",
  pack: { pattern: "band", finish: "holo" },
  card: { holoPattern: "ice", edge: "#dfe6f2" },
});
```

Or write the card frame yourself. A frame is a function that draws one layer of a card front from its content. `f.surface(color, kind)` gives you the right fill for the layer being drawn, so one piece of code draws both layers:

```ts
import { cover, flagship, tracked, type FrameDraw, type Theme } from "@asamgx/foilpack";

const frame: FrameDraw = (ctx, f) => {
  const { width: w, height: h, content: c } = f;
  ctx.fillStyle = f.surface(f.colors[0]);                 // print
  ctx.fillRect(0, 0, w, h);
  if (f.art) cover(ctx, f.art, w * 0.06, w * 0.06, w * 0.88, h * 0.6);
  ctx.fillStyle = f.surface(f.foil, "foil");              // stamped metal
  if (c.title) tracked(ctx, c.title, w * 0.08, h * 0.76, w * 0.1, 600, f.font, 0, "left", w * 0.84, false);
  ctx.fillStyle = f.surface(f.ink);
  if (c.number) tracked(ctx, c.number, w * 0.08, h * 0.92, w * 0.03, 500, f.mono, 0.02, "left", w * 0.4, false);
};

export const mine: Theme = { ...flagship, name: "mine", frame, back: flagship.back };
```

`f.surface` kinds: `"print"` (default), `"metal"` (bare metal), `"foil"` (raised metal), `"holo"`, `"raised"`. `f.rarity` is 0 for common up to 4 for legendary, and `f.art` is the picture for the layer being drawn (the art on the colour layer, its mask on the mask layer).

Helpers you can import: `cover` (fit a picture to a box), `tracked` (text with letter spacing that shrinks to fit), `wrap` (wrapped text), `roundRect`, `pips`, `drawLogo`. The built-in styles in `src/core/theme.ts`, `src/core/themes-more.ts` and `src/core/theme-ticket.ts` are the worked examples: Flagship is the restrained one, Arcade shows how far a frame can go (it turns the picture into pixel art), and Ticket shows a pack drawn entirely by the theme, with a third layer of small text kept readable over the light.

## Light and dark pages

A theme may carry a `light` part: the colours, and anything under `pack` or `card`, that change on a light page.

```ts
const mine = defineTheme(flagship, {
  colors: ["#101a3a", "#1c2b5e", "#ffc936", "#ffffff"],
  light: { colors: ["#fff8e6", "#ffe9b0", "#101a3a", "#101a3a"], ink: "#101a3a", pack: { finish: "satin" } },
});
```

`scheme` chooses: `"auto"` (the default) follows the page, `"dark"` and `"light"` fix it. Giving a theme new colours with `defineTheme` drops the base theme's light part, so your colours are never swapped for someone else's; add your own `light` if you want both.

## 8. Fine control

Past the artwork, every physical property of the foil and the cards has a setting. All are optional, all are plain numbers, and none costs anything at run time: they are baked once or passed straight to the graphics card.

**Nothing here can break the pack.** Every number has a range. A value outside it is pulled back in and reported once in the console. Whatever you set, the pack stays readable, can always be torn open by drag, click or keyboard, still honours reduced motion, and runs at the same speed. That is the library's side of the deal: you choose how it looks and feels, it guarantees how it is rendered and behaves.

Multipliers run from 0 (off) through 1 (the default).

| Option | What it does | Range | Default |
|---|---|---|---|
| `creases.amount` | how deep the creases are | 0 to 2 | 1 |
| `creases.size` | fine crumple (low) to a few big folds (high) | 0.5 to 2 | 1 |
| `creases.pleats` | short pleats running out of each sealed end | 0 to 2 | 1 |
| `creases.ribs` | ribs pressed into the sealed ends | 0 to 2 | 1 |
| `tear.at` | where the tear runs, share of height from the top | 0.09 to 0.3 | 0.12 |
| `tear.ragged` | how ragged the torn edge is; 0 is a straight cut | 0 to 2 | 1 |
| `tear.curl` | how wide the torn strip curls | 0.5 to 2 | 1 |
| `tear.seconds` | how long a click or key takes to tear it | 0.4 to 3 | 0.95 |
| `openThreshold` | how far a drag must go before it finishes by itself | 0.2 to 0.9 | 0.6 |
| `shape.puff` | how far the middle bulges | 0 to 0.3 | 0.095 |
| `shape.waist` | how much the sides draw in | 0 to 0.15 | 0.045 |
| `shape.teeth` | teeth along each sealed end; fewer are cut deeper, more are cut shallower | 4 to 60 | 26 (17 on film) |
| `shape.teethDepth` | how deep the teeth cut, as a multiple of the usual; 0 is a straight edge | 0 to 2.5 | 1 |
| `aspect` | height divided by width | 1 to 2.4 | 1.62 |
| `fit` | share of the element's height the pack takes | 0.2 to 1 | 0.62 |
| `cardAspect` on a stage, `aspect` on a `Card` | height of a card divided by its width; below 1 it is wider than tall. The built-in frames fit every shape; on cards shorter than 1.4 their type shrinks with the height | 0.5 to 2.4 | 1.4 |
| `cardWidth` on a stage | width of a card, where the pack is 1 wide | 0.2 to 2 | 0.86 |
| `cardResolution` on a stage | pixels across that card art is drawn at | 64 to 2048 | 512, or 384 on small screens |
| `glow` in a card's pose | light behind the card | 0 to 2 | 0 |
| `textureDepth` on a card or a theme | how deep `texture` is pressed in | 0 to 3 | 1 |
| `motion.tilt` | how far it tilts to the pointer | 0 to 2 | 1 |
| `motion.sway` | how far it sways while idle | 0 to 2 | 1 |
| `motion.float` | how far it bobs while idle | 0 to 2 | 1 |
| `motion.spring` | lazier (low) or snappier (high) springs | 0.5 to 2 | 1 |
| `light.angle` | turns the studio lights round the object, degrees | -180 to 180 | 0 |
| `light.exposure` | brightness of reflections; printed colours are unchanged | 0.5 to 1.6 | 1 |
| `light.lip` | light spilling over the lip of the opened pack | 0 to 2 | 1 |
| `design.finish` | a name, or `{ metal, holo, coat, rough }` | each 0 to 1 | `"metal"` |

```ts
mountPack(host, {
  creases: { amount: 0.4, size: 1.6 },          // a few soft, large folds
  tear: { at: 0.2, ragged: 0, curl: 1.5 },      // a clean cut lower down
  motion: { sway: 0.5, spring: 1.4 },
  light: { angle: -60 },                         // key light from the left
  design: { finish: { metal: 0.6, holo: 0.2, coat: 0.4, rough: 0.5 } },
});
```

For cards:

| Option | What it does | Range | Default |
|---|---|---|---|
| `finish` | a name, or `{ metal, holo, coat, rough }` | each 0 to 1 | `"gloss"` |
| `holoPattern` | `plain`, `ice`, `lines`, `dots` | | `plain` |
| `texture` | `none`, `linen`, `brushed`, `etched` | | `none` |
| `edge` | colour of the card's edge | any CSS colour | the foil colour |
| `corner` | corner radius, share of the width | | 0.045 |
| `thickness` | how thick the card is | 0 to 3 | 1 |
| `bend` | how much it bows; 0 is flat | 0 to 3 | 1 |
| `shadow` | on, off, or strength | 0 to 1 | on |
| `tiltRange` | how far it tilts to the pointer | 0 to 2 | 1 |
| `light` | `{ angle, exposure }`, as for the pack | | |

On a stage, the stage's `light` lights the pack and every card, so they always agree. A card lying on another card casts no shadow of its own, so a deck has one shadow and not twelve; fanned or lifted cards keep theirs.

Four finished packs, with their cards, are on the [website](https://foilpack.andrewsam.xyz) and in the [playground](https://foilpack.andrewsam.xyz/playground/). Open one there and press "Get the code" for its whole source and its pictures.

Try every one of these live in the playground: `npx @asamgx/foilpack-playground`.

## What you cannot change yet

- The kind of crease: there are two (stiff foil, and thin film with `finish: "film"`), chosen by the finish. Their depth, size, pleats and ribs are adjustable, and `seed` gives a different set.
- The height of the sealed ends is fixed at 7% of the pack.
- The pack is always a sealed sachet with two crimped ends. Its proportions, bulge, waist and teeth are adjustable with `aspect` and `shape`.
- The studio itself (which lights there are) is fixed; you can turn it and change its exposure.
- The opening light is one soft swell; you can set its colour with `glow` or turn it off with `glow: false`.
