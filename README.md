# foilpack

![Two foil packs, Relics and Machines, ripped open with cards coming out](https://raw.githubusercontent.com/asamgx/foilpack/main/.github/readme.jpg)

These two are [Relics](https://foilpack.andrewsam.xyz/playground/#look=Relics) and [Machines](https://foilpack.andrewsam.xyz/playground/#look=Machines). Open one and press "Get the code" to take it home.

Foil card packs for the web that rip open like the real thing. Gum not included. On npm as `@asamgx/foilpack`. WebGL 2 with no 3D engine and no dependencies. It comes as React components and as plain JavaScript.

The API can still change before 1.0. The documentation is at [foilpack.andrewsam.xyz](https://foilpack.andrewsam.xyz).

## Install

```sh
npm install @asamgx/foilpack
```

## Use it

A pack that opens, and five cards that rise out of it and fan into a hand:

```tsx
import { useRef } from "react";
import { Stage, StageCard, flagship, rise, fan, type StageHandle } from "@asamgx/foilpack";

export function Unwrapped({ cards }: { cards: { id: string; title: string; picture: string }[] }) {
  const stage = useRef<StageHandle>(null);
  return (
    <Stage
      ref={stage}
      theme={flagship}
      design={{ title: "Unwrapped" }}
      style={{ width: "100%", height: 480 }}
      onOpen={async () => {
        await rise(stage.current!.cards);
        await fan(stage.current!.cards);
      }}
    >
      {cards.map((c) => (
        <StageCard key={c.id} content={{ title: c.title }} art={c.picture} />
      ))}
    </Stage>
  );
}
```

The same without React, for Svelte, Vue or a plain page:

```ts
import { mountStage, flagship, rise, fan } from "@asamgx/foilpack/core";

const element = document.getElementById("pack")!;
const cards = [{ title: "First light", picture: "/cards/first-light.jpg" }];

const stage = mountStage(element, {
  theme: flagship,
  design: { title: "Unwrapped" },
  onOpen: async () => {
    await rise(stage.cards);
    await fan(stage.cards);
  },
});
for (const c of cards) stage.addCard({ content: { title: c.title }, art: c.picture });
```

Only a pack: `<Pack onOpen={...} />` or `mountPack(element, options)`. Only a card: `<Card />` or `mountCard(element, options)`.

## What it does

- People tear the pack by dragging across it. Letting go early springs it shut; a click, Enter or Space opens it too.
- The pack and any number of cards share one canvas. Cards move on springs, and you can put real HTML on each card.
- Ten themes, or your own: colours, words, a picture, each piece of the layout, the finish, the creases, the tear, the light, and the cards' thickness and bend. Every number has a safe range, so no setting can break it.
- It follows the page: dark foil on a dark page, a light pack on a light one.
- With reduced motion it is a still pack that fades open. Without WebGL 2 it shows the flat artwork and still opens.
- It rebuilds itself if the browser takes the graphics context away, as phones do to background tabs.

## Try every setting

```sh
npx @asamgx/foilpack-playground
```

This opens the playground in your browser. It has a control for every setting, shows the frame rate, and writes your settings out as code to copy. A setting the chosen style does not use is greyed out, with the reason. The page address holds the design, so a copied link opens it again.

The playground is a package of its own, so the library stays small and nothing is added to your project. The command serves files to your own computer only. `--port` picks the port and `--no-open` leaves the browser alone.

## Size and speed

Minified and gzipped: about 18 kB for a page that uses only the pack, 11 kB for only a card, 45 kB for everything through the React entry. A size test keeps these from growing unnoticed.

Measured in Chromium on one Apple-silicon Mac with the processor slowed four times: a pack with five cards starts in about 45 ms and uses about 0.6 ms of the main thread per frame while opening. The same pack built with three.js, with no tear, is 194 KB and starts in about 117 ms. Graphics-card time is not measured, and phones have not been measured yet. [More](docs/performance.md).

## Where it has been tested

The automated tests run in Chromium on every push. The same tests in WebKit, Safari's engine, at desktop and phone sizes, run on a Mac before each release, and weekly on GitHub when it has a Mac free. By hand it has been tried on one Android phone in Chrome. A real iPhone and desktop Safari have not been tried yet.

## Documentation

- [Getting started](docs/getting-started.md): from nothing to a pack that hands over its cards.
- [Frameworks](docs/frameworks.md): React, Next.js, Svelte, Vue and plain JavaScript.
- [Recipes](docs/recipes.md): short answers to common needs.
- [Designing a pack](docs/designing.md): from the defaults to your own artwork.
- [Writing a theme](docs/themes.md): a matching look for a pack and its cards.
- [Performance](docs/performance.md): what it costs, what you control, how to measure.
- [Troubleshooting](docs/troubleshooting.md): what goes wrong most often, and why.
- [Reference](docs/reference.md): every component, option and behaviour.
- For language models: [llms.txt](https://foilpack.andrewsam.xyz/llms.txt) lists every guide and the source of every ready-made design as plain Markdown.
- [Roadmap](ROADMAP.md), [changelog](CHANGELOG.md), [contributing](CONTRIBUTING.md).

## Licence

MIT.
