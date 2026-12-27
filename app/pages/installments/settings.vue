<script setup lang="ts">
import type { ComboOption } from '~/types/api'
import type { InstallmentSettings } from '~/types/installments'

const { t } = useI18n()
const api = useApi()
const notify = useNotify()
const session = useSessionStore()
const errorText = useErrorText()
useHead({ title: computed(() => t('installments.settings.title')) })

const canManage = computed(() => session.can('installments.manage') && !session.readOnly)
const settings = ref<InstallmentSettings | null>(null)
const loadError = ref<string | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})

// [field, may the account need a detail account?]
const FIELDS = [['loanPayableAccountId', true], ['interestExpenseAccountId', false], ['interestIncomeAccountId', false]] as const
type Field = (typeof FIELDS)[number][0]
const values = ref<Record<Field, number | string | null>>({ loanPayableAccountId: null, interestExpenseAccountId: null, interestIncomeAccountId: null })

const optionsFor = (anyDetail: boolean): ComboOption[] =>
    (settings.value?.accounts ?? []).filter((a) => anyDetail || !a.requiresDetail).map((a) => ({ value: a.id, label: `${a.code} ${a.name}` }))

function fill(s: InstallmentSettings) {
  settings.value = s
  for (const [f] of FIELDS) values.value[f] = s[f]
}

onMounted(async () => {
  try { fill(await api.get<InstallmentSettings>('/installments/settings')) } catch (e) { loadError.value = errorText.of(e) }
})

async function save() {
  formError.value = null
  errs.value = {}
  saving.value = true
  try {
    const body: Record<string, unknown> = {}
    for (const [f] of FIELDS) body[f] = values.value[f] === null ? null : Number(values.value[f])
    fill(await api.put<InstallmentSettings>('/installments/settings', body))
    notify.success(t('installments.settings.saved'))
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
      <NuxtLink to="/installments" class="text-sm text-indigo-700 hover:underline">{{ $t('installments.back') }}</NuxtLink>
      <h1 class="mt-1 text-2xl font-bold text-slate-900">{{ $t('installments.settings.title') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('installments.settings.subtitle') }}</p>
    </div>

    <ErrorToast v-if="loadError" :message="loadError" />
    <div v-if="!settings && !loadError" role="status" :aria-label="$t('common.loading')" class="space-y-5 rounded-xl bg-surface p-4 sm:p-5">
      <div v-for="n in 3" :key="n">
        <div class="mb-2 h-3.5 w-40 animate-pulse rounded bg-slate-200" />
        <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
        <div class="mt-1.5 h-3 w-3/4 animate-pulse rounded bg-slate-100" />
      </div>
      <div class="rounded-lg border border-slate-200 p-4"><div class="h-4 w-full animate-pulse rounded bg-slate-200" /><div class="mt-2 h-4 w-1/2 animate-pulse rounded bg-slate-200" /></div>
      <div class="flex justify-end"><div class="rounded-lg h-10.5 w-24 animate-pulse bg-slate-200" /></div>
    </div>

    <form v-if="settings" class="space-y-5 rounded-xl bg-surface p-4 sm:p-5" novalidate @submit.prevent="save">
      <ErrorToast v-if="formError" :message="formError" />
      <div v-for="[f, anyDetail] in FIELDS" :key="f">
        <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t(`installments.settings.${f}`) }}</label>
        <ComboBox v-model="values[f]" :options="optionsFor(anyDetail)" :invalid="!!errs[f]" :aria-label="$t(`installments.settings.${f}`)" :placeholder="$t('entries.form.searchAccount')" />
        <p v-if="errs[f]" class="mt-1 text-xs text-red-600">{{ errs[f] }}</p>
        <p v-else class="mt-1 text-xs text-slate-500">{{ $t(`installments.settings.${f}Hint`) }}</p>
      </div>
      <AppAlert :kind="settings.receivableAccountId === null ? 'warning' : 'info'">
        {{ $t('installments.settings.receivableNote') }} <AppAlertLink to="/invoices/settings">{{ $t('invoices.settings.title') }}</AppAlertLink>
      </AppAlert>
      <div v-if="canManage" class="flex justify-end"><AppButton type="submit" :loading="saving">{{ $t('common.save') }}</AppButton></div>
    </form>
  </div>
</template>