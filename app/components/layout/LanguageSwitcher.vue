<script setup lang="ts">
const { locale, locales, setLocale } = useI18n()
const items = computed(() => locales.value.map((l) => (typeof l === 'string' ? { value: l, label: l } : { value: l.code, label: l.name ?? l.code })))
const current = computed({
  get: () => locale.value as string,
  set: (v: string) => { setLocale(v as 'fa' | 'en' | 'ar') },
})
</script>

<template>
  <!-- w-32 (128px) is the width of the list that opens under it (AppSelect compact: min 128px), so both line up -->
  <div class="w-32">
    <AppSelect v-model="current" compact size="sm" :options="items" :aria-label="$t('common.language')" />
  </div>
</template>