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

`onTap` makes the whole card a button: it takes taps, clicks, Enter and Space, whichever side is showing.

```tsx
import { useRef } from "react";
import { Stage, StageCard, fan, flagship, flip, present, rise, type StageHandle } from "@asamgx/foilpack";

export function Hand({ titles }: { titles: string[] }) {
  const stage = useRef<StageHandle>(null);
  const shown = useRef("");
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
      {titles.map((title) => (
        <StageCard
          key={title}
          content={{ title }}
          onTap={(card) => {
            void (shown.current === title ? flip(card) : present(card));
            shown.current = title;
          }}
        />
      ))}
    </Stage>
  );
}
```

`present` brings a card to the middle, in front of the rest. `flip` turns it over. Both return a promise that resolves when the card arrives. A screen reader calls the card by the title in its `content`; give `label` to use other words.

## Make the rare cards an event

`revealAll` shows the cards one at a time. Common cards come quickly. A rare one waits face down while light grows behind it, then turns over. It goes by the `rarity` in each card's `content`, and shows the cards in the order given, so put the best one last.

```tsx
import { useRef } from "react";
import { Stage, StageCard, flagship, revealAll, type StageHandle } from "@asamgx/foilpack";

type Pull = { title: string; rarity: "common" | "uncommon" | "rare" | "epic" | "legendary" };

export function Drop({ pulls }: { pulls: Pull[] }) {
  const stage = useRef<StageHandle>(null);
  return (
    <Stage ref={stage} theme={flagship} style={{ width: "100%", height: 640 }} onOpen={() => void revealAll(stage.current!.cards)}>
      {pulls.map((content) => (
        <StageCard key={content.title} content={content} />
      ))}
    </Stage>
  );
}
```

Everything in it can be changed: how long each rarity waits and stays, how strong its light is, and what happens at the end. The [reference](reference.md) lists the usual values. Let people skip it: abort the `signal` you pass, and the cards go straight to the end.

## Add sound and vibration

foilpack plays no sound. It tells you when things happen: `onTearStart`, `onTear`, `onTearEnd` and `onOpen` on the pack, and `onMoment` in `revealAll`.

```ts
import { mountStage, revealAll, stack } from "@asamgx/foilpack/core";

const sounds = { tear: new Audio("/tear.mp3"), card: new Audio("/card.mp3"), rare: new Audio("/rare.mp3") };
const play = (sound: HTMLAudioElement) => {
  sound.currentTime = 0;
  void sound.play().catch(() => {});
};

const stage = mountStage(document.getElementById("stage")!, {
  onTearStart: () => play(sounds.tear),
  onOpen: () =>
    void revealAll(stage.cards, {
      onMoment: ({ type, level }) => {
        if (type === "lift") play(sounds.card);
        if (type === "turn") play(sounds.rare);
        if (type === "land") navigator.vibrate?.(level >= 2 ? [30, 40, 60] : 10);
      },
    }),
});
stack([stage.addCard({ content: { title: "Low Tide" } }), stage.addCard({ content: { title: "Encore", rarity: "legendary" } })]);
```

Browsers allow sound only after the visitor has touched or clicked the page, which tearing the pack does. Safari on the iPhone has no `navigator.vibrate`, so nothing happens there. Give people a way to turn the sound off.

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

## Save or share a card as a picture

`toBlob` on a card of the stage gives a PNG of its front, with its foil and light, on a clear background. A little `tilt` lets metal and holo catch the light. On a phone this opens the share sheet where the browser can share files, and elsewhere it downloads the picture.

```ts
import type { StageCardHandle } from "@asamgx/foilpack/core";

export async function saveCard(card: StageCardHandle, name = "card") {
  const blob = await card.toBlob({ width: 1080, tilt: { x: 0.4, y: 0.3 } });
  if (!blob) return;
  const file = new File([blob], `${name}.png`, { type: "image/png" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {});
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
```

Call it from a button of your own, because browsers only share after a tap. Pictures from another site must allow it with CORS headers, as they must to be drawn on a card at all. HTML you put on the card is not in the picture.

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
