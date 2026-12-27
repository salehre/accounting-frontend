<script setup lang="ts">
import type { VatReport, VatPart } from '~/types/invoices'

const { t, locale } = useI18n()
const api = useApi()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('invoices.vatReport.title')) })

const from = ref('')
const to = ref('')
const report = ref<VatReport | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})
const exportQuery = ref<Record<string, unknown> | null>(null)
let seq = 0

const isoToday = () => { const n = new Date(); return new Date(n.getTime() - n.getTimezoneOffset() * 60000).toISOString().slice(0, 10) }
const shift = (iso: string, days: number) => new Date(Date.parse(iso + 'T00:00:00Z') + days * 86_400_000).toISOString().slice(0, 10)

/** The three-month period (a season in the Persian calendar, a quarter in the others) that is `back` periods before today's. */
function season(back: number): { from: string; to: string } {
  const today = isoToday()
  if (locale.value === 'fa') {
    const j = isoToJalali(today)
    if (j) {
      let idx = Math.floor((j.jm - 1) / 3) - back
      let y = j.jy
      while (idx < 0) { idx += 4; y -= 1 }
      const start = jalaliToIso(y, idx * 3 + 1, 1)
      const next = idx === 3 ? jalaliToIso(y + 1, 1, 1) : jalaliToIso(y, (idx + 1) * 3 + 1, 1)
      if (start && next) return { from: start, to: shift(next, -1) }
    }
  }
  let y = Number(today.slice(0, 4))
  let idx = Math.floor((Number(today.slice(5, 7)) - 1) / 3) - back
  while (idx < 0) { idx += 4; y -= 1 }
  const start = `${y}-${String(idx * 3 + 1).padStart(2, '0')}-01`
  const next = idx === 3 ? `${y + 1}-01-01` : `${y}-${String((idx + 1) * 3 + 1).padStart(2, '0')}-01`
  return { from: start, to: shift(next, -1) }
}

function pick(back: number) {
  const s = season(back)
  from.value = s.from
  to.value = s.to
  void run()
}

async function run() {
  error.value = null
  errs.value = {}
  if (from.value && to.value && from.value > to.value) { errs.value.dateTo = t('reports.fromAfterTo'); return }
  const q: Record<string, unknown> = {}
  if (from.value) q.dateFrom = from.value
  if (to.value) q.dateTo = to.value
  const mine = ++seq
  loading.value = true
  try {
    const data = await api.get<VatReport>('/invoice-reports/vat', q)
    if (mine !== seq) return
    report.value = data
    exportQuery.value = q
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

onMounted(() => pick(0)) // the tax return is made per season: start with the current one

const num = (n: number) => n.toLocaleString(locale.value === 'fa' ? 'fa-IR' : 'en-US')
const rate = (r: number) => `${num(r)}%`
const parts = computed<Array<{ key: 'sales' | 'purchases'; data: VatPart }>>(() => (report.value ? [
  { key: 'sales', data: report.value.sales },
  { key: 'purchases', data: report.value.purchases },
] : []))
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-4">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{{ $t('invoices.vatReport.title') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('invoices.vatReport.subtitle') }}</p>
    </div>

    <form class="flex flex-wrap items-end gap-3 rounded-xl bg-surface p-4" novalidate @submit.prevent="run()">
      <div class="flex gap-2" role="group" :aria-label="$t('invoices.vatReport.quick')">
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50" @click="pick(0)">{{ $t('invoices.vatReport.thisSeason') }}</button>
        <button type="button" class="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50" @click="pick(1)">{{ $t('invoices.vatReport.lastSeason') }}</button>
      </div>
      <div class="w-44"><DateInput v-model="from" :label="$t('reports.from')" :error="errs.dateFrom" /></div>
      <div class="w-44"><DateInput v-model="to" :label="$t('reports.to')" :error="errs.dateTo" /></div>
      <AppButton type="submit" :loading="loading">{{ $t('reports.show') }}</AppButton>
    </form>

    <ErrorToast v-if="error" :message="error" />

    <div v-if="loading && !report" aria-busy="true" class="space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="mt-1 h-3 w-96 max-w-full animate-pulse rounded bg-slate-100" />
        <div class="flex gap-2"><div class="rounded-lg h-10.5 w-24 animate-pulse bg-slate-200" /><div class="rounded-lg h-10.5 w-24 animate-pulse bg-slate-200" /></div>
      </div>
      <div class="grid gap-3 sm:grid-cols-3" role="status" :aria-label="$t('common.loading')">
        <div v-for="n in 3" :key="n" class="rounded-xl bg-surface p-4">
          <div class="h-3 w-24 animate-pulse rounded bg-slate-200" />
          <div class="mt-2.5 h-6 w-32 animate-pulse rounded bg-slate-200" />
          <div class="mt-2 h-3 w-20 animate-pulse rounded bg-slate-100" />
        </div>
      </div>
      <section v-for="n in 2" :key="n" class="rounded-xl bg-surface">
        <div class="border-b border-slate-100 px-4 py-3"><div class="h-5 w-48 animate-pulse rounded bg-slate-200" /></div>
        <div class="overflow-x-auto">
          <table class="w-full text-sm min-w-120">
            <thead class="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th class="px-4 py-3 font-medium text-start">{{ $t('invoices.vatReport.what') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('invoices.vatReport.count') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('invoices.vatReport.base') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('invoices.vatReport.tax') }}</th>
            </tr>
            </thead>
            <tbody>
            <tr v-for="i in 3" :key="i" role="status" class="border-t border-slate-100">
              <td class="px-4 py-2.5"><div class="h-4 w-32 animate-pulse rounded bg-slate-200" /></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-8 animate-pulse rounded bg-slate-200" /></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
            </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <template v-if="report">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <p class="text-xs text-slate-500">{{ $t('invoices.vatReport.note') }}</p>
        <InvoiceExportButtons path="/invoice-reports/vat/export" :query="exportQuery ?? {}" />
      </div>

      <div class="grid gap-3 sm:grid-cols-3">
        <div class="rounded-xl bg-surface p-4"><div class="text-xs text-slate-500">{{ $t('invoices.vatReport.collected') }}</div><div class="mt-1 text-lg font-bold tabular-nums" dir="ltr">{{ fmt.money(report.sales.net.vat) }}</div></div>
        <div class="rounded-xl bg-surface p-4"><div class="text-xs text-slate-500">{{ $t('invoices.vatReport.paid') }}</div><div class="mt-1 text-lg font-bold tabular-nums" dir="ltr">{{ fmt.money(report.purchases.net.vat) }}</div></div>
        <div class="rounded-xl p-4" :class="report.payable > 0 ? 'bg-amber-50' : 'bg-emerald-50'">
          <div class="text-xs text-slate-500">{{ report.payable >= 0 ? $t('invoices.vatReport.payable') : $t('invoices.vatReport.credit') }}</div>
          <div class="mt-1 text-lg font-bold tabular-nums" :class="report.payable > 0 ? 'text-amber-800' : 'text-emerald-800'" dir="ltr">{{ fmt.money(Math.abs(report.payable)) }}</div>
          <div class="mt-1 text-xs text-slate-500">{{ report.payable >= 0 ? $t('invoices.vatReport.payableHint') : $t('invoices.vatReport.creditHint') }}</div>
        </div>
      </div>

      <section v-for="p in parts" :key="p.key" class="rounded-xl bg-surface">
        <h2 class="border-b border-slate-100 px-4 py-3 font-semibold text-slate-900">{{ $t(`invoices.vatReport.${p.key}`) }}</h2>
        <div class="overflow-x-auto">
          <table class="w-full min-w-120 text-sm">
            <thead class="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th class="px-4 py-3 text-start font-medium">{{ $t('invoices.vatReport.what') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('invoices.vatReport.count') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('invoices.vatReport.base') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('invoices.vatReport.tax') }}</th>
            </tr>
            </thead>
            <tbody>
            <tr class="border-t border-slate-100">
              <td class="px-4 py-2.5">{{ $t('invoices.vatReport.invoices') }}</td>
              <td class="px-4 py-2.5 text-center tabular-nums">{{ num(p.data.invoices.count) }}</td>
              <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ fmt.money(p.data.invoices.base) }}</td>
              <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ fmt.money(p.data.invoices.vat) }}</td>
            </tr>
            <tr class="border-t border-slate-100">
              <td class="px-4 py-2.5">{{ $t('invoices.vatReport.returns') }}</td>
              <td class="px-4 py-2.5 text-center tabular-nums">{{ num(p.data.returns.count) }}</td>
              <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ p.data.returns.base ? '-' : '' }}{{ fmt.money(p.data.returns.base) }}</td>
              <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ p.data.returns.vat ? '-' : '' }}{{ fmt.money(p.data.returns.vat) }}</td>
            </tr>
            <tr v-for="x in p.data.byRate" :key="x.rate" class="border-t border-slate-100 text-slate-600">
              <td class="px-4 py-2.5 ps-8 text-xs">{{ $t('invoices.vatReport.atRate', { rate: rate(x.rate) }) }}</td>
              <td class="px-4 py-2.5" />
              <td class="px-4 py-2.5 text-center text-xs tabular-nums" dir="ltr">{{ fmt.money(x.base) }}</td>
              <td class="px-4 py-2.5 text-center text-xs tabular-nums" dir="ltr">{{ fmt.money(x.vat) }}</td>
            </tr>
            </tbody>
            <tfoot>
            <tr class="border-t-2 border-slate-200 bg-slate-50 font-semibold">
              <td class="px-4 py-3">{{ $t('invoices.vatReport.net') }}</td>
              <td class="px-4 py-3" />
              <td class="px-4 py-3 text-center tabular-nums" dir="ltr">{{ fmt.money(p.data.net.base) }}</td>
              <td class="px-4 py-3 text-center tabular-nums" dir="ltr">{{ fmt.money(p.data.net.vat) }}</td>
            </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>