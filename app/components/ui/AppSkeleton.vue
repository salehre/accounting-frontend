<script setup lang="ts">
/**
 * The grey shapes shown while a page loads, in the shape of what is coming:
 *   table  a card with a table      cards  a grid of small cards     detail  a title, facts and a table
 *   form   a card with fields       list   rows with a round mark    lines   a few lines (inside a card)
 * It is one element for screen readers ("loading"), so nothing is read out bar by bar.
 */
withDefaults(defineProps<{ type?: 'table' | 'cards' | 'detail' | 'form' | 'list' | 'lines'; rows?: number }>(), { type: 'lines', rows: 5 })

// bar widths differ from row to row so it looks like text, not a grid
const W = ['70%', '45%', '60%', '35%', '80%', '55%']
const w = (i: number, j = 0) => W[(i * 3 + j) % W.length]
</script>

<template>
  <div role="status" aria-busy="true" class="animate-pulse">
    <span class="sr-only">{{ $t('common.loading') }}</span>

    <!-- table -->
    <div v-if="type === 'table'" class="overflow-hidden rounded-xl bg-surface" aria-hidden="true">
      <div class="flex gap-6 bg-slate-50 px-4 py-3.5">
        <div v-for="c in 4" :key="c" class="h-3 rounded bg-slate-200" :style="{ width: ['18%', '14%', '12%', '10%'][c - 1] }" />
      </div>
      <div v-for="r in rows" :key="r" class="flex items-center gap-6 border-t border-slate-100 px-4 py-3.5">
        <div v-for="c in 4" :key="c" class="h-4 rounded bg-slate-200" :style="{ width: w(r, c), maxWidth: ['34%', '24%', '18%', '14%'][c - 1] }" />
      </div>
    </div>

    <!-- cards -->
    <div v-else-if="type === 'cards'" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
      <div v-for="c in 6" :key="c" class="space-y-3 rounded-xl bg-surface p-5">
        <div class="h-5 rounded bg-slate-200" :style="{ width: w(c) }" />
        <div class="h-3 w-full rounded bg-slate-200" />
        <div class="h-3 rounded bg-slate-200" :style="{ width: w(c, 1) }" />
        <div class="flex gap-2 pt-1"><div class="h-6 w-16 rounded-full bg-slate-200" /><div class="h-6 w-12 rounded-full bg-slate-200" /></div>
      </div>
    </div>

    <!-- detail: a title, a card of facts, a table -->
    <div v-else-if="type === 'detail'" class="space-y-4" aria-hidden="true">
      <div class="flex items-center justify-between gap-3">
        <div class="space-y-2"><div class="h-7 w-56 rounded bg-slate-200" /><div class="h-3 w-40 rounded bg-slate-200" /></div>
        <div class="h-10 w-28 rounded-lg bg-slate-200" />
      </div>
      <div class="grid gap-4 rounded-xl bg-surface p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div v-for="c in 4" :key="c" class="space-y-2"><div class="h-3 w-16 rounded bg-slate-200" /><div class="h-5 rounded bg-slate-200" :style="{ width: w(c) }" /></div>
      </div>
      <div class="overflow-hidden rounded-xl bg-surface">
        <div class="h-10 bg-slate-50" />
        <div v-for="r in 4" :key="r" class="flex items-center gap-6 border-t border-slate-100 px-4 py-3.5">
          <div v-for="c in 4" :key="c" class="h-4 rounded bg-slate-200" :style="{ width: w(r, c), maxWidth: ['34%', '24%', '18%', '14%'][c - 1] }" />
        </div>
      </div>
    </div>

    <!-- form -->
    <div v-else-if="type === 'form'" class="space-y-5 rounded-xl bg-surface p-5" aria-hidden="true">
      <div class="grid gap-4 sm:grid-cols-2">
        <div v-for="c in 4" :key="c" class="space-y-2"><div class="h-3 w-20 rounded bg-slate-200" /><div class="h-10.5 w-full rounded-lg bg-slate-200" /></div>
      </div>
      <div class="space-y-2"><div class="h-3 w-24 rounded bg-slate-200" /><div class="h-10.5 w-full rounded-lg bg-slate-200" /></div>
      <div class="flex justify-end"><div class="h-10 w-28 rounded-lg bg-slate-200" /></div>
    </div>

    <!-- list -->
    <div v-else-if="type === 'list'" class="divide-y divide-slate-100 rounded-xl bg-surface" aria-hidden="true">
      <div v-for="r in rows" :key="r" class="flex items-center gap-3 px-4 py-3.5">
        <div class="size-9 shrink-0 rounded-full bg-slate-200" />
        <div class="min-w-0 flex-1 space-y-2"><div class="h-4 rounded bg-slate-200" :style="{ width: w(r) }" /><div class="h-3 rounded bg-slate-200" :style="{ width: w(r, 1) }" /></div>
      </div>
    </div>

    <!-- lines -->
    <div v-else class="space-y-3 py-1" aria-hidden="true">
      <div class="h-4 w-3/4 rounded bg-slate-200" />
      <div class="h-4 w-full rounded bg-slate-200" />
      <div class="h-4 w-1/2 rounded bg-slate-200" />
    </div>
  </div>
</template>
