# Recipes

Short answers to common needs. Every block that starts with an `import` is type-checked by the test suite.

- [Lay the cards out as a grid](#lay-the-cards-out-as-a-grid)
- [Bring a card forward, then turn it over](#bring-a-card-forward-then-turn-it-over)
- [Put HTML on a card](#put-html-on-a-card)
- [Open the pack from your own button, and seal it again](#open-the-pack-from-your-own-button-and-seal-it-again)
- [Follow the tear in your own page](#follow-the-tear-in-your-own-page)
- [A long deck on a phone](#a-long-deck-on-a-phone)
- [When there is no WebGL](#when-there-is-no-webgl)
- [Next.js](#nextjs)
- [A picture on the pack](#a-picture-on-the-pack)
- [Different colours on a light page](#different-colours-on-a-light-page)

## Lay the cards out as a grid

Every card knows how much the stage shows, in the same units its position uses (the pack is 1 wide). Use that to size a grid that fits any screen.

```ts
import { deal, type CardPose, type StageCardHandle } from "@asamgx/foilpack/core";

export function grid(cards: readonly StageCardHandle[], columns: number) {
  const { width, height, card, tall } = cards[0].room;
  const rows = Math.ceil(cards.length / columns);
  const scale = Math.min((width * 0.94) / (columns * card * 1.06), (height * 0.9) / (rows * tall * 1.06));
  const places: Partial<CardPose>[] = cards.map((_, i) => ({
    x: ((i % columns) - (columns - 1) / 2) * card * scale * 1.06,
    y: ((rows - 1) / 2 - Math.floor(i / columns)) * tall * scale * 1.06,
    scale,
  }));
  return deal(cards, places);
}
```

`deal` moves each card to its place, one after another, and takes it out of the pack.

## Bring a card forward, then turn it over

Anything inside a `StageCard` is real HTML laid over the card. A button that covers the card makes the whole card tappable and reachable by keyboard.

```tsx
import { useRef, useState } from "react";
import { Stage, StageCard, fan, flagship, flip, present, rise, type StageHandle } from "@asamgx/foilpack";

export function Hand({ titles }: { titles: string[] }) {
  const stage = useRef<StageHandle>(null);
  const [shown, setShown] = useState(-1);
  return (
    <Stage
      ref={stage}
      theme={flagship}
      style={{ width: "100%", height: 520 }}
      onOpen={async () => {
        await rise(stage.current!.cards);
        await fan(stage.current!.cards);
      }}
    >
      {titles.map((title, i) => (
        <StageCard key={title} content={{ title }}>
          <button
            type="button"
            aria-label={title}
            style={{ position: "absolute", inset: 0, background: "none", border: 0 }}
            onClick={() => {
              const card = stage.current!.cards[i];
              if (shown === i) return void flip(card);
              setShown(i);
              card.overlay.style.backfaceVisibility = "visible";
              void present(card);
            }}
          />
        </StageCard>
      ))}
    </Stage>
  );
}
```

`present` brings a card to the middle, in front of the rest. `flip` turns it over. The browser hides a card's HTML while its back is showing, so that words do not appear mirrored, and hidden HTML takes no taps. The `backfaceVisibility` line keeps the button there, so a second tap turns the card back. Use it only when the HTML on the card is invisible, as this button is. Both return a promise that resolves when the card arrives.

## Put HTML on a card

HTML on a card turns with the card and is hidden while the card is in the pack. Where another card lies over it, the HTML is cut away to match, so it does not show through. The cut follows the cards with a short lag while they fly, and its edge is straight where a card's corner is round. The stage does this by setting `clip-path` on the element that holds your HTML, so put a clip of your own on something inside it. The card on top is marked `data-pk-top`, if you want HTML only there.

```tsx
import { Stage, StageCard, flagship } from "@asamgx/foilpack";

export function WithLinks({ stories }: { stories: { title: string; href: string }[] }) {
  return (
    <Stage theme={flagship} style={{ width: "100%", height: 520 }}>
      <style>{`.story-link { opacity: 0; transition: opacity 0.2s; } [data-pk-top] .story-link { opacity: 1; }`}</style>
      {stories.map((s) => (
        <StageCard key={s.href} content={{ title: s.title }}>
          <a className="story-link" href={s.href} style={{ position: "absolute", left: "8%", bottom: "6%" }}>
            Read the story
          </a>
        </StageCard>
      ))}
    </Stage>
  );
}
```

## Open the pack from your own button, and seal it again

The handle from a ref, or from `mountStage`, has `open()` and `reset()`. After a reset, `stack` puts the cards back inside.

```tsx
import { useRef } from "react";
import { Stage, StageCard, fan, flagship, rise, stack, type StageHandle } from "@asamgx/foilpack";

export function Replayable() {
  const stage = useRef<StageHandle>(null);
  return (
    <>
      <Stage
        ref={stage}
        theme={flagship}
        style={{ width: "100%", height: 480 }}
        onOpen={async () => {
          await rise(stage.current!.cards);
          await fan(stage.current!.cards);
        }}
      >
        <StageCard content={{ title: "One" }} />
        <StageCard content={{ title: "Two" }} />
      </Stage>
      <button type="button" onClick={() => stage.current?.open()}>Open</button>
      <button
        type="button"
        onClick={() => {
          stage.current?.reset();
          stack(stage.current!.cards);
        }}
      >
        Again
      </button>
    </>
  );
}
```

To stop people tearing it themselves, set `interactive={false}`. `open()` still works.

## Follow the tear in your own page

`onTear` is called with the tear amount, from 0 to 1, each time it changes. It is not called when the pack is first shown.

```ts
import { mountPack } from "@asamgx/foilpack/core";

const bar = document.querySelector<HTMLElement>("#progress")!;

mountPack(document.getElementById("pack")!, {
  onTear: (amount) => {
    bar.style.width = `${amount * 100}%`;
  },
  onTearEnd: (willOpen) => {
    bar.dataset.state = willOpen ? "opening" : "closing";
  },
});
```

In React, a `Pack` also sets the CSS variable `--pk-open` on the element that holds its children, so they can follow the tear with no JavaScript.

## A long deck on a phone

Each painted card holds a few megabytes of pictures on the graphics card. For a long deck, mark cards `lazy` and keep only the ones near the current card painted. A card that is not painted is drawn as a card back.

```ts
import type { StageCardHandle } from "@asamgx/foilpack/core";

export function keepNear(cards: readonly StageCardHandle[], current: number, reach = 2) {
  cards.forEach((card, i) => {
    if (Math.abs(i - current) <= reach) void card.load();
    else card.unload();
  });
}
```

Call it whenever the current card changes, and wait for `card.load()` before turning a card face up if you never want its back to show.

## When there is no WebGL

Without WebGL 2 the pack shows its flat artwork and still opens, but cards are not drawn. `onContext(false)` tells you; `onContext(true)` tells you if it comes back, which happens when a phone returns a tab from the background.

```tsx
import { useState } from "react";
import { Stage, StageCard, flagship } from "@asamgx/foilpack";

export function Safe({ titles }: { titles: string[] }) {
  const [drawn, setDrawn] = useState(true);
  return (
    <>
      <Stage theme={flagship} style={{ width: "100%", height: 480 }} onContext={setDrawn}>
        {titles.map((title) => (
          <StageCard key={title} content={{ title }} />
        ))}
      </Stage>
      {drawn ? null : (
        <ul>
          {titles.map((title) => (
            <li key={title}>{title}</li>
          ))}
        </ul>
      )}
    </>
  );
}
```

## Next.js

The React entry is a client module. A component that passes functions to `Pack` or `Stage`, such as `onOpen`, must be a client component too.

```tsx
"use client";

import { Pack } from "@asamgx/foilpack";

export default function OpenMe() {
  return <Pack design={{ title: "Hello" }} onOpen={() => console.log("opened")} />;
}
```

On the server it renders plain markup, and WebGL starts after the page loads. If you keep a page mounted while it is hidden, the pack comes back as it was left.

## A picture on the pack

`art` lays a picture over the whole front. `artMask` is a second picture that says what the first is made of: on black, red is bare metal, green is rainbow foil and blue is raised.

```ts
import { mountPack } from "@asamgx/foilpack/core";

mountPack(document.getElementById("pack")!, {
  design: {
    art: "/pack/front.jpg",
    artMask: "/pack/front-foil.png",
    title: "Tonight",
    layout: { mark: false, strip: false },
  },
});
```

The built-in words are printed over the picture. `layout: false` removes all of them.

## Different colours on a light page

By default a pack follows the page: the built-in look is dark foil on a dark page and a light pack on a light one. A theme of your own looks the same everywhere unless you give it a `light` part.

```ts
import { defineTheme, flagship, mountPack } from "@asamgx/foilpack/core";

const mine = defineTheme(flagship, {
  name: "mine",
  colors: ["#101a3a", "#1c2b5e", "#ffc936", "#ffffff"],
  light: { colors: ["#fff8e6", "#ffe9b0", "#101a3a", "#101a3a"], ink: "#101a3a" },
});

mountPack(document.getElementById("pack")!, { theme: mine });
mountPack(document.getElementById("always-dark")!, { theme: mine, scheme: "dark" });
```
