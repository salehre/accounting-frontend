<script setup lang="ts">
/** Grey rows for the <tbody> of a table that is still loading (use it where a "loading" row was). */
withDefaults(defineProps<{ cols: number; rows?: number }>(), { rows: 5 })
const W = ['70%', '45%', '60%', '35%', '80%', '55%']
const w = (r: number, c: number) => W[(r * 3 + c) % W.length]
</script>

<template>
  <tr v-for="r in rows" :key="r" class="animate-pulse" aria-hidden="true">
    <td v-for="c in cols" :key="c" class="px-4 py-3.5">
      <div class="h-4 rounded bg-slate-200" :style="{ width: w(r, c) }" />
    </td>
  </tr>
</template>
