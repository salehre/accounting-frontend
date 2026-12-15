<script setup lang="ts">
import type { DashboardSnapshot } from '~/types/dashboard'

const emit = defineEmits<{ loaded: [snapshot: DashboardSnapshot | null] }>()

const { t, locale } = useI18n()
const api = useApi()
const session = useSessionStore()
const fmt = useFormat()

const data = ref<DashboardSnapshot | null>(null)
const loading = ref(true)
const failed = ref(false)

const canPickAccounts = computed(() => session.hasFeature('treasury.vouchers') && session.can('treasury.read'))

/** First and last day of the current month: Jalali months for Persian, ordinary months for the other languages. */
function monthRange(): { from: string; to: string } {
  const now = new Date()
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  const shift = (iso: string, days: number) => new Date(Date.parse(iso + 'T00:00:00Z') + days * 86_400_000).toISOString().slice(0, 10)
  if (locale.value === 'fa') {
    const j = isoToJalali(today)
    if (j) {
      const from = jalaliToIso(j.jy, j.jm, 1)
      const next = j.jm === 12 ? jalaliToIso(j.jy + 1, 1, 1) : jalaliToIso(j.jy, j.jm + 1, 1)
      if (from && next) return { from, to: shift(next, -1) }
    }
  }
  const y = Number(today.slice(0, 4)); const m = Number(today.slice(5, 7))
  const first = `${today.slice(0, 8)}01`
  const nextFirst = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
  return { from: first, to: shift(nextFirst, -1) }
}

async function load() {
  loading.value = true
  failed.value = false
  try {
    const r = monthRange()
    data.value = await api.get<DashboardSnapshot>('/dashboard/snapshot', { monthFrom: r.from, monthTo: r.to })
  } catch {
    failed.value = true
    data.value = null
  } finally {
    loading.value = false
    emit('loaded', data.value)
  }
}
onMounted(() => { void load() })

const profitText = computed(() => (data.value?.month && data.value.month.profit < 0 ? 'text-red-700' : 'text-emerald-700'))
</script>

<template>
  <section aria-labelledby="snap-h">
    <h2 id="snap-h" class="mb-3 text-sm font-semibold text-slate-900">{{ $t('dashboard.snapshot.title') }}</h2>

    <div v-if="loading" role="status" class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div v-for="i in 4" :key="i" class="h-28 animate-pulse rounded-xl bg-slate-100" />
    </div>

    <div v-else-if="failed" class="rounded-xl bg-surface p-4 text-sm text-slate-600">
      {{ $t('dashboard.snapshot.failed') }}
      <button type="button" class="ms-2 text-indigo-700 hover:underline" @click="load">{{ $t('common.retry') }}</button>
    </div>

    <p v-else-if="data && !data.fiscalYear" class="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">{{ $t('dashboard.snapshot.noYear') }}</p>

    <div v-else-if="data" class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <!-- cash and banks -->
      <div class="rounded-xl bg-surface p-4">
        <div class="text-xs text-slate-500">{{ $t('dashboard.snapshot.cash') }}</div>
        <template v-if="data.cash">
          <div class="mt-1 text-xl font-bold tabular-nums text-slate-900" dir="ltr">{{ fmt.money(data.cash.balance) }}</div>
          <div class="mt-1 text-xs text-slate-500">{{ $t('dashboard.snapshot.cashHint') }}</div>
        </template>
        <template v-else>
          <div class="mt-1 text-sm text-slate-600">{{ $t('dashboard.snapshot.cashNotSet') }}</div>
          <NuxtLink v-if="canPickAccounts" to="/treasury/vouchers/accounts" class="mt-1 inline-block text-xs text-indigo-700 hover:underline">{{ $t('dashboard.snapshot.setAccounts') }}</NuxtLink>
        </template>
      </div>

      <!-- who owes us / whom we owe -->
      <template v-if="data.parties">
        <div class="rounded-xl bg-surface p-4">
          <div class="text-xs text-slate-500">{{ $t('dashboard.snapshot.receivable') }}</div>
          <div class="mt-1 text-xl font-bold tabular-nums text-slate-900" dir="ltr">{{ fmt.money(data.parties.receivable) }}</div>
          <NuxtLink to="/reports/parties" class="mt-1 inline-block text-xs text-indigo-700 hover:underline">{{ $t('dashboard.snapshot.receivableHint') }}</NuxtLink>
        </div>
        <div class="rounded-xl bg-surface p-4">
          <div class="text-xs text-slate-500">{{ $t('dashboard.snapshot.payable') }}</div>
          <div class="mt-1 text-xl font-bold tabular-nums text-slate-900" dir="ltr">{{ fmt.money(data.parties.payable) }}</div>
          <NuxtLink to="/reports/parties" class="mt-1 inline-block text-xs text-indigo-700 hover:underline">{{ $t('dashboard.snapshot.payableHint') }}</NuxtLink>
        </div>
      </template>

      <!-- this month -->
      <div v-if="data.month" class="rounded-xl bg-surface p-4">
        <div class="text-xs text-slate-500">{{ $t('dashboard.snapshot.month') }}</div>
        <div class="mt-1 text-xl font-bold tabular-nums" :class="profitText" dir="ltr">{{ fmt.money(data.month.profit) }}</div>
        <div class="mt-1 text-xs text-slate-500">{{ data.month.profit < 0 ? $t('dashboard.snapshot.loss') : $t('dashboard.snapshot.profit') }}</div>
        <div class="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
          <span>{{ $t('dashboard.snapshot.income') }}: <span class="tabular-nums" dir="ltr">{{ fmt.money(data.month.income) }}</span></span>
          <span>{{ $t('dashboard.snapshot.expense') }}: <span class="tabular-nums" dir="ltr">{{ fmt.money(data.month.expense) }}</span></span>
        </div>
      </div>
    </div>
  </section>
</template>