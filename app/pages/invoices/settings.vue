<script setup lang="ts">
import type { ComboOption } from '~/types/api'
import type { InvoiceSettings } from '~/types/invoices'

const { t } = useI18n()
const api = useApi()
const notify = useNotify()
const session = useSessionStore()
const errorText = useErrorText()
useHead({ title: computed(() => t('invoices.settings.title')) })

const canManage = computed(() => session.can('invoices.manage') && !session.readOnly)
const settings = ref<InvoiceSettings | null>(null)
const loadError = ref<string | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})

// [field, needs a detail account?]
const FIELDS = [
  ['receivableAccountId', true], ['payableAccountId', true], ['salesAccountId', false],
  ['cogsAccountId', false], ['vatOutputAccountId', false], ['vatInputAccountId', false],
] as const
type Field = (typeof FIELDS)[number][0]

const values = ref<Record<Field, number | string | null>>({
  receivableAccountId: null, payableAccountId: null, salesAccountId: null, cogsAccountId: null, vatOutputAccountId: null, vatInputAccountId: null,
})
const vatText = ref('0')
const texts = ref({ companyName: '', companyAddress: '', companyPhone: '', companyTaxId: '' })
const TEXT_FIELDS = ['companyName', 'companyAddress', 'companyPhone', 'companyTaxId'] as const

const optionsFor = (needsDetail: boolean): ComboOption[] =>
    (settings.value?.accounts ?? []).filter((a) => a.requiresDetail === needsDetail).map((a) => ({ value: a.id, label: `${a.code} ${a.name}` }))

function fill(s: InvoiceSettings) {
  settings.value = s
  for (const [f] of FIELDS) values.value[f] = s[f]
  vatText.value = String(s.defaultVatRate ?? 0)
  for (const k of TEXT_FIELDS) texts.value[k] = s[k] ?? ''
}

onMounted(async () => {
  try { fill(await api.get<InvoiceSettings>('/invoices/settings')) } catch (e) { loadError.value = errorText.of(e) }
})

async function save() {
  formError.value = null
  errs.value = {}
  const rate = Number(normalizeDigits(vatText.value).replace('٫', '.').replace('/', '.'))
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(normalizeDigits(vatText.value).replace('٫', '.').replace('/', '.')) || rate > 100) { errs.value.defaultVatRate = t('invoices.check.vatInvalid'); return }
  saving.value = true
  try {
    const body: Record<string, unknown> = { defaultVatRate: rate }
    for (const k of TEXT_FIELDS) body[k] = texts.value[k].trim() || null
    for (const [f] of FIELDS) body[f] = values.value[f] === null ? null : Number(values.value[f])
    fill(await api.put<InvoiceSettings>('/invoices/settings', body))
    notify.success(t('invoices.settings.saved'))
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422 && Object.keys(err.errors).length) {
      for (const [k, msgs] of Object.entries(err.errors)) errs.value[k] = errorText.text(msgs[0] ?? '')
    } else {
      formError.value = errorText.of(e)
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-4">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{{ $t('invoices.settings.title') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('invoices.settings.subtitle') }}</p>
    </div>

    <ErrorToast v-if="loadError" :message="loadError" />
    <div v-if="!settings && !loadError" role="status" :aria-label="$t('common.loading')" class="space-y-5 rounded-xl bg-surface p-4 sm:p-5">
      <div v-for="n in 6" :key="n">
        <div class="mb-2 h-3.5 w-40 animate-pulse rounded bg-slate-200" />
        <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
        <div class="mt-1.5 h-3 w-3/4 animate-pulse rounded bg-slate-100" />
      </div>
      <div>
        <div class="mb-2 h-3.5 w-32 animate-pulse rounded bg-slate-200" />
        <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
        <div class="mt-1.5 h-3 w-1/2 animate-pulse rounded bg-slate-100" />
      </div>
      <div class="space-y-4 border-t border-slate-200 pt-5">
        <div><div class="h-4 w-36 animate-pulse rounded bg-slate-200" /><div class="mt-2 h-3 w-4/5 animate-pulse rounded bg-slate-100" /></div>
        <div v-for="n in 4" :key="n">
          <div class="mb-2 h-3.5 w-24 animate-pulse rounded bg-slate-200" />
          <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
        </div>
      </div>
      <div class="flex justify-end"><div class="rounded-lg h-10.5 w-24 animate-pulse bg-slate-200" /></div>
    </div>

    <form v-if="settings" class="space-y-5 rounded-xl bg-surface p-4 sm:p-5" novalidate @submit.prevent="save">
      <ErrorToast v-if="formError" :message="formError" />
      <AppAlert v-if="settings.inventoryAccountId === null" kind="warning">
        {{ $t('invoices.settings.noInventory') }} <AppAlertLink to="/inventory/settings">{{ $t('inventory.settings.title') }}</AppAlertLink>
      </AppAlert>

      <div v-for="[f, needsDetail] in FIELDS" :key="f">
        <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t(`invoices.settings.${f}`) }}</label>
        <ComboBox v-model="values[f]" :options="optionsFor(needsDetail)" :invalid="!!errs[f]" :aria-label="$t(`invoices.settings.${f}`)" :placeholder="$t('entries.form.searchAccount')" />
        <p v-if="errs[f]" class="mt-1 text-xs text-red-600">{{ errs[f] }}</p>
        <p v-else class="mt-1 text-xs text-slate-500">{{ $t(`invoices.settings.${f}Hint`) }}</p>
      </div>

      <AppInput v-model="vatText" :label="$t('invoices.settings.defaultVatRate')" ltr :hint="$t('invoices.vatRateHint')" :error="errs.defaultVatRate" />

      <div class="space-y-4 border-t border-slate-200 pt-5">
        <div>
          <h2 class="text-sm font-bold text-slate-900">{{ $t('invoices.settings.printTitle') }}</h2>
          <p class="mt-1 text-xs text-slate-500">{{ $t('invoices.settings.printHint') }}</p>
        </div>
        <AppInput v-for="k in TEXT_FIELDS" :key="k" v-model="texts[k]" :label="$t(`invoices.settings.${k}`)" :error="errs[k]" />
      </div>

      <div v-if="canManage" class="flex justify-end"><AppButton type="submit" :loading="saving">{{ $t('common.save') }}</AppButton></div>
    </form>
  </div>
</template>