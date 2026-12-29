# Getting started

Ten minutes from nothing to a pack that opens and hands over its cards.

## Install

```sh
npm install @asamgx/foilpack
```

It has no dependencies. React is only needed if you use the components.

## 1. A pack

The pack fills the width of its element and keeps a 4:5 box unless you size it yourself.

```tsx
import { Pack } from "@asamgx/foilpack";

export function Gift() {
  return (
    <div style={{ width: 320 }}>
      <Pack design={{ title: "For you" }} onOpen={() => console.log("opened")} />
    </div>
  );
}
```

People open it by dragging across the top, by clicking, or with Enter or Space. `onOpen` is called once, when it is fully open.

## 2. A pack with cards

A `Stage` draws the pack and its cards in one canvas. Cards start stacked inside the pack. When it opens, move them where you want them: `rise` lifts them out, `fan` lays them out as a hand.

```tsx
import { useRef } from "react";
import { Stage, StageCard, fan, flagship, rise, type StageHandle } from "@asamgx/foilpack";

const CARDS = [
  { id: "a", title: "First light", picture: "/cards/first-light.jpg" },
  { id: "b", title: "Night shift", picture: "/cards/night-shift.jpg" },
  { id: "c", title: "Summit", picture: "/cards/summit.jpg" },
];

export function Unwrapped() {
  const stage = useRef<StageHandle>(null);
  return (
    <Stage
      ref={stage}
      theme={flagship}
      design={{ title: "Unwrapped", smallPrint: "3 cards inside" }}
      style={{ width: "100%", height: 480 }}
      onOpen={async () => {
        await rise(stage.current!.cards);
        await fan(stage.current!.cards);
      }}
    >
      {CARDS.map((c) => (
        <StageCard key={c.id} content={{ title: c.title }} art={c.picture} />
      ))}
    </Stage>
  );
}
```

A card needs a theme to lay out its words and picture. Here every card takes the stage's theme, `flagship`.

## 3. The same without React

`@asamgx/foilpack/core` has no React in it. Use it from Svelte, Vue or a plain page.

```ts
import { fan, flagship, mountStage, rise } from "@asamgx/foilpack/core";

const element = document.getElementById("pack")!;
const pictures = ["/cards/first-light.jpg", "/cards/night-shift.jpg", "/cards/summit.jpg"];

const stage = mountStage(element, {
  theme: flagship,
  design: { title: "Unwrapped" },
  onOpen: async () => {
    await rise(stage.cards);
    await fan(stage.cards);
  },
});
pictures.forEach((art, i) => stage.addCard({ content: { title: `Card ${i + 1}` }, art }));
```

Give the element a size in CSS first. Call `stage.destroy()` when you remove it.

## 4. Make it yours

Start with words and colours. A theme made with `defineTheme` keeps everything from the theme it starts from except what you change.

```tsx
import { Stage, StageCard, defineTheme, flagship } from "@asamgx/foilpack";

const royal = defineTheme(flagship, {
  name: "royal",
  colors: ["#071447", "#1c46c9", "#7dd3fc", "#e0f2fe"],
  ink: "#eaf2ff",
  foil: "#e6ebf5",
});

export function RoyalPack() {
  return (
    <Stage theme={royal} design={{ title: "Royal", kicker: "Series 02", edition: "2026" }} style={{ width: "100%", height: 480 }}>
      <StageCard content={{ title: "The crown", rarity: "legendary" }} />
    </Stage>
  );
}
```

From here:

- [Designing a pack](designing.md) goes from these few values to your own artwork and your own card frames.
- The playground has a control for every setting and writes your choices out as code: clone the repository and run `npm run playground`.
- [Recipes](recipes.md) has short answers to common needs.
- [Writing a theme](themes.md) is for when the cards should look like yours too.
- [Reference](reference.md) lists everything.

## Before you ship

These work without any code from you. Try each once on your own page:

- **Keyboard:** Tab to the pack, press Enter.
- **Reduced motion:** switch it on in your system settings. The pack is still and fades open.
- **No WebGL 2:** the flat artwork is shown and still opens. Cards are not drawn, so give people another way to see them: see [the recipe](recipes.md#when-there-is-no-webgl).
- **A real phone.** The automated tests cover browser engines, not devices.
