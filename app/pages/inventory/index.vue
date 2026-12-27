<script setup lang="ts">
import type { StockReport, Warehouse } from '~/types/inventory'
import {formatQty} from "~/utils/qty.ts";

const { t, locale } = useI18n()
const api = useApi()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('inventory.stock.title')) })

const PAGE_SIZE = 50
const report = ref<StockReport | null>(null)
const warehouses = ref<Warehouse[]>([])
const warehouseId = ref('')
const search = ref('')
const hideEmpty = ref(true)
const page = ref(1)
const loading = ref(true)
const error = ref<string | null>(null)

const warehouseOptions = computed(() => [{ value: '', label: t('inventory.stock.allWarehouses') }, ...warehouses.value.map((w) => ({ value: String(w.id), label: w.name }))])
const qty = (v: string | number) => formatQty(v, locale.value)

let seq = 0
async function load() {
  const mine = ++seq
  error.value = null
  loading.value = true
  try {
    const q: Record<string, unknown> = { page: page.value, pageSize: PAGE_SIZE, hideEmpty: hideEmpty.value ? 1 : 0 }
    if (warehouseId.value) q.warehouseId = warehouseId.value
    const s = normalizeDigits(search.value.trim())
    if (s) q.search = s
    const data = await api.get<StockReport>('/inventory/stock', q)
    if (mine === seq) report.value = data
  } catch (e) {
    if (mine === seq) error.value = errorText.of(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(search, () => { clearTimeout(timer); timer = setTimeout(() => { page.value = 1; void load() }, 300) })
watch([warehouseId, hideEmpty], () => { page.value = 1; void load() })
watch(page, () => { void load() })
onMounted(async () => {
  try { warehouses.value = (await api.get<{ data: Warehouse[] }>('/inventory/warehouses', { limit: 200 })).data } catch { /* the filter just stays short */ }
  await load()
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-4">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{{ $t('inventory.stock.title') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('inventory.stock.subtitle') }}</p>
    </div>

    <div class="flex flex-wrap items-end gap-3">
      <div class="w-56"><AppSelect v-model="warehouseId" :label="$t('inventory.warehouse.one')" :options="warehouseOptions" /></div>
      <div class="relative min-w-56 flex-1 sm:max-w-sm">
        <span class="pointer-events-none absolute inset-y-0 inset-s-3 flex items-center text-slate-400"><AppIcon name="search" /></span>
        <input v-model="search" type="search" :placeholder="$t('inventory.searchPlaceholder')" :aria-label="$t('inventory.searchPlaceholder')"
               class="block h-10.5 w-full rounded-lg border border-slate-300 bg-surface ps-10 pe-3 text-sm shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/40">
      </div>
      <label class="flex items-center gap-2 pb-2.5 text-sm text-slate-700"><input v-model="hideEmpty" type="checkbox" class="size-4 rounded border-slate-300">{{ $t('inventory.stock.hideEmpty') }}</label>
    </div>

    <ErrorToast v-if="error" :message="error" />

    <div v-if="!report && !error" class="grid gap-3 sm:grid-cols-3" role="status" :aria-label="$t('common.loading')">
      <div v-for="n in 3" :key="n" class="rounded-xl bg-surface p-4">
        <div class="h-3 w-24 animate-pulse rounded bg-slate-200" />
        <div class="mt-2.5 h-6 w-32 animate-pulse rounded bg-slate-200" />
      </div>
    </div>
    <div v-if="report" class="grid gap-3 sm:grid-cols-3">
      <div class="rounded-xl bg-surface p-4">
        <div class="text-xs text-slate-500">{{ $t('inventory.stock.totalValue') }}</div>
        <div class="mt-1 text-lg font-bold tabular-nums" dir="ltr">{{ fmt.money(report.totalValue) }}</div>
      </div>
      <div class="rounded-xl bg-surface p-4">
        <div class="text-xs text-slate-500">{{ $t('inventory.stock.products') }}</div>
        <div class="mt-1 text-lg font-bold tabular-nums">{{ fmt.money(report.total) }}</div>
      </div>
      <div class="rounded-xl bg-surface p-4">
        <div class="text-xs text-slate-500">{{ $t('inventory.settings.method') }}</div>
        <div class="mt-1 text-lg font-bold">{{ $t(`inventory.settings.${report.method}`) }}</div>
      </div>
    </div>

    <div class="overflow-x-auto rounded-xl bg-surface" :class="loading && report ? 'opacity-60' : ''">
      <table class="w-full min-w-175 text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500">
        <tr>
          <th class="px-4 py-3 text-start font-medium">{{ $t('inventory.product.one') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.code') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.qty') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.unitCost') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.value') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.card') }}</th>
        </tr>
        </thead>
        <tbody>
        <template v-if="!report">
          <tr v-for="i in 6" :key="i" role="status" class="border-t border-slate-100">
            <td class="px-4 py-2.5"><div class="flex flex-col items-start gap-1.5"><div class="h-4 w-40 animate-pulse rounded bg-slate-200" /><div class="h-3 w-28 animate-pulse rounded bg-slate-100" /></div></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-16 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-14 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-12 animate-pulse rounded bg-slate-200" /></td>
          </tr>
        </template>
        <tr v-else-if="report.items.length === 0"><td colspan="6" class="px-4 py-10 text-center text-slate-500">{{ $t('inventory.stock.empty') }}</td></tr>
        <template v-else>
          <tr v-for="r in report.items" :key="r.productId" class="border-t border-slate-100 hover:bg-slate-50/60">
            <td class="px-4 py-2.5">
              <div>{{ r.name }}</div>
              <div v-if="r.warehouses.length > 1 || (r.warehouses.length === 1 && !warehouseId)" class="mt-1 flex flex-wrap gap-1">
                <span v-for="w in r.warehouses" :key="w.warehouseId" class="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-slate-600">{{ w.name }}: {{ qty(w.qty) }}</span>
              </div>
            </td>
            <td class="px-4 py-2.5 text-slate-500" dir="ltr">{{ r.code }}</td>
            <td class="px-4 py-2.5 tabular-nums"><span dir="ltr">{{ qty(r.qty) }}</span> <span class="text-xs text-slate-500">{{ r.unit }}</span></td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ r.unitCost ? fmt.money(r.unitCost) : '—' }}</td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ fmt.money(r.value) }}</td>
            <td class="px-4 py-2.5"><NuxtLink :to="`/inventory/card?product=${r.productId}${warehouseId ? `&warehouse=${warehouseId}` : ''}`" class="text-indigo-700 hover:underline">{{ $t('inventory.stock.open') }}</NuxtLink></td>
          </tr>
        </template>
        </tbody>
      </table>
    </div>
    <AppPagination v-if="report && report.total > PAGE_SIZE" v-model:page="page" :page-size="PAGE_SIZE" :total="report.total" />
    <p class="text-xs text-slate-500">{{ $t('inventory.stock.note') }}</p>
  </div>
</template>