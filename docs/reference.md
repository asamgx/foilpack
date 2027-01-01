# Reference

Everything the library exports and how it behaves. For changing how a pack and its cards look, see [designing.md](designing.md).

- [Pack](#pack)
- [Stage: a pack and its cards in one canvas](#stage-a-pack-and-its-cards-in-one-canvas)
- [Card](#card)
- [Themes](#themes)
- [Light and dark pages](#light-and-dark-pages)
- [Fine control](#fine-control)
- [Turning the model, and its shape](#turning-the-model-and-its-shape)
- [The film finish](#the-film-finish)
- [Behaviour](#behaviour)
- [How it stays fast](#how-it-stays-fast)

## Pack

```tsx
import type { ReactNode } from "react";
import { Pack } from "@asamgx/foilpack";

// Works with nothing: a plain foil pack you can tear.
export const plain = <Pack />;

export function Designed({ children }: { children: ReactNode }) {
  return (
    <Pack
      design={{
        title: "Unwrapped",
        logo: { path: "M50 6 5 75 50 94 95 75Z" },   // SVG path data in a 100 by 100 box
        kicker: "Series 01",
        edition: "2026",
        smallPrint: "12 stories inside",
        colors: ["var(--pack-a)", "var(--pack-b)", "var(--pack-c)", "var(--pack-d)"],
        ink: "#ece6d8",
        foil: "#e9c877",
        pattern: "plain",       // plain | band | split | stripe, or a function
        finish: "metal",        // metal | holo | gloss | satin | film, or { metal, holo, coat, rough }
      }}
      tearDirection="ltr"
      onTearStart={() => {}}
      onTear={(progress) => console.log(progress)}       // 0 to 1, each time it changes
      onTearEnd={(willOpen) => console.log(willOpen)}
      onOpen={() => {}}
    >
      {/* Rendered behind the pack front, in the pack's box. Real HTML. */}
      {children}
    </Pack>
  );
}
```

The default design is one flat ink colour, one piece of stamped metal (your mark, or the title if there is no mark), quiet type, and a printer's colour strip with a lot number. Everything in it can be changed: move or remove any piece with `layout`, hand it a picture with `art` and `artMask`, draw your own ground with `pattern`, or replace it all with `draw`. See [designing.md](designing.md).

- Size it with CSS. It fills its width and keeps a 4:5 box unless you set `aspect-ratio`.
- The module starts with `"use client"`, so it can be imported from a Next.js server component file. It renders plain markup on the server and starts WebGL after mount.
- `--pk-open` (0 to 1) is set on the element holding your children, and `data-pk-open` on the root once open, so cards can react in CSS without React state.
- `open={value}` sets the tear amount from outside. Feed `onTear` back into it if you keep it in state.
- A ref gives `open()`, `reset()`, `update(options)` and `webgl`.

Other options: `aspect`, `fit`, `seed`, `paused`, `interactive`, `openThreshold` (default 0.6), `reducedMotion`, `idle`, `hint`, `dropOnOpen`, `label`. Each is documented where it is declared, in `src/core/types.ts`, and shows in your editor.

### Without React

```ts
import { mountPack } from "@asamgx/foilpack/core";

const element = document.getElementById("pack")!;
const cardsElement = document.createElement("div");

const pack = mountPack(element, { design: { title: "Tonight" }, onOpen: () => {} });
pack.slot.append(cardsElement);   // goes behind the pack front
pack.destroy();
```

`@asamgx/foilpack/core` has no React in it.

## Stage: a pack and its cards in one canvas

A stage draws the pack and any number of cards in one canvas with one WebGL context. The card that rises out of the pack is the same object the visitor then holds.

```tsx
import { useRef } from "react";
import { Stage, StageCard, fan, flagship, rise, type CardContent, type StageHandle } from "@asamgx/foilpack";

type Story = { id: string; content: CardContent; art: string; href: string };

export function Stories({ cards }: { cards: Story[] }) {
  const stage = useRef<StageHandle>(null);
  return (
    <Stage
      ref={stage}
      theme={flagship}
      design={{ title: "Unwrapped" }}
      onTear={(progress) => console.log(progress)}
      onOpen={async () => {
        await rise(stage.current!.cards);
        await fan(stage.current!.cards);
      }}
      onContext={(ok) => console.log(ok)}          // false: WebGL missing or lost, show a plain version
    >
      {cards.map((c) => (
        <StageCard key={c.id} content={c.content} art={c.art} interactive>
          <a href={c.href}>Read the story</a>
        </StageCard>
      ))}
    </Stage>
  );
}
```

- Distances are in pack widths with the pack's middle at the origin: x right, y up, z towards the viewer. Angles in radians.
- A card has `pose` (`x, y, z, rotX, rotY, rotZ, scale, inPack, glow`) and `order`. Higher order is in front; below 0 is behind the pack's front. `inPack` is 1 while the card sits in the pack and moves with it.
- `glow` is a coloured light behind the card, 0 to 2, and moves on the spring like the rest. Its colour is the card's `glowColor`, else the theme's (`card.glowColor`, or by rarity), else one for the card's rarity. It is drawn on the page around the card and fades out before the edge of the stage.
- `card.set(pose, order?)` jumps. `card.to(pose, { stiffness, damping, delay, order })` moves on a spring from the current position and speed, and resolves `true` when it arrives or `false` if another `to` or `set` took over. With reduced motion it jumps and resolves `true`.
- Ready-made moves, all built on `to` and all optional: `stack`, `rise`, `fan`, `deal`, `pile`, `present`, `reveal`, `flip`. Read them in `src/core/stage.ts`; they are a few lines each.
- `revealAll(cards, options)` shows the cards one at a time, common ones quickly and rare ones slowly, then fans them. It resolves `true` at the end and `false` if another move took over one of the cards.
  - `byRarity`: per rarity, `hold` (milliseconds face down while the light grows), `stay` (milliseconds face up), `glow` (0 to 2) and `turns` (extra full turns). The usual values:

    | Rarity | `hold` | `stay` | `glow` | `turns` |
    |---|---|---|---|---|
    | common | 0 | 420 | 0 | 0 |
    | uncommon | 0 | 560 | 0.35 | 0 |
    | rare | 550 | 900 | 0.7 | 0 |
    | epic | 850 | 1200 | 1 | 0 |
    | legendary | 1300 | 1700 | 1.4 | 1 |

  - `onMoment({ type, card, index, rarity, level })` is called at `lift`, `hold`, `turn`, `show` and `land`. `hold` and `turn` come only for a card that waits.
  - `next(card, index)` returns a promise to wait for in place of `stay`. `end(cards)` replaces the fan. Aborting `signal` skips to the end.
- New cards start stacked inside the pack. `stage.open()` opens it without a drag.
- A `StageCard` takes the stage's `theme` unless it has its own. Changing the stage's `theme` or `design` repaints without a remount.
- `StageCard`'s ref is the card. Its children are real HTML over the card, turned with it, hidden while the card is in the pack, and they take pointer events in stacking order. `interactive` makes the card lean to the pointer over it.
- `card.toBlob({ width, tilt })` gives a PNG of a card's front on a clear background, `width` pixels wide (64 to 4096, default 1024). It is printed again at that width, so it is sharp whatever `cardResolution` is, and nothing on the stage moves. HTML on the card is not in it. Without WebGL it gives `null`.
- `onTap` makes the whole card a button that works on both sides, by tap, click, Enter or Space. It is given the card, so `onTap={flip}` turns it over. Links and buttons of yours on the card keep their own clicks. `label` is its name for screen readers; the default is the title in `content`.
- HTML on a card is cut away where another card lies over it: the stage sets `clip-path` on the card's overlay element, from the cards' positions. It costs nothing for a card with no HTML or with nothing over it. The card on top is marked `data-pk-top`, for HTML you want on that one only, for example `[data-pk-top] .label { opacity: 1 }`.
- Cards are painted ahead of time in quiet moments while the pack is sealed, one at a time with a pause between them, so opening it finds them ready. A card that is on screen goes first, and a face that arrives late fades in. Cards of one theme share one back. `lazy` holds a card's art until `card.load()`; until then it is drawn as a back. `card.unload()` gives the textures back.
- Memory, calculated: a loaded card front is about 5 MB of textures at the default 512 px (3.3 MB at 384 px, the default on small screens; set `cardResolution` to choose).
- Without React: `mountStage(host, options)` then `stage.addCard(options)`, from `@asamgx/foilpack/core`.

## Card

```tsx
import { Card, type CardFace } from "@asamgx/foilpack";

export function Loose({ front, back }: { front: CardFace; back: CardFace }) {
  return (
    <Card
      front={front}                       // { color, mask }
      back={back}
      finish="holo"                       // metal | holo | gloss | satin, or { metal, holo, coat, rough } from 0 to 1
      holoPattern="ice"                   // ice | lines | dots | plain
      texture="linen"                     // none | linen | brushed | etched
      textureDepth={0.6}                  // how deep it is pressed in, 0 to 3
      edge="#e9c877"
      flipped={false}
      onTilt={(x, y) => console.log(x, y)}   // each from -1 to 1
    >
      <a href="/story">Read the story</a>  {/* real HTML, turns with the card */}
    </Card>
  );
}
```

- Each layer is an image, a canvas, an `ImageBitmap`, SVG markup, a URL, or `(ctx, info) => void`. The two layers of a face are independent, so a photo for `color` with SVG markup for `mask` works.
- Mask colors, on black: red is bare mirror metal, green is holo, blue is raised. Mix them (magenta is raised metal). Under red, the color layer sets the metal's tint.
- The card uses the same lighting code as the pack (`src/core/glsl.ts`), so they match.
- `--pk-tilt-x` and `--pk-tilt-y` are set on the children's wrapper.
- A ref gives `flip()`, `update(options)` and `toBlob({ tilt, width })`, which returns a PNG of the art at a fixed angle. HTML children are not in the image.
- Without React: `mountCard(element, options)` from `@asamgx/foilpack/core`.
- A standalone `Card` has its own WebGL context, and browsers allow only about 16. For more than a few cards, use the stage.

## Themes

A theme is one plain object that gives a pack and its cards a matching style. Ten ship today:

- `flagship`: one ink colour, the picture, quiet type and a single piece of stamped metal. The default look.
- `classic`: the feel of classic collectible cards: bright border, framed picture, name bar, facts, rarity marks. Its own layout, not any existing game's.
- `chrome`: sports chrome. Brushed metal, cut corners, a slanted name plate, refractor lines on rare cards.
- `arcade`: square pixels everywhere. The picture is turned into pixel art and facts become meters.
- `paper`: matte stock, a serif, wide margins and one small foil stamp.
- `playful`: bright colours, round shapes, thick outlines.
- `halftone`: pictures that break up into printed dots, four bright inks, heavy fixed-width lettering. It uses the Martian Mono font if your page loads it. Black on a dark page, white on a light one.
- `ticket` (also `ticketLime`, `ticketViolet`): printed film like a cinema ticket. Poster lettering as big as the pack allows, a torn-off stub, print that keeps its colour. Uses the film finish.

```tsx
import { Card, Pack, defineTheme, flagship } from "@asamgx/foilpack";

const logo = { path: "M50 6 5 75 50 94 95 75Z" };

export const pack = <Pack theme={flagship} design={{ title: "Unwrapped", logo }} />;

export function NightShift({ picture, pictureMask }: { picture: string; pictureMask?: string }) {
  return (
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
  );
}

export const royal = defineTheme(flagship, { name: "royal", colors: ["#071447", "#1c46c9", "#7dd3fc", "#e0f2fe"], foil: "#e6ebf5" });
```

- The prop is `theme`, not `style`, because in React `style` is CSS.
- The theme draws the card front from `content` and `art` into the color and mask layers, so the frame, title and border are stamped and embossed like the pack. It draws the back too.
- Rarity changes the card: rare and above get holo over the picture when no `artMask` is given, and each theme sets its own holo pattern and finish per rarity.
- Any prop still wins over the theme: `finish`, `holoPattern`, `texture`, `textureDepth`, `edge`, `corner`, `back`. `frame={false}` or a `front` skips the theme's frame so you draw the whole face.
- Import only the themes you use; the rest are left out of your bundle.
- A theme is `{ name, colors, ink, foil, fontFamily, pack, card, frame, back }`. `frame` and `back` are functions `(ctx, info) => void`; see `src/core/theme.ts` to write your own.
- Colors may be CSS variables.

## Light and dark pages

The look follows the page. On a dark page you get dark foil; on a light page the default pack is pearl with dark ink, and the Flagship theme's cards are light too. The page is read from the background behind the pack and read again when your site switches theme.

```tsx
<Pack />                    // follows the page
<Pack scheme="dark" />      // always the dark look
<Stage scheme="light" theme={flagship} />
```

Colours you set yourself are never swapped. A theme says what changes on a light page in its `light` part; a theme without one looks the same everywhere.

## Fine control

Every physical property has a setting: crease depth and size, pleats, ribs, where the tear runs and how ragged it is, the curl of the strip, timings, springs, tilt, sway, the direction and exposure of the light, the finish as four numbers, and for cards thickness, bend, shadow and tilt range.

```tsx
<Pack creases={{ amount: 0.4, size: 1.6 }} tear={{ at: 0.2, ragged: 0 }} motion={{ sway: 0.5 }} light={{ angle: -60 }} design={{ finish: { metal: 0.6, holo: 0.2, coat: 0.4, rough: 0.5 } }} />
<Card thickness={2} bend={0} shadow={0.8} tiltRange={1.5} />
```

Every number has a safe range. A value outside it is pulled back in and reported once, so no setting can stop the pack being readable, tearable, accessible or fast. The full table is in [designing.md](designing.md). The playground (`npm run playground`) has a control for each.

## Turning the model, and its shape

```tsx
<Pack control="orbit" />   // drag turns the pack right round, back included; click or Enter opens it
<Card control="orbit" />   // drag turns the card; let go and it settles on the nearer face
<Pack shape={{ puff: 0.2, waist: 0.1, teeth: 12 }} />
```

- Both are optional. The defaults are unchanged: dragging tears the pack, and a card tilts with the pointer.
- In orbit mode the pack keeps spinning after a throw and slows down. Opening from any angle swings it to the front first, then tears. Arrow keys turn it.
- The pack's back has its own artwork (seam, small print, bars) and its own creases. It is only drawn and only uses memory in orbit mode.
- `shape`: `puff` is how far the middle bulges (default 0.095), `waist` how much the sides draw in (default 0.045), `teeth` the count along each sealed end (default 26; fewer are cut deeper), `teethDepth` how deep they cut as a multiple of the usual (default 1, 0 for a straight edge).

## The film finish

`finish: "film"` is thin plastic film instead of stiff foil: the print keeps its colour everywhere, creases only darken it, and a soft sheen with a tight glint along the creases is added on top. Flat sachet shape with straight sides.

```ts
import { mountPack } from "@asamgx/foilpack/core";

mountPack(document.getElementById("pack")!, {
  seed: 3,
  design: {
    finish: "film",
    glow: "#dffb08",                       // the soft light behind the pack, in this colour
    calm: [[0.14, 0.2], [0.67, 0.8, 0.6]],  // fewer creases here, measured from the top; third number is how much
    textLayer: true,                        // ask draw for a third layer, "text"
    draw(ctx, info) {
      // info.layer is "color", "mask" or "text". The text layer starts clear: draw only words on it.
      if (info.layer === "text") return;
      ctx.fillStyle = info.layer === "color" ? info.colors[0] : "#000";
      ctx.fillRect(0, 0, info.width, info.height);
    },
  },
});
```

- The "text" layer is drawn on a clear canvas and laid over the light at the end, so small words stay readable.
- `glow` works with any finish; `glow: false` turns the light off.
- The mask layer is not used by film; there is no mirror metal, holo or embossing in this finish.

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
