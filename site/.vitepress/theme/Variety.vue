<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { DIALS, INKS, ROWS, START, code, type Settings } from "./variety";

const canvas = ref<HTMLElement>();
const cells = ref<HTMLElement[]>([]);
const pack = ref<HTMLElement>();
const picked = ref(-1);
const foot = ref(0);
const opened = ref(false);
const flat = ref(false);
const now = reactive<Settings>({ ...START });
const written = computed(() => code(now));

const all = ROWS.flatMap((row) => row.values.map((value) => `${row.option}: ${Number.isNaN(+value) ? `"${value}"` : value}`));

type Sheet = typeof import("./sheet");
let laid: ReturnType<Sheet["sheet"]> | undefined;
let made: ReturnType<Sheet["bench"]> | undefined;
let gone = false;
let near: IntersectionObserver | undefined;

async function quiet() {
  if (document.readyState !== "complete") await new Promise((r) => (addEventListener("load", r, { once: true }), setTimeout(r, 1500)));
  await new Promise<void>((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 500 }) : setTimeout(r, 50)));
}

onMounted(() => {
  near = new IntersectionObserver(async (seen) => {
    const on = seen.filter((e) => e.isIntersecting).map((e) => e.target);
    on.forEach((el) => near!.unobserve(el));
    if (!on.length) return;
    await quiet();
    const { sheet, bench } = await import("./sheet");
    if (gone) return;
    if (on.includes(canvas.value!)) laid = sheet(canvas.value!, cells.value, (i, at = foot.value) => ((picked.value = i), (foot.value = at)));
    flat.value ||= !!laid?.flat;
    if (on.includes(pack.value!)) made = bench(pack.value!, now, (open) => (opened.value = open));
    if (gone) stop();
  }, { rootMargin: "100px" });
  near.observe(canvas.value!);
  near.observe(pack.value!);
});

function stop() {
  gone = true;
  near?.disconnect();
  laid?.destroy();
  made?.destroy();
}
onBeforeUnmount(stop);

const show = (path = "") => made?.show(now, path.startsWith("tear."));

function surprise() {
  for (const { path, values } of DIALS) now[path] = values[Math.floor(Math.random() * values.length)];
  now["design.colors"] = (Number(now["design.colors"]) + 1 + Math.floor(Math.random() * (INKS.length - 1))) % INKS.length;
  show();
}
function reset() {
  Object.assign(now, START);
  show();
}
</script>

<template>
  <section class="variety">
    <header>
      <h2>Fiddle with everything</h2>
      <p>Each row is one picture and one setting. Same card, different mood. {{ flat ? "This browser has no WebGL 2, so they are flat here and most of the settings do not show." : "Press one to pick it up." }}</p>
    </header>

    <div class="sheet">
      <figure v-for="(row, r) in ROWS" :key="row.option">
        <figcaption>{{ row.option }}</figcaption>
        <ul>
          <li v-for="(value, v) in row.values" :key="value">
            <div :ref="(el) => (cells[r * 4 + v] = el as HTMLElement)" class="cell"></div>
            <span aria-hidden="true">{{ value }}</span>
          </li>
        </ul>
      </figure>
      <div ref="canvas" class="canvas"></div>
      <p class="tag" :class="{ on: picked >= 0 }" :style="{ top: `${foot}px` }" role="status">
        <template v-if="picked >= 0"><code>{{ all[picked] }}</code><span>Press it again to turn it over</span></template>
      </p>
    </div>

    <div class="bench">
      <div class="about">
        <h3>Now mess with the wrapper</h3>
        <p>Crumple it, stretch it, turn the lights. Then rip it.</p>
      </div>
      <div class="hold">
        <div ref="pack" class="pack"></div>
        <p class="hint">
          <span role="status">{{ opened ? "And it’s gone." : "Drag across the top to rip it" }}</span>
          <button v-if="opened" type="button" @click="made?.seal()">Seal it again</button>
        </p>
      </div>
      <form @submit.prevent>
        <p class="acts">
          <button type="button" class="main" @click="surprise">Surprise me</button>
          <button type="button" @click="reset">Start over</button>
        </p>
        <div class="dial" role="radiogroup" aria-label="design.colors">
          <b>design.colors</b>
          <div>
            <label v-for="(ink, i) in INKS" :key="ink.name">
              <input v-model="now['design.colors']" type="radio" name="design.colors" :value="i" :aria-label="ink.name" @change="show()" />
              <span class="ink" :style="{ '--a': ink.colors[0], '--b': ink.foil }"></span>
            </label>
          </div>
        </div>
        <div v-for="dial in DIALS" :key="dial.path" class="dial" role="radiogroup" :aria-label="dial.path">
          <b>{{ dial.path }}</b>
          <div>
            <label v-for="value in dial.values" :key="value">
              <input v-model="now[dial.path]" type="radio" :name="dial.path" :value="value" @change="show(dial.path)" />
              <span>{{ value }}</span>
            </label>
          </div>
        </div>
        <label class="dial">
          <b>light.angle</b>
          <div>
            <input v-model.number="now['light.angle']" type="range" min="-180" max="180" step="1" @input="show()" />
            <output>{{ now["light.angle"] }}</output>
          </div>
        </label>
        <p class="as">The code for it, minus the words and the logo</p>
        <pre tabindex="0" aria-label="The code for this pack"><code>{{ written }}</code></pre>
        <p class="more"><a href="/guide/designing#_8-fine-control">Every setting and its range</a><a href="/playground/" target="_self">Try them all in the playground</a></p>
      </form>
    </div>
  </section>
</template>

<style>
.variety { padding: clamp(56px, 8vw, 104px) var(--edge); }
.variety header { display: grid; gap: 16px; margin-bottom: 40px; }
.front .variety h2 { font-size: clamp(30px, 4vw, 56px); }
.variety header p, .bench .about p, .variety form .as { color: var(--vp-c-text-2); font-size: 17px; line-height: 1.6; }
.sheet { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32px clamp(20px, 2.6vw, 40px); }
.sheet figcaption { font-family: var(--title); font-weight: 640; font-size: 15px; letter-spacing: -0.05em; margin-bottom: 12px; }
.sheet ul { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: clamp(6px, 0.8vw, 12px); }
.sheet .cell { aspect-ratio: 5 / 7; border-radius: 4.5%; background: var(--vp-c-bg-soft); transition: background-color 0.4s; }
.sheet .cell.dealt { background-color: transparent; }
.sheet li span { display: block; margin-top: 8px; font-size: 14px; color: var(--vp-c-text-2); }
.sheet .canvas { position: absolute; top: -40px; left: calc(var(--edge) * -1); width: calc(100% + var(--edge) * 2); height: calc(100% + 80px); overflow: hidden; }
.front .sheet .tag { position: absolute; left: 50%; z-index: 2; translate: -50% 0; display: flex; gap: 4px 14px; padding: 8px 14px; border-radius: 4px; background: var(--vp-c-text-1); color: var(--vp-c-bg); font-size: 14px; white-space: nowrap; opacity: 0; pointer-events: none; transition: opacity 0.2s; }
.front .sheet .tag.on { opacity: 1; }
.tag code { font-family: var(--title); font-weight: 640; letter-spacing: -0.05em; }

.bench { display: grid; grid-template: "hold about" auto "hold form" 1fr / minmax(0, 5fr) minmax(0, 6fr); gap: 20px clamp(32px, 5vw, 80px); align-items: start; margin-top: clamp(56px, 7vw, 96px); }
.bench .about { grid-area: about; display: grid; gap: 12px; }
.bench form { grid-area: form; }
.bench .hold { grid-area: hold; position: sticky; top: 80px; }
.bench .pack { width: 100%; height: min(calc(100svh - 140px), 760px); min-height: 440px; }
.front .bench h3 { font-family: var(--title); font-weight: 780; font-size: clamp(22px, 2.1vw, 30px); letter-spacing: -0.07em; line-height: 1.2; }
.bench form { display: grid; gap: 14px; }
.dial { display: grid; grid-template-columns: 136px minmax(0, 1fr); align-items: center; gap: 4px 16px; font-size: 15px; }
.dial b { font-weight: 440; }
.dial > div { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.dial > div label { position: relative; }
.dial input[type="radio"] { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.dial label span { display: block; min-width: 48px; height: 34px; padding: 0 12px; border: 1px solid var(--vp-c-divider); border-radius: 4px; text-align: center; font-size: 14px; line-height: 32px; font-variant-numeric: tabular-nums; }
.dial label:hover span { border-color: var(--vp-c-text-1); }
.dial input:checked + span { background: var(--vp-c-text-1); border-color: var(--vp-c-text-1); color: var(--vp-c-bg); }
.dial .ink, .dial input:checked + .ink { background: linear-gradient(120deg, var(--a) 62%, var(--b) 62%); }
.dial input:checked + .ink { box-shadow: 0 0 0 2px var(--vp-c-bg), 0 0 0 4px var(--vp-c-text-1); }
.front .dial input:focus-visible + span { outline: 2px solid var(--vp-c-brand-1); outline-offset: 5px; }
.dial input[type="range"] { flex: 1; max-width: 300px; accent-color: var(--vp-c-text-1); height: 34px; }
.dial output { min-width: 4ch; font-size: 14px; font-variant-numeric: tabular-nums; }
.variety .acts { display: flex; gap: 8px; margin: 0 0 12px; }
.acts button { height: 40px; padding: 0 18px; border: 1px solid var(--vp-c-border); border-radius: 4px; font-size: 15px; font-weight: 540; color: var(--vp-c-text-1); }
.acts button:hover { border-color: var(--vp-c-text-1); }
.acts .main { background: var(--vp-c-text-1); color: var(--vp-c-bg); }
.acts .main:hover { background: var(--vp-c-brand-1); }
.variety form .as { margin: 12px 0 0; font-size: 15px; }
.bench pre { min-height: 232px; margin: 0; padding: 14px 16px; overflow-x: auto; border-radius: 6px; background: var(--vp-c-bg-soft); font: 14px/1.6 var(--vp-font-family-mono); }
.variety .more { display: flex; flex-wrap: wrap; gap: 8px 24px; font-size: 15px; }
.more a { color: var(--vp-c-text-1); text-decoration: underline; text-decoration-color: var(--vp-c-brand-1); text-decoration-thickness: 1px; text-underline-offset: 4px; }
@media (max-resolution: 1.4dppx) {
  .sheet .canvas { width: calc((100% + var(--edge) * 2) * 1.5); height: calc((100% + 80px) * 1.5); transform: scale(calc(1 / 1.5)); transform-origin: 0 0; }
}
@media (max-width: 960px) {
  .sheet { grid-template-columns: minmax(0, 1fr); }
  .bench { grid-template: "about" auto "hold" auto "form" auto / minmax(0, 1fr); }
  .bench .hold { top: 48px; z-index: 3; margin: 0 calc(var(--edge) * -1); background: var(--vp-c-bg); border-bottom: 1px solid var(--vp-c-divider); }
  .front .bench .hint { padding-bottom: 0; }
  .bench .pack { height: 300px; min-height: 0; }
}
@media (max-width: 480px) {
  .sheet { row-gap: 24px; }
  .sheet li span { font-size: 13px; }
  .dial { grid-template-columns: 112px minmax(0, 1fr); gap: 4px 8px; font-size: 14px; }
  .dial label span { min-width: 44px; height: 38px; padding: 0 10px; line-height: 36px; }
}
</style>
