---
layout: page
sidebar: false
title: foilpack
titleTemplate: Foil card packs for the web
description: Foil card packs for the web that rip open like the real thing. Gum not included. For React or plain JavaScript.
head:
  - [link, { rel: preload, as: image, href: /cards/eye.webp, type: image/webp }]
  - [link, { rel: preload, as: image, href: /cards/eye-foil.webp, type: image/webp }]
---

<Front>

```ts
import { mountStage, flagship, rise, fan } from "@asamgx/foilpack/core";

const stage = mountStage(document.getElementById("pack"), {
  theme: flagship,
  design: { title: "Unwrapped" },
  onOpen: async () => {
    await rise(stage.cards);
    await fan(stage.cards);
  },
});

stage.addCard({ content: { title: "First light" }, art: "/first-light.jpg" });
stage.addCard({ content: { title: "Night shift" }, art: "/night-shift.jpg" });
```

</Front>
