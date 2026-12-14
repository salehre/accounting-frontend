<script setup lang="ts">
/** "Excel" and "CSV" buttons of the invoices: download the list (with the filters on the screen) or one invoice. */
const props = defineProps<{ path: string; query?: Record<string, unknown> }>()

const { locale, t } = useI18n()
const api = useApi()
const notify = useNotify()
const session = useSessionStore()
const errorText = useErrorText()

const busy = ref<'xlsx' | 'csv' | null>(null)
const visible = computed(() => session.can('invoices.read'))

async function exportIt(format: 'xlsx' | 'csv') {
  busy.value = format
  try {
    // the file follows the language: Jalali dates in Persian, Gregorian in the other languages
    await api.download(props.path, { ...(props.query ?? {}), calendar: locale.value === 'fa' ? 'jalali' : 'gregorian', format, rtl: locale.value !== 'en' ? 1 : 0 })
    notify.success(t('toast.exported'))
  } catch (e) {
    notify.error(errorText.of(e))
  } finally {
    busy.value = null
  }
}
</script>

<template>
  <span v-if="visible" class="inline-flex items-start gap-2">
    <AppButton variant="secondary" :loading="busy === 'xlsx'" @click="exportIt('xlsx')"><AppIcon name="download" />{{ $t('reports.exportExcel') }}</AppButton>
    <AppButton variant="secondary" :loading="busy === 'csv'" @click="exportIt('csv')"><AppIcon name="download" />CSV</AppButton>
  </span>
</template>