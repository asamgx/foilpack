<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { TITLE_FONT } from "./halftone";
import { table } from "./table";

const INSTALL = "npm install @asamgx/foilpack";
const stage = ref<HTMLElement>();
const hint = ref("Drag across the top of the pack to tear it");
const opened = ref(false);
const copy = ref("Copy");
let made: ReturnType<typeof table> | undefined;
let left = false;

onMounted(async () => {
  await document.fonts.load(`800 40px ${TITLE_FONT}`).catch(() => {});
  if (left) return;
  made = table(stage.value!, (text, open) => {
    hint.value = text;
    opened.value = open;
  });
});
onBeforeUnmount(() => {
  left = true;
  made?.destroy();
});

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
        <h1>A foil pack people tear open by hand</h1>
        <p>And the cards that come out of it. For React or plain JavaScript, with no 3D engine and no dependencies.</p>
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
          <button v-if="opened" type="button" @click="made?.seal()">Seal it again</button>
        </p>
      </div>
    </section>

    <section class="split">
      <div>
        <h2>A pack and its cards in a few lines</h2>
        <p>You bring the words and the pictures. The style prints them on the pack and the cards, and the moves bring the cards out.</p>
        <p>Every part can be replaced: the colours, the artwork, the frame of a card, the creases in the foil, the way it tears.</p>
        <p><a href="/guide/designing">How to design your own</a></p>
      </div>
      <div class="vp-doc"><slot /></div>
    </section>

    <section class="split">
      <div>
        <h2>Small, and quiet when nothing moves</h2>
        <p>A pack with five cards, measured in Chromium on one Apple-silicon Mac with the processor slowed four times. Phones and graphics-card time have not been measured yet.</p>
        <p><a href="/guide/performance">How it was measured</a></p>
      </div>
      <dl>
        <div><dt>Download, with cards and one style</dt><dd>29 kB</dd></div>
        <div><dt>From script start to first frame</dt><dd>45 ms</dd></div>
        <div><dt>Main thread, for each frame while opening</dt><dd>0.6 ms</dd></div>
        <div><dt>Runtime dependencies</dt><dd>0</dd></div>
      </dl>
    </section>

    <section class="split">
      <div>
        <h2>Works for everyone who meets it</h2>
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
      <h2>Guides</h2>
      <ul>
        <li v-for="[name, href, about] in GUIDES" :key="href"><a :href="href"><b>{{ name }}</b><span>{{ about }}</span></a></li>
      </ul>
    </section>

    <section class="last">
      <div>
        <h2>Made of pixels, torn by hand</h2>
        <p class="actions"><a class="main" href="/guide/getting-started">Get started</a><a href="/playground">Try it in the playground</a></p>
      </div>
      <img src="/brand/dots.webp" alt="An opened pack and five cards, printed in dots of five colours" width="1000" height="1028" loading="lazy" />
    </section>
  </div>
</template>
