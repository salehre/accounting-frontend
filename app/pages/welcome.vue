<script setup lang="ts">
/** The public address (example.com) for now: a company types its code and is sent to its own address. The real site comes later. */
definePageMeta({ layout: 'auth' })

const { t } = useI18n()
useHead({ title: computed(() => t('site.title')) })

const code = ref('')
const error = ref<string | null>(null)

function go() {
  const c = code.value.trim().toLowerCase()
  if (!/^[a-z0-9]([a-z0-9-]{0,48}[a-z0-9])?$/.test(c)) { error.value = t('site.invalid'); return }
  location.href = `${companyAddress(c)}/login`
}
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="go">
    <h2 class="text-lg font-semibold text-slate-900">{{ $t('site.title') }}</h2>
    <p class="text-sm text-slate-600">{{ $t('site.hint') }}</p>
    <AppInput v-model="code" :label="$t('auth.company')" :error="error" ltr autocomplete="organization" autofocus />
    <AppButton type="submit" class="w-full">{{ $t('site.go') }}</AppButton>
  </form>
</template>
