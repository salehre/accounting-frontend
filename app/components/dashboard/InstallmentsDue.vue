<script setup lang="ts">
import type { InstallmentList, InstallmentPlan } from '~/types/installments'

const ROWS = 5
const api = useApi()
const fmt = useFormat()
const { t } = useI18n()

const data = ref<InstallmentList | null>(null)
const failed = ref(false)

const localIso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const todayLocal = localIso(new Date())
const daysTo = (iso: string) => Math.round((Date.parse(iso.slice(0, 10) + 'T00:00:00Z') - Date.parse(todayLocal + 'T00:00:00Z')) / 86_400_000)

async function load() {
  failed.value = false
  try {
    data.value = await api.get<InstallmentList>('/installments', { status: 'active', sort: 'due', page: 1, pageSize: ROWS })
  } catch { failed.value = true }
}
onMounted(() => { void load() })

const when = (p: InstallmentPlan) => {
  const n = daysTo(p.nextDue ?? todayLocal)
  if (n < 0) return { text: t('dashboard.due.late', { n: fmt.money(-n) }), cls: 'text-red-700' }
  if (n === 0) return { text: t('dashboard.due.today'), cls: 'text-amber-700' }
  return { text: t('dashboard.due.in', { n: fmt.money(n) }), cls: n <= 7 ? 'text-amber-700' : 'text-slate-500' }
}
const hasAny = computed(() => !!data.value && (data.value.total > 0))
</script>

<template>
  <section class="rounded-xl bg-surface p-5">
    <div class="flex items-center justify-between gap-3">
      <h2 class="text-sm font-semibold text-slate-900">{{ $t('dashboard.installments.title') }}</h2>
      <NuxtLink to="/installments" class="text-xs text-indigo-700 hover:underline">{{ $t('dashboard.due.all') }}</NuxtLink>
    </div>
    <div v-if="data === null && !failed" role="status" aria-busy="true" :aria-label="$t('common.loading')" class="animate-pulse mt-4 space-y-3">
      <div v-for="n in 3" :key="n" class="flex items-center gap-3 border-t border-slate-100 pt-3">
        <div class="h-4 rounded bg-slate-200" style="width: 6rem" />
        <div class="h-4 flex-1 rounded bg-slate-200" />
        <div class="h-4 rounded bg-slate-200" style="width: 5rem" />
      </div>
    </div>
    <p v-else-if="failed" class="mt-4 text-sm text-slate-500">{{ $t('dashboard.due.failed') }} <button class="text-indigo-700 hover:underline" @click="load">{{ $t('common.retry') }}</button></p>
    <template v-else-if="data">
      <p v-if="!hasAny" class="mt-4 text-sm text-slate-600">{{ $t('dashboard.installments.empty') }}</p>
      <template v-else>
        <div class="mt-4 grid grid-cols-2 gap-3 text-center">
          <div v-for="k in (['loan', 'sale'] as const)" :key="k" class="rounded-lg p-3" :class="data.summary[k].overdueCount ? 'bg-red-50' : 'bg-slate-50'">
            <div class="text-xs text-slate-500">{{ $t(`dashboard.installments.${k}`) }}</div>
            <div class="mt-1 text-lg font-bold tabular-nums" :class="data.summary[k].overdueCount ? 'text-red-700' : 'text-slate-700'" dir="ltr">{{ fmt.money(data.summary[k].overdueAmount) }}</div>
            <div class="text-xs text-slate-500">{{ $t('dashboard.installments.overdueOf', { n: fmt.money(data.summary[k].overdueCount) }) }}</div>
            <div class="mt-1 text-xs tabular-nums text-slate-500" dir="ltr">{{ $t('dashboard.installments.soon') }}: {{ fmt.money(data.summary[k].soonAmount) }}</div>
          </div>
        </div>
        <ul class="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-sm">
          <li v-for="p in data.items" :key="p.id">
            <NuxtLink :to="`/installments/${p.id}`" class="flex items-center gap-3 py-2.5 hover:bg-slate-50">
              <div class="w-28 shrink-0">
                <div dir="auto">{{ p.nextDue ? fmt.date(p.nextDue) : '' }}</div>
                <div class="text-xs" :class="when(p).cls">{{ when(p).text }}</div>
              </div>
              <div class="min-w-0 flex-1">
                <div class="truncate">{{ p.title }}</div>
                <div class="truncate text-xs text-slate-500">{{ p.partyName ?? '' }}<template v-if="p.partyName"> · </template>{{ $t('installments.progress', { paid: fmt.money(p.paidCount), count: fmt.money(p.count) }) }}</div>
              </div>
              <div class="flex shrink-0 flex-col items-end gap-1">
                <span class="tabular-nums" dir="ltr">{{ fmt.money(p.nextAmount ?? 0) }}</span>
                <span class="rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap" :class="p.kind === 'sale' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'">{{ $t(`installments.kind.${p.kind}`) }}</span>
              </div>
            </NuxtLink>
          </li>
        </ul>
        <NuxtLink v-if="data.total > data.items.length" to="/installments" class="mt-3 inline-block text-xs text-indigo-700 hover:underline">{{ $t('dashboard.due.more', { n: fmt.money(data.total - data.items.length) }) }}</NuxtLink>
      </template>
    </template>
  </section>
</template>