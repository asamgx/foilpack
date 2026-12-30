<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { mountCard, type CardHandle } from "@asamgx/foilpack/core";
import { CARDS } from "./styles";

const places = ref<HTMLElement[]>([]);
const cards: CardHandle[] = [];

onMounted(() => {
  CARDS.forEach((options, i) => cards.push(mountCard(places.value[i], { ...options, fit: 0.94 })));
});
onBeforeUnmount(() => cards.forEach((c) => c.destroy()));
</script>

<template>
  <ul class="styles">
    <li v-for="card in CARDS" :key="card.theme.name">
      <div ref="places" class="place"></div>
      <code>{{ card.theme.name }}</code>
    </li>
  </ul>
</template>
