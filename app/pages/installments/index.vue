<script setup lang="ts">
import type { InstallmentList, InstallmentPlan } from '~/types/installments'

const { t } = useI18n()
const api = useApi()
const session = useSessionStore()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('installments.title')) })

const PAGE_SIZE = 25
const empty = { overdueAmount: 0, overdueCount: 0, soonAmount: 0, soonCount: 0 }
const data = ref<InstallmentList>({ items: [], page: 1, pageSize: PAGE_SIZE, total: 0, summary: { loan: { ...empty }, sale: { ...empty } } })
const page = ref(1)
const kind = ref('')
const status = ref('')
const search = ref('')
const loading = ref(true)
const error = ref<string | null>(null)
let seq = 0

const canManage = computed(() => session.can('installments.manage') && !session.readOnly)
const kindOptions = computed(() => [
  { value: '', label: t('installments.allKinds') },
  ...(['loan', 'sale'] as const).map((k) => ({ value: k, label: t(`installments.kind.${k}`) })),
])
const statusOptions = computed(() => [
  { value: '', label: t('installments.allStatuses') },
  ...(['active', 'overdue', 'settled', 'cancelled'] as const).map((s) => ({ value: s, label: t(`installments.status.${s}`) })),
])

async function load() {
  const mine = ++seq
  error.value = null
  loading.value = true
  try {
    const q: Record<string, unknown> = { page: page.value, pageSize: PAGE_SIZE }
    if (kind.value) q.kind = kind.value
    if (status.value) q.status = status.value
    const s = normalizeDigits(search.value.trim())
    if (s) q.search = s
    const res = await api.get<InstallmentList>('/installments', q)
    if (mine === seq) data.value = res
  } catch (e) {
    if (mine === seq) error.value = errorText.of(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(search, () => { clearTimeout(timer); timer = setTimeout(() => { page.value = 1; void load() }, 300) })
watch([kind, status], () => { page.value = 1; void load() })
watch(page, () => { void load() })
onMounted(load)
onBeforeUnmount(() => clearTimeout(timer))

const state = (p: InstallmentPlan) => (p.status === 'cancelled' ? 'cancelled' : p.settled ? 'settled' : p.overdueCount > 0 ? 'overdue' : 'active')
const badgeClass = (s: string) => ({
  active: 'bg-indigo-50 text-indigo-700', overdue: 'bg-red-50 text-red-700', settled: 'bg-emerald-50 text-emerald-700', cancelled: 'bg-slate-100 text-slate-500',
}[s] ?? 'bg-slate-100 text-slate-600')
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">{{ $t('installments.title') }}</h1>
        <p class="mt-1 text-sm text-slate-600">{{ $t('installments.subtitle') }}</p>
      </div>
      <NuxtLink v-if="canManage" to="/installments/new"><AppButton type="button"><AppIcon name="plus" />{{ $t('installments.add') }}</AppButton></NuxtLink>
    </div>

    <div v-if="loading && data.items.length === 0" class="grid gap-3 md:grid-cols-2" role="status" :aria-label="$t('common.loading')">
      <div v-for="n in 2" :key="n" class="rounded-xl bg-surface p-4">
        <div class="h-4 w-44 animate-pulse rounded bg-slate-200" />
        <div class="mt-3 grid grid-cols-2 gap-3">
          <div v-for="m in 2" :key="m" class="rounded-lg bg-slate-50 p-3"><div class="h-3 w-20 animate-pulse rounded bg-slate-200" /><div class="mt-2.5 h-5 w-24 animate-pulse rounded bg-slate-200" /><div class="mt-2 h-3 w-16 animate-pulse rounded bg-slate-100" /></div>
        </div>
      </div>
    </div>
    <div v-else class="grid gap-3 md:grid-cols-2">
      <div v-for="k in (['loan', 'sale'] as const)" :key="k" class="rounded-xl bg-surface p-4">
        <h2 class="text-sm font-bold text-slate-900">{{ $t(`installments.summary.${k}Head`) }}</h2>
        <dl class="mt-3 grid grid-cols-2 gap-3 text-sm">
          <div class="rounded-lg p-3" :class="data.summary[k].overdueCount ? 'bg-red-50' : 'bg-slate-50'">
            <dt class="text-xs text-slate-600">{{ $t('installments.summary.overdue') }}</dt>
            <dd class="mt-1 font-bold tabular-nums" dir="ltr">{{ fmt.money(data.summary[k].overdueAmount) }}</dd>
            <dd class="text-xs text-slate-500">{{ $t('installments.summary.count', { n: fmt.money(data.summary[k].overdueCount) }) }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 p-3">
            <dt class="text-xs text-slate-600">{{ $t('installments.summary.soon') }}</dt>
            <dd class="mt-1 font-bold tabular-nums" dir="ltr">{{ fmt.money(data.summary[k].soonAmount) }}</dd>
            <dd class="text-xs text-slate-500">{{ $t('installments.summary.count', { n: fmt.money(data.summary[k].soonCount) }) }}</dd>
          </div>
        </dl>
      </div>
    </div>

    <AppAlert kind="info">{{ $t('installments.howTo') }}</AppAlert>

    <div class="flex flex-wrap items-end gap-3">
      <div class="w-44"><AppSelect v-model="kind" :label="$t('installments.col.kind')" :options="kindOptions" /></div>
      <div class="w-44"><AppSelect v-model="status" :label="$t('installments.col.status')" :options="statusOptions" /></div>
      <div class="relative min-w-56 flex-1 sm:max-w-sm">
        <span class="pointer-events-none absolute inset-y-0 inset-s-3 flex items-center text-slate-400"><AppIcon name="search" /></span>
        <input v-model="search" type="search" :placeholder="$t('installments.searchPlaceholder')" :aria-label="$t('installments.searchPlaceholder')"
               class="block h-10.5 w-full rounded-lg border border-slate-300 bg-surface ps-10 pe-3 text-sm shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/40">
      </div>
    </div>

    <ErrorToast v-if="error" :message="error" />
    <AppButton v-if="error" variant="secondary" @click="load">{{ $t('common.retry') }}</AppButton>

    <div class="overflow-x-auto rounded-xl bg-surface">
      <table class="w-full min-w-200 text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500">
        <tr>
          <th class="px-4 py-3 text-start font-medium">{{ $t('installments.col.title') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('installments.col.kind') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('installments.col.progress') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('installments.col.remaining') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('installments.col.nextDue') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('installments.col.status') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('installments.view') }}</th>
        </tr>
        </thead>
        <tbody>
        <template v-if="loading && data.items.length === 0">
          <tr v-for="i in 6" :key="i" role="status" class="border-t border-slate-100">
            <td class="px-4 py-2.5"><div class="flex flex-col items-start gap-1.5"><div class="h-4 w-36 animate-pulse rounded bg-slate-200" /><div class="h-3 w-20 animate-pulse rounded bg-slate-100" /></div></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-5 w-16 animate-pulse rounded-full bg-slate-200"></div></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-14 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-5 w-20 animate-pulse rounded-full bg-slate-200"></div></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-12 animate-pulse rounded bg-slate-200" /></td>
          </tr>
        </template>
        <tr v-else-if="data.items.length === 0"><td colspan="7" class="px-4 py-10 text-center text-slate-500">{{ $t('installments.empty') }}</td></tr>
        <template v-else>
          <tr v-for="p in data.items" :key="p.id" class="border-t border-slate-100 hover:bg-slate-50/60">
            <td class="px-4 py-2.5">
              <div class="font-medium text-slate-900">{{ p.title }}</div>
              <div class="text-xs text-slate-500">{{ $t('installments.planNo', { n: fmt.money(p.number) }) }}<template v-if="p.partyName"> · {{ p.partyName }}</template></div>
            </td>
            <td class="px-4 py-2.5 text-center">{{ $t(`installments.kind.${p.kind}`) }}</td>
            <td class="px-4 py-2.5 text-center tabular-nums">{{ $t('installments.progress', { paid: fmt.money(p.paidCount), count: fmt.money(p.count) }) }}</td>
            <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ p.status === 'cancelled' ? '—' : fmt.money(p.remaining) }}</td>
            <td class="px-4 py-2.5 text-center">
              <template v-if="p.nextDue"><div class="whitespace-nowrap" dir="ltr">{{ fmt.date(p.nextDue) }}</div><div class="text-xs text-slate-500 tabular-nums" dir="ltr">{{ fmt.money(p.nextAmount ?? 0) }}</div></template>
              <template v-else>—</template>
            </td>
            <td class="px-4 py-2.5">
              <div class="flex flex-col items-center gap-1">
                <span class="rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap" :class="badgeClass(state(p))">{{ $t(`installments.status.${state(p)}`) }}</span>
                <span v-if="p.overdueCount > 0" class="rounded bg-red-50 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-red-700">{{ $t('installments.overdueCount', { n: fmt.money(p.overdueCount) }) }}</span>
              </div>
            </td>
            <td class="px-4 py-2.5 text-center"><NuxtLink :to="`/installments/${p.id}`" class="text-indigo-700 hover:underline">{{ $t('installments.view') }}</NuxtLink></td>
          </tr>
        </template>
        </tbody>
      </table>
    </div>

    <AppPagination v-if="data.total > PAGE_SIZE" v-model:page="page" :page-size="PAGE_SIZE" :total="data.total" />
  </div>
</template>