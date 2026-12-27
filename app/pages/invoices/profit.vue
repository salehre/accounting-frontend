<script setup lang="ts">
import type { ProfitReport } from '~/types/invoices'

const { t, locale } = useI18n()
const api = useApi()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('invoices.profitReport.title')) })

const PAGE_SIZE = 50
const groupBy = ref<'product' | 'party'>('product')
const from = ref('')
const to = ref('')
const search = ref('')
const page = ref(1)
const report = ref<ProfitReport | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})
const exportQuery = ref<Record<string, unknown> | null>(null)
let shown: Record<string, unknown> = {}
let seq = 0

const qty = (v: string) => formatQty(v, locale.value)
const pct = (v: number | null) => (v === null ? '—' : `${fmt.money(v)}%`)

async function run(keepPage = false) {
  error.value = null
  errs.value = {}
  if (from.value && to.value && from.value > to.value) { errs.value.dateTo = t('reports.fromAfterTo'); return }
  if (!keepPage) {
    shown = { groupBy: groupBy.value }
    if (from.value) shown.dateFrom = from.value
    if (to.value) shown.dateTo = to.value
    const s = normalizeDigits(search.value.trim())
    if (s) shown.search = s
    page.value = 1
  }
  const mine = ++seq
  loading.value = true
  try {
    const data = await api.get<ProfitReport>('/invoice-reports/profit', { ...shown, page: page.value, pageSize: PAGE_SIZE })
    if (mine !== seq) return
    report.value = data
    exportQuery.value = { ...shown }
  } catch (e) {
    if (mine !== seq) return
    const err = toApiError(e)
    if (err.status === 422 && Object.keys(err.errors).length) {
      for (const [k, msgs] of Object.entries(err.errors)) errs.value[k] = errorText.text(msgs[0] ?? '')
    } else {
      error.value = errorText.of(e)
    }
  } finally {
    if (mine === seq) loading.value = false
  }
}

watch(page, () => { void run(true) })
watch(groupBy, () => { void run() })
onMounted(() => { void run() })
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-4">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{{ $t('invoices.profitReport.title') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('invoices.profitReport.subtitle') }}</p>
    </div>

    <form class="flex flex-wrap items-end gap-3 rounded-xl bg-surface p-4" novalidate @submit.prevent="run()">
      <div class="flex gap-2" role="group" :aria-label="$t('invoices.profitReport.groupBy')">
        <button v-for="g in (['product', 'party'] as const)" :key="g" type="button" class="rounded-lg border px-4 py-2 text-sm transition"
                :class="groupBy === g ? 'border-indigo-600 bg-indigo-50 font-medium text-indigo-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'"
                :aria-pressed="groupBy === g" @click="groupBy = g">{{ $t(`invoices.profitReport.by.${g}`) }}</button>
      </div>
      <div class="w-44"><DateInput v-model="from" :label="$t('reports.from')" :error="errs.dateFrom" /></div>
      <div class="w-44"><DateInput v-model="to" :label="$t('reports.to')" :error="errs.dateTo" /></div>
      <div class="min-w-48 flex-1 sm:max-w-xs"><AppInput v-model="search" :label="$t('invoices.profitReport.search')" /></div>
      <AppButton type="submit" :loading="loading">{{ $t('reports.show') }}</AppButton>
    </form>

    <ErrorToast v-if="error" :message="error" />

    <div v-if="loading && !report" aria-busy="true" class="space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="mt-1 h-3 w-96 max-w-full animate-pulse rounded bg-slate-100" />
        <div class="flex gap-2"><div class="rounded-lg h-10.5 w-24 animate-pulse bg-slate-200" /><div class="rounded-lg h-10.5 w-24 animate-pulse bg-slate-200" /></div>
      </div>
      <div class="grid gap-3 sm:grid-cols-4" role="status" :aria-label="$t('common.loading')">
        <div v-for="n in 4" :key="n" class="rounded-xl bg-surface p-4">
          <div class="h-3 w-24 animate-pulse rounded bg-slate-200" />
          <div class="mt-2.5 h-6 w-32 animate-pulse rounded bg-slate-200" />
        </div>
      </div>
      <div class="overflow-x-auto rounded-xl bg-surface">
        <table class="w-full text-sm min-w-180">
          <thead class="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th class="px-4 py-3 font-medium text-start">{{ $t(`invoices.profitReport.by.${groupBy}`) }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.profitReport.qtySold') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.profitReport.qtyReturned') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.profitReport.sales') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.profitReport.cost') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.profitReport.profit') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.profitReport.margin') }}</th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="i in 5" :key="i" role="status" class="border-t border-slate-100">
            <td class="px-4 py-2.5"><div class="flex flex-col items-start gap-1.5"><div class="h-4 w-36 animate-pulse rounded bg-slate-200" /><div class="h-3 w-12 animate-pulse rounded bg-slate-100" /></div></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-10 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-8 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-10 animate-pulse rounded bg-slate-200" /></td>
          </tr>
          </tbody>
        </table>
      </div>
    </div>

    <template v-if="report">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <p class="text-xs text-slate-500">{{ $t('invoices.profitReport.note') }}</p>
        <InvoiceExportButtons path="/invoice-reports/profit/export" :query="exportQuery ?? {}" />
      </div>

      <div class="grid gap-3 sm:grid-cols-4">
        <div class="rounded-xl bg-surface p-4"><div class="text-xs text-slate-500">{{ $t('invoices.profitReport.sales') }}</div><div class="mt-1 text-lg font-bold tabular-nums" dir="ltr">{{ fmt.money(report.totals.sales) }}</div></div>
        <div class="rounded-xl bg-surface p-4"><div class="text-xs text-slate-500">{{ $t('invoices.profitReport.cost') }}</div><div class="mt-1 text-lg font-bold tabular-nums" dir="ltr">{{ fmt.money(report.totals.cost) }}</div></div>
        <div class="rounded-xl p-4" :class="report.totals.profit < 0 ? 'bg-red-50' : 'bg-emerald-50'"><div class="text-xs text-slate-500">{{ $t('invoices.profitReport.profit') }}</div><div class="mt-1 text-lg font-bold tabular-nums" :class="report.totals.profit < 0 ? 'text-red-700' : 'text-emerald-800'" dir="ltr">{{ fmt.money(report.totals.profit) }}</div></div>
        <div class="rounded-xl bg-surface p-4"><div class="text-xs text-slate-500">{{ $t('invoices.profitReport.margin') }}</div><div class="mt-1 text-lg font-bold tabular-nums" dir="ltr">{{ pct(report.totals.margin) }}</div></div>
      </div>

      <div class="overflow-x-auto rounded-xl bg-surface">
        <table class="w-full min-w-180 text-sm">
          <thead class="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th class="px-4 py-3 text-start font-medium">{{ $t(`invoices.profitReport.by.${report.groupBy}`) }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.profitReport.qtySold') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.profitReport.qtyReturned') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.profitReport.sales') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.profitReport.cost') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.profitReport.profit') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.profitReport.margin') }}</th>
          </tr>
          </thead>
          <tbody>
          <tr v-if="report.items.length === 0"><td colspan="7" class="px-4 py-10 text-center text-slate-500">{{ $t('invoices.profitReport.empty') }}</td></tr>
          <tr v-for="r in report.items" :key="r.id" class="border-t border-slate-100 hover:bg-slate-50/60">
            <td class="px-4 py-2.5">{{ r.name }} <span class="text-xs text-slate-400" dir="ltr">{{ r.code }}</span></td>
            <td class="px-4 py-2.5 text-center tabular-nums"><span dir="ltr">{{ qty(r.qtySold) }}</span> <span v-if="r.unit" class="text-xs text-slate-500">{{ r.unit }}</span></td>
            <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ Number(r.qtyReturned) ? qty(r.qtyReturned) : '—' }}</td>
            <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ fmt.money(r.sales) }}</td>
            <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ fmt.money(r.cost) }}</td>
            <td class="px-4 py-2.5 text-center font-medium tabular-nums" :class="r.profit < 0 ? 'text-red-700' : 'text-emerald-800'" dir="ltr">{{ fmt.money(r.profit) }}</td>
            <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ pct(r.margin) }}</td>
          </tr>
          </tbody>
        </table>
      </div>

      <AppPagination v-if="report.total > PAGE_SIZE" v-model:page="page" :page-size="PAGE_SIZE" :total="report.total" />
    </template>
  </div>
</template>