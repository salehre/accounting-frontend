<script setup lang="ts">
/**
 * The circles behind every page. One of three drawings is picked at random, and a new one
 * (never the same twice in a row) each time the user opens another page.
 */
const route = useRoute()
const base = useRuntimeConfig().app.baseURL
const COUNT = 3
const current = ref(1 + Math.floor(Math.random() * COUNT))

watch(() => route.path, () => {
  let next = current.value
  while (next === current.value) next = 1 + Math.floor(Math.random() * COUNT)
  current.value = next
})
</script>

<template>
  <div
      class="pointer-events-none fixed inset-0 -z-10 bg-page bg-cover bg-center bg-no-repeat"
      :style="{ backgroundImage: `url(${base}bg/circles-${current}.svg)` }"
      aria-hidden="true"
  />
</template>