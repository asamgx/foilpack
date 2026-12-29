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
    colors: ["#111015", "#1f1d28", "#c9a45c", "#efe4c8"],   // ground, second, and two more for the colour strip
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

`draw` replaces the whole artwork. It gets `{ width, height, crimp, colors, ink, foil, layer }`. `crimp` is the height of each sealed end in pixels; keep important things clear of it.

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
import { defineTheme, flagship } from "foilpack";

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
import { cover, tracked, type FrameDraw, type Theme } from "foilpack";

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

Helpers you can import: `cover` (fit a picture to a box), `tracked` (text with letter spacing that shrinks to fit), `wrap` (wrapped text), `roundRect`, `pips`, `drawLogo`. The six built-in styles in `src/core/theme.ts` and `src/core/themes-more.ts` are the worked examples: Flagship is the restrained one, Arcade shows how far a frame can go (it turns the picture into pixel art).

## What you cannot change yet

- The crease pattern: there are two (stiff foil, and thin film with `finish: "film"`), chosen by the finish. `seed` gives a different set of creases.
- The pack is always a sealed sachet with two crimped ends. Its proportions, bulge, waist and teeth are adjustable with `aspect` and `shape`.
- The opening light is one soft swell; you can set its colour with `glow` or turn it off with `glow: false`.
