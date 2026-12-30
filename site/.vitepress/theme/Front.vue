<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { TEAR, table } from "./table";
import Variety from "./Variety.vue";

const INSTALL = "npm install @asamgx/foilpack";
const stage = ref<HTMLElement>();
const hint = ref(TEAR);
const opened = ref(false);
const design = ref("Relics");
const copy = ref("Copy");
let made: ReturnType<typeof table> | undefined;

onMounted(() => {
  made = table(stage.value!, (text, open, name) => {
    hint.value = text;
    opened.value = open;
    design.value = name;
  });
});
onBeforeUnmount(() => made?.destroy());

async function copyInstall() {
  copy.value = await navigator.clipboard.writeText(INSTALL).then(() => "Copied", () => "Not copied");
  setTimeout(() => (copy.value = "Copy"), 1600);
}

const GUIDES = [
  ["Getting started", "/guide/getting-started", "From nothing to a pack that hands over its cards"],
  ["Frameworks", "/guide/frameworks", "React, Next.js, Svelte, Vue and plain JavaScript"],
  ["Recipes", "/guide/recipes", "Short answers to common needs"],
  ["Designing a pack", "/guide/designing", "From the defaults to your own artwork"],
  ["Writing a theme", "/guide/themes", "A matching look for a pack and its cards"],
  ["Reference", "/guide/reference", "Every component, option and behaviour"],
];
</script>

<template>
  <div class="front">
    <section class="hero">
      <div class="pitch">
        <h1>Go on. Rip&nbsp;it.</h1>
        <p>Foil card packs for your website. React or plain JavaScript. Gum not included.</p>
        <div class="install">
          <code>{{ INSTALL }}</code>
          <button type="button" @click="copyInstall">{{ copy }}</button>
        </div>
        <p class="actions"><a class="main" href="/guide/getting-started">Get started</a><a href="/styles">See the styles</a></p>
      </div>
      <div class="table">
        <div ref="stage" class="stage"></div>
        <p class="hint">
          <span role="status">{{ hint }}</span>
          <button v-if="opened" type="button" @click="made?.next()">Rip another</button>
          <a :href="`/playground/#look=${design}`" target="_self">Steal this pack</a>
        </p>
      </div>
    </section>

    <Variety />

    <section class="split">
      <div>
        <h2>You bring the cards. We brought the foil.</h2>
        <p>Hand over some words and pictures. The style prints them on the pack and the cards, and the moves bring the cards out.</p>
        <p>Every part can be replaced: the colours, the artwork, the frame of a card, the creases in the foil, the way it tears.</p>
        <p><a href="/guide/designing">How to design your own</a></p>
      </div>
      <div class="vp-doc"><slot /></div>
    </section>

    <section class="split">
      <div>
        <h2>All shine, no weight</h2>
        <p>No 3D engine, no dependencies, and no drawing while nothing moves.</p>
        <p>A pack with five cards, measured in Chromium on one Apple-silicon Mac with the processor slowed four times. Phones and graphics-card time have not been measured yet.</p>
        <p><a href="/guide/performance">How it was measured</a></p>
      </div>
      <dl>
        <div><dt>Download, with cards and one style</dt><dd>30 kB</dd></div>
        <div><dt>From script start to first frame</dt><dd>45 ms</dd></div>
        <div><dt>Main thread, for each frame while opening</dt><dd>0.6 ms</dd></div>
        <div><dt>Runtime dependencies</dt><dd>0</dd></div>
      </dl>
    </section>

    <section class="split">
      <div>
        <h2>Everybody gets to rip one</h2>
        <p>The pack is a button with a name. It opens with a drag, a click, Enter or Space.</p>
      </div>
      <ul class="plain">
        <li><b>Reduced motion</b>The pack stays still and fades open.</li>
        <li><b>No WebGL</b>The flat artwork is shown and still opens.</li>
        <li><b>Light and dark pages</b>Dark foil on a dark page, a light pack on a light one.</li>
        <li><b>Any setting</b>Every number is kept in a safe range, so none of them can break the pack.</li>
      </ul>
    </section>

    <section class="guides">
      <h2>Read the wrapper</h2>
      <ul>
        <li v-for="[name, href, about] in GUIDES" :key="href"><a :href="href"><b>{{ name }}</b><span>{{ about }}</span></a></li>
      </ul>
    </section>

    <section class="last">
      <div>
        <h2>One more. You know you want&nbsp;to.</h2>
        <p class="actions"><a class="main" href="/guide/getting-started">Get started</a><a href="/playground/" target="_self">Try it in the playground</a></p>
      </div>
      <img src="/brand/open.webp" alt="The Machines pack, ripped open, with five cards coming out" width="1200" height="1178" loading="lazy" />
    </section>
  </div>
</template>
