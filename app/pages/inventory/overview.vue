<script setup lang="ts">
import type { StockOverview } from '~/types/inventory'

const { t, locale } = useI18n()
const api = useApi()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('inventory.overview.title')) })

const idleDays = ref('90')
const data = ref<StockOverview | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})
let seq = 0

const qty = (v: string | number) => formatQty(v, locale.value)
const num = (n: number) => n.toLocaleString(locale.value === 'fa' ? 'fa-IR' : 'en-US')

async function run() {
  error.value = null
  errs.value = {}
  const text = normalizeDigits(idleDays.value.trim())
  if (!/^\d+$/.test(text) || Number(text) < 1 || Number(text) > 3650) { errs.value.idleDays = t('inventory.overview.idleDaysError'); return }
  const mine = ++seq
  loading.value = true
  try {
    const res = await api.get<StockOverview>('/inventory/overview', { idleDays: Number(text) })
    if (mine !== seq) return
    data.value = res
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

onMounted(() => { void run() })
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-5">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{{ $t('inventory.overview.title') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('inventory.overview.subtitle') }}</p>
    </div>

    <ErrorToast v-if="error" :message="error" />

    <div v-if="loading && !data" aria-busy="true" class="space-y-5">
      <section class="rounded-xl bg-surface">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3"><div class="h-5 w-40 animate-pulse rounded bg-slate-200" /><div class="h-4 w-48 animate-pulse rounded bg-slate-100" /></div>
        <div class="overflow-x-auto">
          <table class="w-full text-sm min-w-120">
            <thead class="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th class="px-4 py-3 font-medium text-start">{{ $t('inventory.warehouse.one') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.overview.itemCount') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.value') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.overview.share') }}</th>
            </tr>
            </thead>
            <tbody>
            <tr v-for="i in 3" :key="i" role="status" class="border-t border-slate-100">
              <td class="px-4 py-2.5"><div class="flex flex-col items-start gap-1.5"><div class="h-4 w-32 animate-pulse rounded bg-slate-200" /><div class="h-3 w-12 animate-pulse rounded bg-slate-100" /></div></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-8 animate-pulse rounded bg-slate-200" /></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-10 animate-pulse rounded bg-slate-200" /></td>
            </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section class="rounded-xl bg-surface">
        <div class="border-b border-slate-100 px-4 py-3"><div class="h-5 w-44 animate-pulse rounded bg-slate-200" /><div class="mt-2 h-3 w-64 max-w-full animate-pulse rounded bg-slate-100" /></div>
        <div class="overflow-x-auto">
          <table class="w-full text-sm min-w-120">
            <thead class="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th class="px-4 py-3 font-medium text-start">{{ $t('inventory.product.one') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.overview.nowQty') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.minStock') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.card') }}</th>
            </tr>
            </thead>
            <tbody>
            <tr v-for="i in 3" :key="i" role="status" class="border-t border-slate-100">
              <td class="px-4 py-2.5"><div class="flex flex-col items-start gap-1.5"><div class="h-4 w-36 animate-pulse rounded bg-slate-200" /><div class="h-3 w-12 animate-pulse rounded bg-slate-100" /></div></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-10 animate-pulse rounded bg-slate-200" /></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-10 animate-pulse rounded bg-slate-200" /></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-12 animate-pulse rounded bg-slate-200" /></td>
            </tr>
            </tbody>
          </table>
        </div>
      </section>
      <section class="rounded-xl bg-surface">
        <div class="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div><div class="h-5 w-48 animate-pulse rounded bg-slate-200" /><div class="mt-2 h-3 w-72 max-w-full animate-pulse rounded bg-slate-100" /></div>
          <div class="flex items-end gap-2"><div class="h-10.5 w-32 rounded-lg border border-slate-200 bg-surface"></div><div class="rounded-lg h-10.5 w-20 animate-pulse bg-slate-200" /></div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-sm min-w-120">
            <thead class="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th class="px-4 py-3 font-medium text-start">{{ $t('inventory.product.one') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.warehouse.one') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.qty') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.value') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.overview.lastOut') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.overview.days') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.card') }}</th>
            </tr>
            </thead>
            <tbody>
            <tr v-for="i in 3" :key="i" role="status" class="border-t border-slate-100">
              <td class="px-4 py-2.5"><div class="flex flex-col items-start gap-1.5"><div class="h-4 w-36 animate-pulse rounded bg-slate-200" /><div class="h-3 w-12 animate-pulse rounded bg-slate-100" /></div></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-12 animate-pulse rounded bg-slate-200" /></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-16 animate-pulse rounded bg-slate-200" /></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-8 animate-pulse rounded bg-slate-200" /></td>
              <td class="px-4 py-2.5"><div class="mx-auto h-4 w-12 animate-pulse rounded bg-slate-200" /></td>
            </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <template v-if="data">
      <!-- 1. value of every warehouse -->
      <section class="rounded-xl bg-surface">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <h2 class="font-semibold text-slate-900">{{ $t('inventory.overview.byWarehouse') }}</h2>
          <div class="text-sm text-slate-600">{{ $t('inventory.overview.totalValue') }}: <span class="font-bold tabular-nums text-slate-900" dir="ltr">{{ fmt.money(data.totalValue) }}</span></div>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-120 text-sm">
            <thead class="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th class="px-4 py-3 text-start font-medium">{{ $t('inventory.warehouse.one') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.overview.itemCount') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.value') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.overview.share') }}</th>
            </tr>
            </thead>
            <tbody>
            <tr v-if="data.warehouses.length === 0"><td colspan="4" class="px-4 py-8 text-center text-slate-500">{{ $t('inventory.overview.noWarehouses') }}</td></tr>
            <tr v-for="w in data.warehouses" :key="w.id" class="border-t border-slate-100">
              <td class="px-4 py-2.5">{{ w.name }} <span class="text-xs text-slate-400" dir="ltr">{{ w.code }}</span></td>
              <td class="px-4 py-2.5 text-center tabular-nums">{{ num(w.items) }}</td>
              <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ fmt.money(w.value) }}</td>
              <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ data.totalValue > 0 ? fmt.money(Math.round((w.value / data.totalValue) * 100)) + '%' : '—' }}</td>
            </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- 2. low stock -->
      <section class="rounded-xl bg-surface">
        <div class="border-b border-slate-100 px-4 py-3">
          <h2 class="font-semibold text-slate-900">{{ $t('inventory.overview.lowTitle') }} <span class="text-sm font-normal text-slate-500">({{ num(data.low.total) }})</span></h2>
          <p class="mt-0.5 text-xs text-slate-500">{{ $t('inventory.overview.lowHint') }}</p>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-120 text-sm">
            <thead class="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th class="px-4 py-3 text-start font-medium">{{ $t('inventory.product.one') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.overview.nowQty') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.minStock') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.card') }}</th>
            </tr>
            </thead>
            <tbody>
            <tr v-if="data.low.items.length === 0"><td colspan="4" class="px-4 py-8 text-center text-slate-500">{{ $t('inventory.overview.lowEmpty') }}</td></tr>
            <tr v-for="p in data.low.items" :key="p.id" class="border-t border-slate-100 hover:bg-slate-50/60">
              <td class="px-4 py-2.5">{{ p.name }} <span class="text-xs text-slate-400" dir="ltr">{{ p.code }}</span></td>
              <td class="px-4 py-2.5 text-center tabular-nums"><span :class="Number(p.qty) <= 0 ? 'font-semibold text-red-700' : 'text-amber-700'" dir="ltr">{{ qty(p.qty) }}</span> <span class="text-xs text-slate-500">{{ p.unit }}</span></td>
              <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ qty(p.minStock) }}</td>
              <td class="px-4 py-2.5 text-center"><NuxtLink :to="`/inventory/card?product=${p.id}`" class="text-indigo-700 hover:underline">{{ $t('inventory.stock.open') }}</NuxtLink></td>
            </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- 3. idle stock -->
      <section class="rounded-xl bg-surface">
        <div class="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div>
            <h2 class="font-semibold text-slate-900">{{ $t('inventory.overview.idleTitle') }} <span class="text-sm font-normal text-slate-500">({{ num(data.idle.total) }})</span></h2>
            <p class="mt-0.5 text-xs text-slate-500">{{ $t('inventory.overview.idleHint', { days: num(data.idleDays) }) }}</p>
          </div>
          <form class="flex items-end gap-2" novalidate @submit.prevent="run()">
            <div class="w-32"><AppInput v-model="idleDays" :label="$t('inventory.overview.idleDays')" ltr :error="errs.idleDays" /></div>
            <AppButton type="submit" :loading="loading">{{ $t('reports.show') }}</AppButton>
          </form>
        </div>
        <div v-if="data.idle.total > 0" class="border-b border-slate-100 px-4 py-2 text-sm text-slate-600">
          {{ $t('inventory.overview.idleValue') }}: <span class="font-bold tabular-nums text-slate-900" dir="ltr">{{ fmt.money(data.idle.value) }}</span>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full min-w-180 text-sm">
            <thead class="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th class="px-4 py-3 text-start font-medium">{{ $t('inventory.product.one') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.warehouse.one') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.qty') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.value') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.overview.lastOut') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.overview.days') }}</th>
              <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.card') }}</th>
            </tr>
            </thead>
            <tbody>
            <tr v-if="data.idle.items.length === 0"><td colspan="7" class="px-4 py-8 text-center text-slate-500">{{ $t('inventory.overview.idleEmpty') }}</td></tr>
            <tr v-for="r in data.idle.items" :key="`${r.productId}-${r.warehouseId}`" class="border-t border-slate-100 hover:bg-slate-50/60">
              <td class="px-4 py-2.5">{{ r.name }} <span class="text-xs text-slate-400" dir="ltr">{{ r.code }}</span></td>
              <td class="px-4 py-2.5 text-center">{{ r.warehouseName }}</td>
              <td class="px-4 py-2.5 text-center tabular-nums"><span dir="ltr">{{ qty(r.qty) }}</span> <span class="text-xs text-slate-500">{{ r.unit }}</span></td>
              <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ fmt.money(r.value) }}</td>
              <td class="px-4 py-2.5 text-center">{{ r.lastOut ? fmt.date(r.lastOut) : $t('inventory.overview.neverOut') }}</td>
              <td class="px-4 py-2.5 text-center tabular-nums">{{ num(r.days) }}</td>
              <td class="px-4 py-2.5 text-center"><NuxtLink :to="`/inventory/card?product=${r.productId}&warehouse=${r.warehouseId}`" class="text-indigo-700 hover:underline">{{ $t('inventory.stock.open') }}</NuxtLink></td>
            </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>