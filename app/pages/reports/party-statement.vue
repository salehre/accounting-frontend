<script setup lang="ts">
import type { PartyStatement, PartyStatementItem } from '~/types/parties'

const { t } = useI18n()
const api = useApi()
const route = useRoute()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('reports.partyStatement.name')) })

const ys = useReportYears()
const detailId = ref<number | null>(null)
const partyLabel = ref('')
const from = ref('')
const to = ref('')
const includeClosing = ref(false)

const report = ref<PartyStatement | null>(null)
const items = ref<PartyStatementItem[]>([])
const nextCursor = ref<string | null>(null)
const running = ref(false)
const moreLoading = ref(false)
const error = ref<string | null>(null)
const fieldErrs = ref<Record<string, string>>({})
let seq = 0
let lastQuery: Record<string, unknown> = {}
const exportQuery = ref<Record<string, unknown> | null>(null)

async function run() {
  error.value = null
  fieldErrs.value = {}
  if (!ys.yearId.value) { fieldErrs.value.fiscalYearId = ys.requiredMessage(); return }
  if (detailId.value === null) { fieldErrs.value.detailId = t('reports.partyStatement.personRequired'); return }
  if (from.value && to.value && from.value > to.value) { fieldErrs.value.to = t('reports.fromAfterTo'); return }

  const query: Record<string, unknown> = {
    fiscalYearId: ys.yearId.value,
    detailId: detailId.value,
    includeClosing: includeClosing.value ? 1 : 0,
    pageSize: 50,
  }
  if (from.value) query.from = from.value
  if (to.value) query.to = to.value

  const my = ++seq
  running.value = true
  try {
    const data = await api.get<PartyStatement>('/reports/party-statement', query)
    if (my !== seq) return
    lastQuery = query
    const { pageSize: _p, ...exportable } = query
    exportQuery.value = exportable
    report.value = data
    partyLabel.value = data.party.name
    items.value = data.items
    nextCursor.value = data.nextCursor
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

async function more() {
  if (!nextCursor.value || moreLoading.value) return
  const my = seq
  moreLoading.value = true
  try {
    const data = await api.get<PartyStatement>('/reports/party-statement', { ...lastQuery, cursor: nextCursor.value })
    if (my !== seq) return
    items.value = [...items.value, ...data.items]
    nextCursor.value = data.nextCursor
  } catch (e) {
    error.value = errorText.of(e)
  } finally {
    moreLoading.value = false
  }
}

onMounted(async () => {
  try {
    await ys.load()
    // opened from the parties report: ?detail=ID&year=ID&to=date
    const d = Number(route.query.detail)
    const y = String(route.query.year ?? '')
    if (y && ys.years.value.some((v) => String(v.id) === y)) ys.yearId.value = y
    if (typeof route.query.to === 'string') to.value = route.query.to
    if (d) { detailId.value = d; await run() }
  } catch (e) {
    error.value = errorText.of(e)
  }
})

/** a balance: positive = the person owes us, negative = we owe the person */
function bal(n: number): string { return n === 0 ? '—' : fmt.money(Math.abs(n)) }
function side(n: number): string { return n === 0 ? '' : n > 0 ? t('reports.parties.debtor') : t('reports.parties.creditor') }
const cell = (n: number) => (n ? fmt.money(n) : '—')
</script>

<template>
  <div class="mx-auto max-w-7xl space-y-4">
    <div>
      <NuxtLink to="/reports/parties" class="text-sm text-indigo-700 hover:underline">{{ $t('reports.partyStatement.back') }}</NuxtLink>
      <h1 class="mt-1 text-2xl font-bold text-slate-900">{{ $t('reports.partyStatement.name') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('reports.partyStatement.desc') }}</p>
    </div>

    <form class="space-y-4 rounded-xl bg-surface p-4 sm:p-5" novalidate @submit.prevent="run">
      <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <AppSelect v-model="ys.yearId.value" :label="$t('reports.year')" :options="ys.options.value" :error="fieldErrs.fiscalYearId" />
        <div class="md:col-span-1 lg:col-span-1">
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('reports.partyStatement.person') }}</label>
          <DetailPicker v-model="detailId" :initial-label="partyLabel" :invalid="!!fieldErrs.detailId" :aria-label="$t('reports.partyStatement.person')" :placeholder="$t('reports.partyStatement.searchPerson')" />
          <p v-if="fieldErrs.detailId" class="mt-1 text-xs text-red-600">{{ fieldErrs.detailId }}</p>
        </div>
        <DateInput v-model="from" :label="$t('reports.from')" :hint="$t('reports.emptyMeansYear')" :error="fieldErrs.from" />
        <DateInput v-model="to" :label="$t('reports.to')" :hint="$t('reports.emptyMeansYear')" :error="fieldErrs.to" />
      </div>
      <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-700">
        <label class="flex items-center gap-2"><input v-model="includeClosing" type="checkbox" class="size-4 rounded border-slate-300">{{ $t('reports.includeClosing') }}</label>
        <AppButton class="ms-auto" :loading="running" :disabled="ys.loading.value" @click="run">{{ $t('reports.show') }}</AppButton>
      </div>
    </form>

    <ErrorToast v-if="error" :message="error" />

    <div v-if="!report && running" aria-busy="true" class="space-y-4">
      <div class="flex justify-end"><div class="rounded-lg h-10.5 w-28 animate-pulse bg-slate-200" /></div>
      <div class="grid gap-3 rounded-xl bg-surface p-4 text-sm sm:grid-cols-4">
        <div class="sm:col-span-4"><div class="h-4 w-2/3 animate-pulse rounded bg-slate-200" /></div>
        <div><div class="h-3 w-16 animate-pulse rounded bg-slate-200" /><div class="mt-2 h-5 w-24 animate-pulse rounded bg-slate-200" /></div>
        <div><div class="h-3 w-16 animate-pulse rounded bg-slate-200" /><div class="mt-2 h-5 w-24 animate-pulse rounded bg-slate-200" /></div>
        <div><div class="h-3 w-16 animate-pulse rounded bg-slate-200" /><div class="mt-2 h-5 w-24 animate-pulse rounded bg-slate-200" /></div>
        <div><div class="h-3 w-16 animate-pulse rounded bg-slate-200" /><div class="mt-2 h-5 w-24 animate-pulse rounded bg-slate-200" /></div>
      </div>
      <div class="overflow-x-auto rounded-xl bg-surface">
        <table class="w-full text-sm min-w-225">
          <thead class="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th class="px-3 py-2.5 font-medium text-start">{{ $t('entries.date') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('entries.number') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.name') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('entries.description') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.debit') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.credit') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.ledger.balance') }}</th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="i in 6" :key="i" role="status" class="border-t border-slate-100">
            <td class="px-3 py-2"><div class="h-4 w-16 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-3 py-2"><div class="mx-auto h-4 w-8 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-3 py-2"><div class="flex flex-col items-center gap-1.5"><div class="h-4 w-32 animate-pulse rounded bg-slate-200" /><div class="h-3 w-10 animate-pulse rounded bg-slate-100" /></div></td>
            <td class="px-3 py-2"><div class="mx-auto h-4 w-44 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-3 py-2"><div class="mx-auto h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-3 py-2"><div class="mx-auto h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-3 py-2"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
          </tr>
          </tbody>
        </table>
      </div>
    </div>

    <template v-if="report">
      <div class="flex justify-end"><ExportButton path="/reports/party-statement/export" :query="exportQuery" /></div>
      <div class="grid gap-3 rounded-xl bg-surface p-4 text-sm sm:grid-cols-4">
        <div class="text-slate-600 sm:col-span-4">
          <b class="text-slate-900">{{ report.party.name }}</b> <span dir="ltr" class="text-slate-400">{{ report.party.code }}</span>
          — {{ report.fiscalYear.title }} — {{ $t('reports.period', { from: fmt.date(report.from), to: fmt.date(report.to) }) }}
        </div>
        <div><div class="text-xs text-slate-500">{{ $t('reports.ledger.opening') }}</div><b dir="ltr">{{ bal(report.openingBalance) }}</b> <span class="text-xs text-slate-500">{{ side(report.openingBalance) }}</span></div>
        <div><div class="text-xs text-slate-500">{{ $t('reports.debit') }}</div><b dir="ltr">{{ fmt.money(report.totals.periodDebit) }}</b></div>
        <div><div class="text-xs text-slate-500">{{ $t('reports.credit') }}</div><b dir="ltr">{{ fmt.money(report.totals.periodCredit) }}</b></div>
        <div><div class="text-xs text-slate-500">{{ $t('reports.ledger.closing') }}</div><b dir="ltr">{{ bal(report.totals.closingBalance) }}</b> <span class="text-xs text-slate-500">{{ side(report.totals.closingBalance) }}</span></div>
      </div>

      <div class="overflow-x-auto rounded-xl bg-surface" :class="running ? 'opacity-60' : ''">
        <table class="w-full min-w-225 text-sm">
          <thead class="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th class="px-3 py-2.5 text-start font-medium">{{ $t('entries.date') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('entries.number') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.name') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('entries.description') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.debit') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.credit') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('reports.ledger.balance') }}</th>
          </tr>
          </thead>
          <tbody>
          <tr class="bg-slate-50/60 text-slate-600">
            <td colspan="6" class="px-3 py-2">{{ $t('reports.ledger.opening') }}</td>
            <td class="px-3 py-2 tabular-nums" dir="ltr">{{ bal(report.openingBalance) }} <span class="text-xs">{{ side(report.openingBalance) }}</span></td>
          </tr>
          <tr v-if="items.length === 0"><td colspan="7" class="px-3 py-10 text-center text-slate-500">{{ $t('reports.empty') }}</td></tr>
          <tr v-for="r in items" :key="r.lineId" class="border-t border-slate-100 hover:bg-slate-50/60">
            <td class="whitespace-nowrap px-3 py-2 rtl:text-right" dir="ltr">{{ fmt.date(r.date) }}</td>
            <td class="px-3 py-2"><NuxtLink :to="`/entries/${r.entryId}`" class="text-indigo-700 hover:underline">{{ fmt.money(r.number) }}</NuxtLink></td>
            <td class="px-3 py-2 text-slate-600"><span class="text-slate-400" dir="ltr">{{ r.accountCode }}</span> {{ r.accountName }}</td>
            <td class="px-3 py-2">{{ r.lineDescription || r.entryDescription }}</td>
            <td class="px-3 py-2 tabular-nums" dir="ltr">{{ cell(r.debit) }}</td>
            <td class="px-3 py-2 tabular-nums" dir="ltr">{{ cell(r.credit) }}</td>
            <td class="px-3 py-2 tabular-nums" dir="ltr">{{ bal(r.balance) }} <span class="text-xs text-slate-500">{{ side(r.balance) }}</span></td>
          </tr>
          </tbody>
        </table>
        <div v-if="nextCursor" class="flex justify-end border-t border-slate-100 p-3">
          <AppButton variant="secondary" :loading="moreLoading" @click="more">{{ $t('reports.loadMore') }}</AppButton>
        </div>
      </div>
      <p class="text-xs text-slate-500">{{ $t('reports.partyStatement.note') }}</p>
    </template>
  </div>
</template>