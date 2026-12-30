---
aside: false
---

# Built-in styles

A style, called a theme in the code, gives a pack and its cards one matching look. Pick one and pass it as `theme`. Press a card to turn it over.

<Styles />

`ticket` also comes as `ticketLime` and `ticketViolet`. To change the colours of a style, or to write your own, see [Writing a theme](/guide/themes).

## In your own colours

These five packs are one design. Only the ground and the ink change.

<div class="shelf">
  <img src="/brand/pack-violet.webp" alt="The pack in violet" width="420" height="681">
  <img src="/brand/pack-azure.webp" alt="The pack in azure" width="420" height="681">
  <img src="/brand/pack-green.webp" alt="The pack in green" width="420" height="681">
  <img src="/brand/pack-amber.webp" alt="The pack in amber" width="420" height="681">
  <img src="/brand/pack-rose.webp" alt="The pack in rose" width="420" height="681">
</div>

```ts
import { mountPack } from "@asamgx/foilpack/core";

const host = document.getElementById("pack")!;
const logo = { path: "M20 6H80V28L20 64ZM80 42V94H20V78Z", mode: "fill" as const }; // your logo, as SVG path data

mountPack(host, {
  design: {
    title: "Spring set",
    logo,
    stamp: "none",
    finish: "gloss",
    colors: ["#5b2be0"],
    ink: "#fff",
    layout: { title: { size: 0.11 }, rule: false, strip: false, lot: false },
  },
});
```

Which fields each style prints is listed under [Troubleshooting](/guide/troubleshooting#which-style-prints-what).
