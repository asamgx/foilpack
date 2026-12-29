# foilpack

A sealed foil pack for the web that the visitor tears open by hand. One small WebGL 2 program, no 3D engine, no dependencies.

Status: early. The pack, the tear, single cards (front, back, edge, flip, tilt, shadow, PNG export), two styles and free rotation work. The shared stage for pack plus cards and card movements are not built yet. See Roadmap.

## Run the demo

```bash
npm install
npm run dev        # http://localhost:5199
```

Useful demo URLs: `?palette=Royal&pattern=aurora&finish=holo`, `?still` (no idle motion), `?bare` (tear amount kept out of React state).

## Install in another project (local path)

```bash
cd /Users/andrewsam/code/packui && npm run build
cd /path/to/your/project && npm install /Users/andrewsam/code/packui
```

`npm install <path>` links the folder, so run `npm run build` here again after any change.

## React

```tsx
import { Pack } from "foilpack";

<Pack
  design={{
    colors: ["var(--pack-a)", "var(--pack-b)", "var(--pack-c)", "var(--pack-d)"],
    ink: "#f3ead7",
    foil: "#e9c877",
    logo: { path: "M50 6 5 75 50 94 95 75Z" },   // SVG path data in a 100 by 100 box
    title: "Unwrapped",
    kicker: "Series 01",
    edition: "2026",
    smallPrint: "12 stories inside",
    pattern: "rays",        // rays | aurora | facet | lines | plain
    finish: "metal",        // metal | holo | gloss | satin | film
  }}
  tearDirection="ltr"
  onTearStart={() => {}}
  onTear={(progress) => {}}       // 0 to 1, every frame it changes
  onTearEnd={(willOpen) => {}}
  onOpen={() => {}}
>
  {/* Rendered behind the pack front, in the pack's box. Real HTML. */}
  <YourCards />
</Pack>
```

- Size it with CSS. It fills its width and keeps a 4:5 box unless you set `aspect-ratio`.
- The module starts with `"use client"`, so it can be imported from a Next.js server component file. It renders plain markup on the server and starts WebGL after mount.
- `--pk-open` (0 to 1) is set on the element holding your children, and `data-pk-open` on the root once open, so cards can react in CSS without React state.
- `open={value}` sets the tear amount from outside. Feed `onTear` back into it if you keep it in state.
- A ref gives `open()`, `reset()`, `update(options)` and `webgl`.

Other options: `aspect`, `fit`, `seed`, `paused`, `interactive`, `openThreshold` (default 0.6), `reducedMotion`, `idle`, `hint`, `dropOnOpen`, `label`. All are documented in `src/core/types.ts`.

## Without React (Svelte, plain JS)

```ts
import { mountPack } from "foilpack/core";

const pack = mountPack(element, { design: { title: "Tonight" }, onOpen: () => {} });
pack.slot.append(cardsElement);   // goes behind the pack front
pack.destroy();
```

`foilpack/core` has no React in it.

## Styles (themes)

A theme is one plain object that gives a pack and its cards a matching style. Two ship today:

- `flagship`: dark foil with stamped metal. Cards are full-art with collector details.
- `classic`: the feel of classic collectible cards: bright border, framed picture, name bar, facts, rarity marks. Its own layout, not any existing game's.

```tsx
import { Pack, Card, flagship, classic, defineTheme } from "foilpack";

<Pack theme={flagship} design={{ title: "Unwrapped", logo }} />

<Card
  theme={flagship}
  content={{
    title: "Night Shift",
    kicker: "Project",
    number: "07 / 12",
    rarity: "rare",                 // common | uncommon | rare | epic | legendary
    facts: [{ label: "Nights", value: "41" }, { label: "Shipped", value: "3" }],
    text: "Built after hours and shipped before anyone asked for it.",
    logo,
  }}
  art={picture}                     // image, canvas, SVG markup, URL or draw function
  artMask={pictureMask}             // optional: red metal, green holo, blue raised
/>

const royal = defineTheme(flagship, { name: "royal", colors: ["#071447", "#1c46c9", "#7dd3fc", "#e0f2fe"], foil: "#e6ebf5" });
```

- The prop is `theme`, not `style`, because in React `style` is CSS.
- The theme draws the card front from `content` and `art` into the color and mask layers, so the frame, title and border are stamped and embossed like the pack. It draws the back too.
- Rarity changes the card: rare and above get holo over the picture when no `artMask` is given, and each theme sets its own holo pattern and finish per rarity.
- Any prop still wins over the theme: `finish`, `holoPattern`, `texture`, `edge`, `corner`, `back`. `frame={false}` or a `front` skips the theme's frame so you draw the whole face.
- Import only the themes you use; the rest are left out of your bundle.
- A theme is `{ name, colors, ink, foil, fontFamily, pack, card, frame, back }`. `frame` and `back` are functions `(ctx, info) => void`; see `src/core/theme.ts` to write your own.
- Colors may be CSS variables.

Styles demo: http://localhost:5199/styles.html

## The "film" finish

`finish: "film"` is thin plastic film instead of stiff foil: the print keeps its colour everywhere, creases only darken it, and a soft sheen with a tight glint along the creases is added on top. Flat sachet shape with straight sides.

```ts
import { mountPack } from "foilpack/core";

mountPack(host, {
  seed: 3,
  design: {
    finish: "film",
    glow: "#dffb08",                       // soft round glow in this colour, no rays
    calm: [[0.14, 0.2], [0.67, 0.8, 0.6]],  // fewer creases here, measured from the top; third number is how much
    textLayer: true,                        // ask draw for a third layer, "text"
    draw(ctx, info) { /* info.layer is "color", "mask" or "text" */ },
  },
});
```

- The "text" layer is drawn on a clear canvas and laid over the light at the end, so small words stay readable.
- `glow` and `rays` work with any finish.
- The mask layer is not used by film; there is no mirror metal, holo or embossing in this finish.
- Film demo: http://localhost:5199/film.html (uses the artwork in `reference/wtfsiw-film`).

## Turning the model, and its shape

```tsx
<Pack control="orbit" />   // drag turns the pack right round, back included; click or Enter opens it
<Card control="orbit" />   // drag turns the card; let go and it settles on the nearer face
<Pack shape={{ puff: 0.2, waist: 0.1, teeth: 12 }} />
```

- Both are optional. The defaults are unchanged: dragging tears the pack, and a card tilts with the pointer.
- In orbit mode the pack keeps spinning after a throw and slows down. Opening from any angle swings it to the front first, then tears. Arrow keys turn it.
- The pack's back has its own artwork (seam, small print, bars) and its own creases. It is only drawn and only uses memory in orbit mode.
- `shape`: `puff` is how far the middle bulges (default 0.095), `waist` how much the sides draw in (default 0.045), `teeth` the count along each sealed end (default 26).

## Card

```tsx
import { Card } from "foilpack";

<Card
  front={{ color: frontArt, mask: frontMask }}
  back={{ color: backArt, mask: backMask }}
  finish="holo"                       // metal | holo | gloss | satin, or { metal, holo, coat, rough } from 0 to 1
  holoPattern="ice"                   // rays | ice | lines | dots | plain
  texture="linen"                     // none | linen | brushed | etched
  edge="#e9c877"
  flipped={false}
  onTilt={(x, y) => {}}               // each from -1 to 1
>
  <a href="/story">Read the story</a>  {/* real HTML, turns with the card */}
</Card>
```

- Each layer is an image, a canvas, an `ImageBitmap`, SVG markup, a URL, or `(ctx, info) => void`. The two layers of a face are independent, so a photo for `color` with SVG markup for `mask` works.
- Mask colors, on black: red is bare mirror metal, green is holo, blue is raised. Mix them (magenta is raised metal). Under red, the color layer sets the metal's tint.
- The card uses the same lighting code as the pack (`src/core/glsl.ts`), so they match.
- `--pk-tilt-x` and `--pk-tilt-y` are set on the children's wrapper.
- A ref gives `flip()`, `update(options)` and `toBlob({ tilt, width })`, which returns a PNG of the art at a fixed angle. HTML children are not in the image.
- Without React: `mountCard(element, options)` from `foilpack/core`.
- Today each `Card` has its own WebGL context. The shared stage will put a pack and all its cards in one.

Card demo: http://localhost:5199/card.html

## Behaviour

- Drag across the pack: the tear follows the pointer both ways. Let go early and it springs back; past `openThreshold` it finishes by itself.
- A quick flick opens it even if let go before the threshold.
- Click, Enter or Space plays the tear.
- While idle, the corner lifts every few seconds to show it can be torn (`hint={false}` turns it off).
- Reduced motion: a still pack that fades open. No dragging.
- No WebGL 2: the flat artwork is shown and fades open.
- Colors may be CSS variables. They are read again when `class`, `style` or `data-theme` changes on `<html>`, or the system color scheme changes.
- Drawing stops when the pack is off screen, paused, or nothing is moving.
- If the browser takes the graphics context away (phones do this to background tabs), the pack and cards rebuild themselves when it returns.
- If a device cannot keep up while animating (30 slow frames in a row), the drawing resolution steps down, to no less than 60% and never below one pixel per CSS pixel. It does not step back up.

## How it stays fast

- Creases, crimp ribs, embossing and the tear line are worked out once into a texture. A frame is three texture reads per pixel.
- The curl of the torn strip is done in the vertex shader. Per frame the CPU sends about a dozen numbers and two draw calls.
- Nothing reads layout while the pointer moves, and nothing is drawn when the picture would be identical. A frame allocates no memory.
- While only the idle float is moving, it draws about 30 frames a second and sleeps in between.
- No depth buffer, and no multisampling on screens of 1.5x and sharper: triangles are sent back to front and edges are smoothed in the shader, so the canvas needs a fraction of the memory.
- Shaders build in the background where the browser allows it, so start-up does not block the page.
- Art is drawn at the size it is shown and the 2D canvases are released after upload.

## Benchmark

`demo/bench/three.ts` builds the same idle pack the usual way (three.js, physically based material, environment map) so there is something to compare against. `npm run bench:size` reports what each ships; the pages are at `/bench/foilpack.html` and `/bench/three.html` on the demo server, and each exposes `window.throughput(n)`.

## Roadmap

1. Done: styles (Flagship, Classic), card frames drawn from content, free rotation and shape settings.
2. Shared stage: a pack and its cards in one WebGL context, so the card that rises out of the pack is the one the visitor then holds. Per card: position, rotation, scale, stacking order, and a way to animate them.
3. Movement presets on top of the stage: rise, deal, fan into a hand, rare reveal, collected pile.
4. Later styles: sports chrome (brushed metal, refractor lines), arcade/pixel, minimal paper (matte, one foil stamp), playful (the bright "Sunny" pack).
5. Two-image blend on a face that follows tilt, and a second art layer with parallax.
