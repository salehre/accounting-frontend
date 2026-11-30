<script setup lang="ts">
defineProps<{ status: string }>()
</script>

<template>
  <span class="rounded-full px-2.5 py-0.5 text-xs font-medium"
        :class="status === 'open' ? 'bg-amber-100 text-amber-800' : status === 'answered' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'">
    {{ $t(`support.status.${status}`) }}
  </span>
</template>