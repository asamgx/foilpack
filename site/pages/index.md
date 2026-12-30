---
layout: page
sidebar: false
title: foilpack
titleTemplate: A foil card pack for the web
description: A foil card pack people tear open by hand, and the cards that come out of it. For React or plain JavaScript, with no 3D engine and no dependencies.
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
