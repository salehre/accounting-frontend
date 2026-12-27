<script setup lang="ts">
import type { InvoiceReturnList } from '~/types/invoices'

const { t } = useI18n()
const api = useApi()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('invoices.returns.title')) })

const PAGE_SIZE = 25
const data = ref<InvoiceReturnList>({ items: [], page: 1, pageSize: PAGE_SIZE, total: 0, salesReturnsTotal: 0, purchaseReturnsTotal: 0 })
const page = ref(1)
const kind = ref('')
const search = ref('')
const loading = ref(true)
const error = ref<string | null>(null)
let seq = 0

const kindOptions = computed(() => [{ value: '', label: t('invoices.allKinds') }, { value: 'sale', label: t('invoices.returns.kind.sale') }, { value: 'purchase', label: t('invoices.returns.kind.purchase') }])

async function load() {
  const mine = ++seq
  error.value = null
  loading.value = true
  try {
    const q: Record<string, unknown> = { page: page.value, pageSize: PAGE_SIZE }
    if (kind.value) q.kind = kind.value
    const s = normalizeDigits(search.value.trim())
    if (s) q.search = s
    const res = await api.get<InvoiceReturnList>('/invoice-returns', q)
    if (mine === seq) data.value = res
  } catch (e) {
    if (mine === seq) error.value = errorText.of(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(search, () => { clearTimeout(timer); timer = setTimeout(() => { page.value = 1; void load() }, 300) })
watch(kind, () => { page.value = 1; void load() })
watch(page, () => { void load() })
onMounted(load)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-4">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{{ $t('invoices.returns.title') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('invoices.returns.subtitle') }}</p>
    </div>

    <div v-if="loading && data.items.length === 0" class="grid gap-3 sm:grid-cols-2" role="status" :aria-label="$t('common.loading')">
      <div v-for="n in 2" :key="n" class="rounded-xl bg-surface p-4">
        <div class="h-3 w-24 animate-pulse rounded bg-slate-200" />
        <div class="mt-2.5 h-6 w-32 animate-pulse rounded bg-slate-200" />
      </div>
    </div>
    <div v-else class="grid gap-3 sm:grid-cols-2">
      <div class="rounded-xl bg-surface p-4"><div class="text-xs text-slate-500">{{ $t('invoices.returns.salesTotal') }}</div><div class="mt-1 text-lg font-bold tabular-nums" dir="ltr">{{ fmt.money(data.salesReturnsTotal) }}</div></div>
      <div class="rounded-xl bg-surface p-4"><div class="text-xs text-slate-500">{{ $t('invoices.returns.purchasesTotal') }}</div><div class="mt-1 text-lg font-bold tabular-nums" dir="ltr">{{ fmt.money(data.purchaseReturnsTotal) }}</div></div>
    </div>

    <div class="flex flex-wrap items-end gap-3">
      <div class="w-48"><AppSelect v-model="kind" :label="$t('invoices.type')" :options="kindOptions" /></div>
      <div class="relative min-w-56 flex-1 sm:max-w-sm">
        <span class="pointer-events-none absolute inset-y-0 inset-s-3 flex items-center text-slate-400"><AppIcon name="search" /></span>
        <input v-model="search" type="search" :placeholder="$t('invoices.searchPlaceholder')" :aria-label="$t('invoices.searchPlaceholder')"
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
          <th class="px-4 py-3 font-medium">{{ $t('invoices.type') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('invoices.party') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('invoices.returns.invoice') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('invoices.total') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('invoices.returns.refunded') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.doc.entry') }}</th>
        </tr>
        </thead>
        <tbody>
        <template v-if="loading && data.items.length === 0">
          <tr v-for="i in 6" :key="i" role="status" class="border-t border-slate-100">
            <td class="px-4 py-2.5"><div class="h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="flex flex-col items-center gap-1.5"><div class="h-4 w-20 animate-pulse rounded bg-slate-200" /><div class="h-4 w-14 animate-pulse rounded bg-slate-100" /></div></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-28 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-16 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-12 animate-pulse rounded bg-slate-200" /></td>
          </tr>
        </template>
        <tr v-else-if="data.items.length === 0"><td colspan="7" class="px-4 py-10 text-center text-slate-500">{{ $t('invoices.returns.empty') }}</td></tr>
        <template v-else>
          <tr v-for="r in data.items" :key="r.id" class="border-t border-slate-100 hover:bg-slate-50/60">
            <td class="whitespace-nowrap px-4 py-2.5 rtl:text-right" dir="ltr">{{ fmt.date(r.date) }}</td>
            <td class="px-4 py-2.5">
              <div class="flex flex-col items-center gap-1">
                <span>{{ $t(`invoices.returns.kind.${r.kind}`) }}</span>
                <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-slate-600">{{ $t('invoices.number', { n: fmt.money(r.number) }) }}</span>
              </div>
            </td>
            <td class="px-4 py-2.5">{{ r.partyName }}</td>
            <td class="px-4 py-2.5"><NuxtLink :to="`/invoices/${r.invoiceId}`" class="text-indigo-700 hover:underline">{{ $t('invoices.number', { n: fmt.money(r.invoiceNumber) }) }}</NuxtLink></td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ fmt.money(r.total) }}</td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ r.refundedAmount ? fmt.money(r.refundedAmount) : '—' }}</td>
            <td class="px-4 py-2.5"><NuxtLink v-if="r.entryId" :to="`/entries/${r.entryId}`" class="text-indigo-700 hover:underline">{{ $t('inventory.doc.entryNo', { n: fmt.money(r.entryNumber) }) }}</NuxtLink></td>
          </tr>
        </template>
        </tbody>
      </table>
    </div>

    <AppPagination v-if="data.total > PAGE_SIZE" v-model:page="page" :page-size="PAGE_SIZE" :total="data.total" />
  </div>
</template>