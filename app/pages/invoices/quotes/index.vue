<script setup lang="ts">
import type { QuoteList, Quote } from '~/types/invoices'

const { t } = useI18n()
const api = useApi()
const session = useSessionStore()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('invoices.quotes.title')) })

const PAGE_SIZE = 25
const data = ref<QuoteList>({ items: [], page: 1, pageSize: PAGE_SIZE, total: 0 })
const page = ref(1)
const status = ref('')
const search = ref('')
const loading = ref(true)
const error = ref<string | null>(null)
let seq = 0

const canManage = computed(() => session.can('invoices.manage') && !session.readOnly)
const statusOptions = computed(() => [
  { value: '', label: t('invoices.quotes.allStatuses') },
  ...(['open', 'expired', 'converted', 'cancelled'] as const).map((s) => ({ value: s, label: t(`invoices.quotes.status.${s}`) })),
])

async function load() {
  const mine = ++seq
  error.value = null
  loading.value = true
  try {
    const q: Record<string, unknown> = { page: page.value, pageSize: PAGE_SIZE }
    if (status.value) q.status = status.value
    const s = normalizeDigits(search.value.trim())
    if (s) q.search = s
    const res = await api.get<QuoteList>('/quotes', q)
    if (mine === seq) data.value = res
  } catch (e) {
    if (mine === seq) error.value = errorText.of(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(search, () => { clearTimeout(timer); timer = setTimeout(() => { page.value = 1; void load() }, 300) })
watch(status, () => { page.value = 1; void load() })
watch(page, () => { void load() })
onMounted(load)
onBeforeUnmount(() => clearTimeout(timer))

const badge = (q: Quote) => (q.status === 'open' && q.expired ? 'expired' : q.status)
const badgeClass = (s: string) => ({
  open: 'bg-indigo-50 text-indigo-700', expired: 'bg-amber-50 text-amber-700', converted: 'bg-emerald-50 text-emerald-700', cancelled: 'bg-slate-100 text-slate-500',
}[s] ?? 'bg-slate-100 text-slate-600')
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">{{ $t('invoices.quotes.title') }}</h1>
        <p class="mt-1 text-sm text-slate-600">{{ $t('invoices.quotes.subtitle') }}</p>
      </div>
      <NuxtLink v-if="canManage" to="/invoices/quotes/new"><AppButton type="button"><AppIcon name="plus" />{{ $t('invoices.quotes.add') }}</AppButton></NuxtLink>
    </div>

    <div class="flex flex-wrap items-end gap-3">
      <div class="w-48"><AppSelect v-model="status" :label="$t('invoices.statusLabel')" :options="statusOptions" /></div>
      <div class="relative min-w-56 flex-1 sm:max-w-sm">
        <span class="pointer-events-none absolute inset-y-0 inset-s-3 flex items-center text-slate-400"><AppIcon name="search" /></span>
        <input v-model="search" type="search" :placeholder="$t('invoices.quotes.searchPlaceholder')" :aria-label="$t('invoices.quotes.searchPlaceholder')"
               class="block h-10.5 w-full rounded-lg border border-slate-300 bg-surface ps-10 pe-3 text-sm shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/40">
      </div>
    </div>

    <ErrorToast v-if="error" :message="error" />
    <AppButton v-if="error" variant="secondary" @click="load">{{ $t('common.retry') }}</AppButton>

    <div class="overflow-x-auto rounded-xl bg-surface">
      <table class="w-full min-w-180 text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500">
        <tr>
          <th class="px-4 py-3 text-start font-medium">{{ $t('invoices.date') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('invoices.quotes.number') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('invoices.partyLabel.sale') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('invoices.quotes.validUntil') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('invoices.total') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('invoices.statusLabel') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('invoices.view') }}</th>
        </tr>
        </thead>
        <tbody>
        <template v-if="loading && data.items.length === 0">
          <tr v-for="i in 6" :key="i" role="status" class="border-t border-slate-100">
            <td class="px-4 py-2.5"><div class="h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-8 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-28 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-5 w-16 animate-pulse rounded-full bg-slate-200"></div></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-12 animate-pulse rounded bg-slate-200" /></td>
          </tr>
        </template>
        <tr v-else-if="data.items.length === 0"><td colspan="7" class="px-4 py-10 text-center text-slate-500">{{ $t('invoices.quotes.empty') }}</td></tr>
        <template v-else>
          <tr v-for="q in data.items" :key="q.id" class="border-t border-slate-100 hover:bg-slate-50/60">
            <td class="whitespace-nowrap px-4 py-2.5 rtl:text-right" dir="ltr">{{ fmt.date(q.date) }}</td>
            <td class="px-4 py-2.5 text-center tabular-nums">{{ fmt.money(q.number) }}</td>
            <td class="px-4 py-2.5 text-center">{{ q.partyName }}</td>
            <td class="whitespace-nowrap px-4 py-2.5 text-center" dir="ltr">{{ q.validUntil ? fmt.date(q.validUntil) : '—' }}</td>
            <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ fmt.money(q.total) }}</td>
            <td class="px-4 py-2.5">
              <div class="flex flex-col items-center gap-1">
                <span class="rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap" :class="badgeClass(badge(q))">{{ $t(`invoices.quotes.status.${badge(q)}`) }}</span>
                <NuxtLink v-if="q.invoiceId" :to="`/invoices/${q.invoiceId}`" class="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-indigo-700 hover:underline">{{ $t('invoices.quotes.invoiceNo', { n: fmt.money(q.invoiceNumber) }) }}</NuxtLink>
              </div>
            </td>
            <td class="px-4 py-2.5 text-center"><NuxtLink :to="`/invoices/quotes/${q.id}`" class="text-indigo-700 hover:underline">{{ $t('invoices.view') }}</NuxtLink></td>
          </tr>
        </template>
        </tbody>
      </table>
    </div>

    <AppPagination v-if="data.total > PAGE_SIZE" v-model:page="page" :page-size="PAGE_SIZE" :total="data.total" />
  </div>
</template>