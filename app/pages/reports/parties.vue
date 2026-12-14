<script setup lang="ts">
import { DETAIL_KINDS } from '~/types/api'
import type { PartiesReport } from '~/types/parties'

const { t } = useI18n()
const api = useApi()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('reports.parties.name')) })

const PAGE_SIZE = 50
const ys = useReportYears()
const to = ref('')
const kind = ref('')
const side = ref('')
const search = ref('')
const includeClosing = ref(false)

const report = ref<PartiesReport | null>(null)
const page = ref(1)
const running = ref(false)
const error = ref<string | null>(null)
const fieldErrs = ref<Record<string, string>>({})
let seq = 0
// the filters of the report on the screen: a click on another page uses these, not the edited ones
let shown: Record<string, unknown> = {}
const exportQuery = ref<Record<string, unknown> | null>(null)

const kindOptions = computed(() => [
  { value: '', label: t('reports.parties.kindPeople') },
  ...DETAIL_KINDS.map((k) => ({ value: k, label: t(`detail.kind.${k}`) })),
])
const sideOptions = computed(() => [
  { value: '', label: t('reports.parties.sideAll') },
  { value: 'debtor', label: t('reports.parties.debtors') },
  { value: 'creditor', label: t('reports.parties.creditors') },
])

async function run(keepPage = false) {
  error.value = null
  fieldErrs.value = {}
  if (!ys.yearId.value) { fieldErrs.value.fiscalYearId = ys.requiredMessage(); return }
  if (!keepPage) {
    shown = { fiscalYearId: ys.yearId.value, includeClosing: includeClosing.value ? 1 : 0 }
    if (to.value) shown.to = to.value
    if (kind.value) shown.kind = kind.value
    if (side.value) shown.side = side.value
    const q = normalizeDigits(search.value.trim())
    if (q) shown.search = q
    page.value = 1
  }
  const my = ++seq
  running.value = true
  try {
    const data = await api.get<PartiesReport>('/reports/parties', { ...shown, page: page.value, pageSize: PAGE_SIZE })
    if (my !== seq) return
    report.value = data
    exportQuery.value = { ...shown }
  } catch (e) {
    if (my !== seq) return
    const err = toApiError(e)
    if (err.status === 422 && Object.keys(err.errors).length) {
      for (const [k, msgs] of Object.entries(err.errors)) fieldErrs.value[k] = errorText.text(msgs[0] ?? '')
    } else {
      error.value = errorText.of(e)
    }
  } finally {
    if (my === seq) running.value = false
  }
}

watch(page, () => { void run(true) })

onMounted(async () => {
  try {
    await ys.load()
    await run()
  } catch (e) {
    error.value = errorText.of(e)
  }
})

function statementLink(id: number): string {
  const q = new URLSearchParams({ detail: String(id), year: String(report.value?.fiscalYear.id ?? ys.yearId.value) })
  if (shown.to) q.set('to', String(shown.to))
  return `/reports/party-statement?${q.toString()}`
}
const cell = (n: number) => (n ? fmt.money(n) : '—')
</script>

<template>
  <div class="mx-auto max-w-7xl space-y-4">
    <div>
      <span class="text-sm text-slate-500">{{ $t('menu.reports') }}</span>
      <h1 class="mt-1 text-2xl font-bold text-slate-900">{{ $t('reports.parties.name') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('reports.parties.desc') }}</p>
    </div>

    <form class="space-y-4 rounded-xl bg-surface p-4 sm:p-5" novalidate @submit.prevent="run()">
      <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <AppSelect v-model="ys.yearId.value" :label="$t('reports.year')" :options="ys.options.value" :error="fieldErrs.fiscalYearId" />
        <DateInput v-model="to" :label="$t('reports.parties.asOf')" :hint="$t('reports.parties.asOfHint')" :error="fieldErrs.to" />
        <AppSelect v-model="kind" :label="$t('detail.kindLabel')" :options="kindOptions" :error="fieldErrs.kind" />
        <AppSelect v-model="side" :label="$t('reports.parties.side')" :options="sideOptions" :error="fieldErrs.side" />
        <div class="md:col-span-2">
          <AppInput v-model="search" :label="$t('reports.parties.searchLabel')" :placeholder="$t('reports.parties.searchHint')" :error="fieldErrs.search" />
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-700">
        <label class="flex items-center gap-2"><input v-model="includeClosing" type="checkbox" class="size-4 rounded border-slate-300">{{ $t('reports.includeClosing') }}</label>
        <AppButton class="ms-auto" :loading="running" :disabled="ys.loading.value" @click="run()">{{ $t('reports.show') }}</AppButton>
      </div>
    </form>

    <ErrorToast v-if="error" :message="error" />

    <!-- skeleton while the first report loads -->
    <div v-if="!report && running" role="status" class="space-y-3">
      <div class="grid gap-3 sm:grid-cols-3">
        <div v-for="i in 3" :key="i" class="h-20 animate-pulse rounded-xl bg-slate-200/70" />
      </div>
      <div class="space-y-2 rounded-xl bg-surface p-4">
        <div v-for="i in 6" :key="i" class="h-8 animate-pulse rounded bg-slate-100" />
      </div>
    </div>

    <template v-if="report">
      <div class="flex justify-end"><ExportButton path="/reports/parties/export" :query="exportQuery" /></div>
      <div class="grid gap-3 sm:grid-cols-3">
        <div class="rounded-xl bg-surface p-4">
          <div class="text-xs text-slate-500">{{ $t('reports.parties.totalDebtors') }}</div>
          <div class="mt-1 text-lg font-bold tabular-nums" dir="ltr">{{ fmt.money(report.totals.debtors) }}</div>
          <div class="mt-0.5 text-xs text-slate-500">{{ $t('reports.parties.persons', { n: fmt.money(report.totals.debtorCount) }) }}</div>
        </div>
        <div class="rounded-xl bg-surface p-4">
          <div class="text-xs text-slate-500">{{ $t('reports.parties.totalCreditors') }}</div>
          <div class="mt-1 text-lg font-bold tabular-nums" dir="ltr">{{ fmt.money(report.totals.creditors) }}</div>
          <div class="mt-0.5 text-xs text-slate-500">{{ $t('reports.parties.persons', { n: fmt.money(report.totals.creditorCount) }) }}</div>
        </div>
        <div class="rounded-xl bg-surface p-4">
          <div class="text-xs text-slate-500">{{ $t('reports.parties.net') }}</div>
          <div class="mt-1 text-lg font-bold tabular-nums" dir="ltr">{{ fmt.money(Math.abs(report.totals.net)) }}</div>
          <div class="mt-0.5 text-xs text-slate-500">
            {{ report.totals.net === 0 ? '' : report.totals.net > 0 ? $t('reports.parties.netDebtor') : $t('reports.parties.netCreditor') }}
          </div>
        </div>
      </div>

      <p class="text-sm text-slate-600">
        {{ report.fiscalYear.title }} — {{ $t('reports.parties.upTo', { date: fmt.date(report.to) }) }}
        — {{ $t('reports.rowsCount', { n: fmt.money(report.total) }) }}
      </p>

      <div class="overflow-x-auto rounded-xl bg-surface" :class="running ? 'opacity-60' : ''">
        <table class="w-full min-w-200 text-sm">
          <thead class="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th class="px-3 py-2.5 text-start font-medium">{{ $t('reports.parties.person') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.code') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('detail.kindLabel') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.debit') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.credit') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.parties.balance') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.parties.statement') }}</th>
          </tr>
          </thead>
          <tbody>
          <tr v-if="report.items.length === 0"><td colspan="7" class="px-3 py-10 text-center text-slate-500">{{ $t('reports.parties.empty') }}</td></tr>
          <tr v-for="r in report.items" :key="r.detailId" class="border-t border-slate-100 hover:bg-slate-50/60">
            <td class="px-3 py-2"><NuxtLink :to="statementLink(r.detailId)" class="text-indigo-700 hover:underline">{{ r.name }}</NuxtLink></td>
            <td class="px-3 py-2 text-slate-500" dir="ltr">{{ r.code }}</td>
            <td class="px-3 py-2 text-slate-600">{{ $t(`detail.kind.${r.kind}`) }}</td>
            <td class="px-3 py-2 tabular-nums" dir="ltr">{{ cell(r.debit) }}</td>
            <td class="px-3 py-2 tabular-nums" dir="ltr">{{ cell(r.credit) }}</td>
            <td class="px-3 py-2">
              <div class="flex flex-col items-center gap-1">
                <b class="tabular-nums" dir="ltr">{{ fmt.money(Math.abs(r.balance)) }}</b>
                <span class="rounded px-1.5 py-0.5 text-[11px] whitespace-nowrap" :class="r.balance > 0 ? 'bg-amber-50 text-amber-800' : 'bg-sky-50 text-sky-800'">
                  {{ r.balance > 0 ? $t('reports.parties.debtor') : $t('reports.parties.creditor') }}
                </span>
              </div>
            </td>
            <td class="px-3 py-2"><NuxtLink :to="statementLink(r.detailId)" class="text-indigo-700 hover:underline">{{ $t('reports.parties.open') }}</NuxtLink></td>
          </tr>
          </tbody>
        </table>
      </div>
      <AppPagination v-if="report.total > PAGE_SIZE" v-model:page="page" :page-size="PAGE_SIZE" :total="report.total" />
      <p class="text-xs text-slate-500">{{ $t('reports.parties.note') }}</p>
    </template>
  </div>
</template>