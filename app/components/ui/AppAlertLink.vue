<script setup lang="ts">
// A link that sits inside a warning/hint ("رفتن به تنظیمات"): looks like a small bordered button
// instead of plain underlined text. In an alert it takes the alert's own colour (currentColor),
// so it fits the error, warning, info and success variants in both themes.
withDefaults(defineProps<{ to: string; target?: string; tone?: 'inherit' | 'indigo' }>(), { tone: 'inherit' })
</script>

<template>
  <NuxtLink
      :to="to"
      :target="target"
      class="mx-1 inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 align-middle text-xs font-semibold whitespace-nowrap no-underline shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
      :class="tone === 'indigo'
        ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 focus-visible:outline-indigo-500'
        : 'border-current/40 bg-current/10 hover:bg-current/20 focus-visible:outline-current'"
  >
    <slot />
    <AppIcon name="chevron" class="size-3.5! rtl:rotate-180" />
  </NuxtLink>
</template>
