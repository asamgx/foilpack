# Frameworks

foilpack is written in plain TypeScript. React has its own components. Everything else uses `mountStage`, `mountPack` or `mountCard` on an element you own.

| You use | Import from | What you call |
|---|---|---|
| React, Next.js | `@asamgx/foilpack` | `<Stage>`, `<StageCard>`, `<Pack>`, `<Card>` |
| Svelte, Vue, plain JavaScript | `@asamgx/foilpack/core` | `mountStage`, `mountPack`, `mountCard` |

Three rules hold everywhere outside React:

1. Mount in the browser, after the element exists. There is nothing to run on a server.
2. Give the element a size in CSS. With only a width, it keeps a shape of 4 to 5.
3. Call `destroy()` when the element goes away. It gives the graphics memory back.

## React

```tsx
import { useRef } from "react";
import { Stage, StageCard, fan, flagship, rise, type StageHandle } from "@asamgx/foilpack";

export function Reveal() {
  const stage = useRef<StageHandle>(null);
  return (
    <Stage
      ref={stage}
      theme={flagship}
      style={{ width: "100%", height: 480 }}
      onOpen={async () => {
        await rise(stage.current!.cards);
        await fan(stage.current!.cards);
      }}
    >
      <StageCard content={{ title: "First light" }} />
      <StageCard content={{ title: "Night shift" }} />
    </Stage>
  );
}
```

React 18 and later. Changing a prop changes the pack in place; nothing is mounted again.

## Next.js

The React entry is marked `"use client"`. A component that passes functions, such as `onOpen`, must be a client component as well. See [the recipe](recipes.md#nextjs).

## Svelte

Svelte 5, with the stage made in `onMount`:

```svelte
<script lang="ts">
  import { onMount } from "svelte";
  import { fan, flagship, mountStage, rise } from "@asamgx/foilpack/core";

  let { titles }: { titles: string[] } = $props();
  let element: HTMLDivElement;

  onMount(() => {
    const stage = mountStage(element, {
      theme: flagship,
      design: { title: "Unwrapped" },
      onOpen: async () => {
        await rise(stage.cards);
        await fan(stage.cards);
      },
    });
    for (const title of titles) stage.addCard({ content: { title } });
    return () => stage.destroy();
  });
</script>

<div bind:this={element} style="height: 480px"></div>
```

`onMount` does not run on the server, so this works in SvelteKit as it is.

## Vue

Vue 3, with the stage made in `onMounted`:

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { fan, flagship, mountStage, rise, type StageHandle } from "@asamgx/foilpack/core";

const props = defineProps<{ titles: string[] }>();
const element = ref<HTMLElement>();
let stage: StageHandle | undefined;

onMounted(() => {
  const made = mountStage(element.value!, {
    theme: flagship,
    design: { title: "Unwrapped" },
    onOpen: async () => {
      await rise(made.cards);
      await fan(made.cards);
    },
  });
  for (const title of props.titles) made.addCard({ content: { title } });
  stage = made;
});
onBeforeUnmount(() => stage?.destroy());
</script>

<template>
  <div ref="element" style="height: 480px"></div>
</template>
```

`onMounted` does not run on the server, so this works in Nuxt as it is. Keep the stage in a plain variable, not in a `ref`: Vue would wrap it in a proxy for no gain.

## Plain JavaScript

With a bundler:

```ts
import { fan, flagship, mountStage, rise } from "@asamgx/foilpack/core";

const stage = mountStage(document.getElementById("pack")!, {
  theme: flagship,
  design: { title: "Unwrapped" },
  onOpen: async () => {
    await rise(stage.cards);
    await fan(stage.cards);
  },
});
stage.addCard({ content: { title: "First light" } });
```

The package holds ES modules only. There is no file yet for a plain `<script>` tag without a bundler; it is on the [roadmap](../ROADMAP.md).
