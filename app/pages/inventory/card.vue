<script setup lang="ts">
import type { PickedProduct, StockCard, Warehouse } from '~/types/inventory'
import {formatQty} from "~/utils/qty.ts";

const { t, locale } = useI18n()
const api = useApi()
const route = useRoute()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('inventory.card.title')) })

const PAGE_SIZE = 50
const warehouses = ref<Warehouse[]>([])
const product = ref<PickedProduct | null>(null)
const warehouseId = ref('')
const from = ref('')
const to = ref('')

const report = ref<StockCard | null>(null)
const page = ref(1)
const running = ref(false)
const error = ref<string | null>(null)
const fieldErrs = ref<Record<string, string>>({})
let seq = 0
let shown: Record<string, unknown> = {}

const warehouseOptions = computed(() => [{ value: '', label: t('inventory.stock.allWarehouses') }, ...warehouses.value.map((w) => ({ value: String(w.id), label: w.name }))])
const qty = (v: string | number) => formatQty(v, locale.value)

async function run(keepPage = false) {
  error.value = null
  fieldErrs.value = {}
  if (!keepPage) {
    if (!product.value) { fieldErrs.value.productId = t('inventory.card.productRequired'); return }
    if (from.value && to.value && from.value > to.value) { fieldErrs.value.to = t('reports.fromAfterTo'); return }
    shown = { productId: product.value.id }
    if (warehouseId.value) shown.warehouseId = warehouseId.value
    if (from.value) shown.from = from.value
    if (to.value) shown.to = to.value
    page.value = 1
  }
  const my = ++seq
  running.value = true
  try {
    const data = await api.get<StockCard>('/inventory/stock-card', { ...shown, page: page.value, pageSize: PAGE_SIZE })
    if (my === seq) report.value = data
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
    const w = await api.get<{ data: Warehouse[] }>('/inventory/warehouses', { limit: 200, includeInactive: 1 })
    warehouses.value = w.data
    const pre = Number(route.query.product)
    if (pre) {
      // only the id is in the address: the name comes back with the report
      product.value = { id: pre, code: '', name: '', unit: '', salePrice: 0 }
      if (typeof route.query.warehouse === 'string') warehouseId.value = route.query.warehouse
      await run()
      const shownProduct = report.value?.product
      if (product.value?.id === pre) product.value = shownProduct ? { ...shownProduct, salePrice: 0 } : null
    }
  } catch (e) {
    error.value = errorText.of(e)
  }
})

const docLabel = (kind: string | null, n: number | null) => (kind && n !== null ? `${t(`inventory.doc.kind.${kind}`)} ${fmt.money(n)}` : '—')
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-4">
    <div>
      <NuxtLink to="/inventory" class="text-sm text-indigo-700 hover:underline">{{ $t('inventory.card.back') }}</NuxtLink>
      <h1 class="mt-1 text-2xl font-bold text-slate-900">{{ $t('inventory.card.title') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('inventory.card.desc') }}</p>
    </div>

    <form class="space-y-4 rounded-xl bg-surface p-4 sm:p-5" novalidate @submit.prevent="run()">
      <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('inventory.product.one') }}</label>
          <ProductPicker v-model="product" include-inactive :invalid="!!fieldErrs.productId" :aria-label="$t('inventory.product.one')" :placeholder="$t('inventory.doc.chooseProduct')" />
          <p v-if="fieldErrs.productId" class="mt-1 text-xs text-red-600">{{ fieldErrs.productId }}</p>
        </div>
        <AppSelect v-model="warehouseId" :label="$t('inventory.warehouse.one')" :options="warehouseOptions" />
        <DateInput v-model="from" :label="$t('reports.from')" :hint="$t('inventory.card.emptyMeansAll')" :error="fieldErrs.from" />
        <DateInput v-model="to" :label="$t('reports.to')" :hint="$t('inventory.card.emptyMeansAll')" :error="fieldErrs.to" />
      </div>
      <div class="flex justify-end"><AppButton type="submit" :loading="running">{{ $t('reports.show') }}</AppButton></div>
    </form>

    <ErrorToast v-if="error" :message="error" />

    <template v-if="report">
      <div class="grid gap-3 rounded-xl bg-surface p-4 text-sm sm:grid-cols-4">
        <div class="text-slate-600 sm:col-span-4"><b class="text-slate-900">{{ report.product.name }}</b> <span dir="ltr" class="text-slate-400">{{ report.product.code }}</span> — {{ report.product.unit }}</div>
        <div><div class="text-xs text-slate-500">{{ $t('inventory.card.opening') }}</div><b dir="ltr">{{ qty(report.openingQty) }}</b></div>
        <div><div class="text-xs text-slate-500">{{ $t('inventory.card.in') }}</div><b dir="ltr">{{ qty(report.qtyIn) }}</b></div>
        <div><div class="text-xs text-slate-500">{{ $t('inventory.card.out') }}</div><b dir="ltr">{{ qty(report.qtyOut) }}</b></div>
        <div><div class="text-xs text-slate-500">{{ $t('inventory.card.closing') }}</div><b dir="ltr">{{ qty(Number(report.openingQty) + Number(report.qtyIn) - Number(report.qtyOut)) }}</b></div>
      </div>

      <div class="overflow-x-auto rounded-xl bg-surface" :class="running ? 'opacity-60' : ''">
        <table class="w-full min-w-200 text-sm">
          <thead class="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th class="px-3 py-2.5 text-start font-medium">{{ $t('inventory.doc.date') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('inventory.card.document') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('inventory.warehouse.one') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('inventory.card.in') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('inventory.card.out') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('inventory.card.balanceQty') }}</th>
            <th class="px-3 py-2.5 font-medium">{{ $t('inventory.card.balanceValue') }}</th>
          </tr>
          </thead>
          <tbody>
          <tr v-if="report.items.length === 0"><td colspan="7" class="px-3 py-10 text-center text-slate-500">{{ $t('reports.empty') }}</td></tr>
          <tr v-for="r in report.items" :key="r.id" class="border-t border-slate-100 hover:bg-slate-50/60">
            <td class="whitespace-nowrap px-3 py-2 rtl:text-right" dir="ltr">{{ fmt.date(r.date) }}</td>
            <td class="px-3 py-2"><NuxtLink v-if="r.docType === 'stock_document'" :to="`/inventory/documents/${r.docId}`" class="text-indigo-700 hover:underline">{{ docLabel(r.docKind, r.docNumber) }}</NuxtLink><span v-else>{{ r.docType }}</span></td>
            <td class="px-3 py-2">{{ r.warehouse }}</td>
            <td class="px-3 py-2 tabular-nums" dir="ltr">{{ Number(r.qty) > 0 ? qty(r.qty) : '—' }}</td>
            <td class="px-3 py-2 tabular-nums" dir="ltr">{{ Number(r.qty) < 0 ? qty(Math.abs(Number(r.qty))) : '—' }}</td>
            <td class="px-3 py-2 tabular-nums" dir="ltr">{{ qty(r.balanceQty) }}</td>
            <td class="px-3 py-2 tabular-nums" dir="ltr">{{ fmt.money(r.balanceValue) }}</td>
          </tr>
          </tbody>
        </table>
      </div>
      <AppPagination v-if="report.total > PAGE_SIZE" v-model:page="page" :page-size="PAGE_SIZE" :total="report.total" />
      <p class="text-xs text-slate-500">{{ $t('inventory.card.note') }}</p>
    </template>
  </div>
</template>