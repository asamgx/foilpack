# Performance

What foilpack costs, what you control, and how to measure it on your own page.

## What it costs

Measured on one Apple-silicon Mac in Chromium, from production builds, with the processor slowed four times. Each figure is the middle of three runs.

**Download, minified and gzipped**

| What your page imports | Size |
|---|---|
| Only a pack | 17 kB |
| Only a card | 11 kB |
| A pack, cards, one theme and the moves | 29 kB |
| Everything, through the React entry | 41 kB |

There are no dependencies. A test fails if a pack-only or card-only page starts to carry the rest.

**Running**

| | Pack | Pack and five cards |
|---|---|---|
| Start-up, from script start to first frame | 37 ms | 45 ms |
| Main thread while idle | 8 ms each second | 17 ms each second |
| Main thread while opening | 0.3 ms a frame | 0.6 ms a frame |
| JavaScript memory | 2 MB | 2 MB |

For comparison, the same idle pack built with three.js and a physically based material, with no tear, is 194 kB, starts in 117 ms and uses 25 ms of the main thread each second while idle. That baseline is in `demo/bench/three.ts`.

**These figures move with what else the machine is doing.** A second run later the same day, on a busier machine, gave about double for the idle rows. Compare two builds only when they are measured back to back.

**Not measured:** time spent on the graphics card, which is where most of the drawing happens, and anything on a phone. One Android phone has been tried by eye. Treat the figures as a guide to the main-thread cost, not as a promise for your device.

**Graphics memory, calculated:** a painted card front holds about 5 MB of textures at 512 pixels wide, and about 3.3 MB at 384, which is the default on small screens. Cards of one theme share one back.

## What the library does about it

- Creases, ribs, embossing and the tear line are worked out once into a texture. A frame reads textures; it does not compute them.
- The curl of the torn strip is done on the graphics card. Each frame the page sends about a dozen numbers and two draw calls for the pack.
- Nothing is drawn when the picture would be the same, and when nothing is moving it stops asking the browser for frames at all. While only the idle float is moving, it draws about 30 frames a second and sleeps in between.
- Nothing reads layout while the pointer moves, and a frame allocates no memory.
- It draws at up to two device pixels per CSS pixel, never more.
- Art is drawn at the size it is shown, and the 2D canvases are freed once uploaded.
- Cards on a stage are painted one at a time with a pause between them, and ahead of time while the pack is still sealed.
- Shaders are built in the background where the browser allows it.

On a device that cannot keep up:

- After 30 slow frames in a row while animating, the drawing resolution steps down by a fifth, to no less than 60% and never below one pixel per CSS pixel. It does not step back up.
- Below 20 frames a second, animations take longer in real time instead of skipping ahead, so nothing jumps.

## What you control

**Use a stage for more than a few cards.** A standalone `Card` has its own graphics context, and browsers allow about sixteen on a page. A `Stage` draws a pack and any number of cards in one.

**Keep a long deck light.** Mark cards `lazy`, paint the ones near the current card with `card.load()`, and give the rest back with `card.unload()`. The [recipe](recipes.md#a-long-deck-on-a-phone) is four lines.

**Lower `cardResolution` if memory is tight.** It is the width in pixels that card art is drawn at. Halving it quarters the texture memory.

**Do not put the tear amount in React state.** `onTear` fires every frame while someone is tearing. Setting state from it re-renders your component every frame. To move something with the tear, use the CSS variable `--pk-open`, which `Pack` sets on the element holding its children, or write to the DOM directly from `onTear`.

**Size the element to what you need.** The canvas covers the whole element, at up to twice its CSS size in pixels. A full-screen stage on a large monitor is many pixels.

**Turn idle motion off where it is not earning its keep.** A pack or card that floats and sways at rest draws about thirty frames a second. With `idle={false}` (and `hint={false}` on a pack) it costs nothing until someone touches it. For a row of cards people scroll past, that is usually the right trade.

**Stop what is off screen.** The library stops drawing by itself when the element leaves the screen or the tab is hidden. `paused` stops it when you know better, for example behind a dialog.

## Measure it on your page

Count frames while the thing you care about is happening. This reports frames per second and the slowest frame every two seconds:

```ts
export function watchFrames(report: (fps: number, slowestMs: number) => void) {
  let last = performance.now();
  let from = last;
  let count = 0;
  let slowest = 0;
  let running = true;
  const tick = (now: number) => {
    slowest = Math.max(slowest, now - last);
    last = now;
    count++;
    if (now - from >= 2000) {
      report(Math.round((count * 1000) / (now - from)), Math.round(slowest));
      from = now;
      count = 0;
      slowest = 0;
    }
    if (running) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => {
    running = false;
  };
}
```

Then:

1. **Slow the processor down.** In Chrome's developer tools, the Performance panel has a CPU setting; choose 4x or 6x slowdown. A desktop at 4x is roughly a mid-range phone for main-thread work.
2. **Open the pack and go through the cards** while watching the numbers. On a 60 Hz screen a frame is 16.7 ms; a slowest frame over about 50 ms is a visible hitch.
3. **Find what the hitch is.** Record in the Performance panel. Long tasks while cards appear are usually pictures being decoded: use smaller pictures, or `lazy` with your own pacing.
4. **Try a real phone.** Slowing the processor does not slow the graphics card, and phones differ most there.

The playground shows these two numbers under the pack all the time.
