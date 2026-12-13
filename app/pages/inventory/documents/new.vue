<script setup lang="ts">
import type { ComboOption } from '~/types/api'
import type { InventorySettings, Product, StockDocKind, StockDocument, Warehouse } from '~/types/inventory'
import {parseQty} from "~/utils/qty.ts";

const { t } = useI18n()
const api = useApi()
const notify = useNotify()
const router = useRouter()
const route = useRoute()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('inventory.doc.newTitle')) })

const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const newRequestId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

interface Line { productId: number | string | null; qty: string; unitCost: number | null }
const emptyLine = (): Line => ({ productId: null, qty: '', unitCost: null })

const kinds: StockDocKind[] = ['adjust_in', 'adjust_out', 'transfer']
const queryKind = String(route.query.kind ?? '')
const kind = ref<StockDocKind>(kinds.includes(queryKind as StockDocKind) ? (queryKind as StockDocKind) : 'adjust_in')
const date = ref(todayIso())
const warehouseId = ref('')
const toWarehouseId = ref('')
const counterId = ref<number | string | null>(null)
const description = ref('')
const lines = ref<Line[]>([emptyLine()])
const requestId = ref(newRequestId())

const products = ref<Product[]>([])
const warehouses = ref<Warehouse[]>([])
const settings = ref<InventorySettings | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)

const saving = ref(false)
const formError = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})

const warehouseOptions = computed(() => warehouses.value.map((w) => ({ value: String(w.id), label: w.name })))
const productOptions = computed<ComboOption[]>(() => products.value.map((p) => ({ value: p.id, label: p.name, sub: p.code })))
const counterOptions = computed<ComboOption[]>(() =>
    (settings.value?.accounts ?? []).filter((a) => a.id !== settings.value?.inventoryAccountId).map((a) => ({ value: a.id, label: `${a.code} ${a.name}` })))
const unitOf = (id: number | string | null) => products.value.find((p) => p.id === Number(id))?.unit ?? ''
const noInventoryAccount = computed(() => !!settings.value && settings.value.inventoryAccountId === null && kind.value !== 'transfer')

watch(kind, () => { errs.value = {}; formError.value = null })
watch([warehouseId, toWarehouseId, counterId, date], () => { formError.value = null })

onMounted(async () => {
  try {
    const [p, w, s] = await Promise.all([
      api.get<{ data: Product[] }>('/inventory/products', { limit: 200 }),
      api.get<{ data: Warehouse[] }>('/inventory/warehouses', { limit: 200 }),
      api.get<InventorySettings>('/inventory/settings'),
    ])
    products.value = p.data
    warehouses.value = w.data
    settings.value = s
    if (warehouses.value.length === 1) warehouseId.value = String(warehouses.value[0]!.id)
  } catch (e) {
    loadError.value = errorText.of(e)
  } finally {
    loading.value = false
  }
})

function check(): boolean {
  const e: Record<string, string> = {}
  if (!date.value) e.date = t('inventory.check.dateRequired')
  if (!warehouseId.value) e.warehouseId = t(kind.value === 'transfer' ? 'inventory.check.fromRequired' : 'inventory.check.warehouseRequired')
  if (kind.value === 'transfer') {
    if (!toWarehouseId.value) e.toWarehouseId = t('inventory.check.toRequired')
    else if (toWarehouseId.value === warehouseId.value) e.toWarehouseId = t('inventory.check.sameWarehouse')
  } else if (counterId.value === null) {
    e.counterAccountId = t(`inventory.check.counter.${kind.value}`)
  }
  lines.value.forEach((l, i) => {
    if (l.productId === null) e[`lines.${i}.productId`] = t('inventory.check.productRequired')
    if (parseQty(l.qty) === null) e[`lines.${i}.qty`] = t('inventory.check.qtyInvalid')
    if (kind.value === 'adjust_in' && !l.unitCost) e[`lines.${i}.unitCost`] = t('inventory.check.costRequired')
  })
  const ids = lines.value.map((l) => l.productId).filter((x) => x !== null)
  if (new Set(ids).size !== ids.length) e.lines = t('inventory.check.duplicateProduct')
  errs.value = e
  return Object.keys(e).length === 0
}

async function submit() {
  formError.value = null
  if (noInventoryAccount.value) { formError.value = t('inventory.check.noInventoryAccount'); return }
  if (!check()) return
  saving.value = true
  try {
    const doc = await api.post<StockDocument>('/inventory/documents', {
      kind: kind.value,
      date: date.value,
      warehouseId: Number(warehouseId.value),
      toWarehouseId: kind.value === 'transfer' ? Number(toWarehouseId.value) : null,
      counterAccountId: kind.value === 'transfer' ? null : Number(counterId.value),
      description: description.value.trim() || null,
      requestId: requestId.value,
      lines: lines.value.map((l) => ({
        productId: Number(l.productId),
        qty: parseQty(l.qty),
        unitCost: kind.value === 'adjust_in' ? l.unitCost : null,
      })),
    })
    notify.success(t('inventory.toast.docCreated', { kind: t(`inventory.doc.kind.${doc.kind}`), number: fmt.money(doc.number) }))
    stampSound()
    await router.push(`/inventory/documents/${doc.id}`)
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422 && Object.keys(err.errors).length) {
      for (const [k, msgs] of Object.entries(err.errors)) errs.value[k] = errorText.text(msgs[0] ?? '')
      // a message that belongs to no visible field is shown on top
      const known = ['date', 'warehouseId', 'toWarehouseId', 'counterAccountId']
      const own = Object.keys(err.errors).filter((k) => known.includes(k) || k.startsWith('lines.'))
      if (own.length === 0) formError.value = errorText.of(e)
    } else {
      formError.value = errorText.of(e)
    }
  } finally {
    saving.value = false
  }
}

function addLine() { lines.value.push(emptyLine()) }
function removeLine(i: number) { if (lines.value.length > 1) lines.value.splice(i, 1) }
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-4">
    <div>
      <NuxtLink to="/inventory/documents" class="text-sm text-indigo-700 hover:underline">{{ $t('inventory.doc.back') }}</NuxtLink>
      <h1 class="mt-1 text-2xl font-bold text-slate-900">{{ $t('inventory.doc.newTitle') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t(`inventory.doc.help.${kind}`) }}</p>
    </div>

    <ErrorToast v-if="loadError" :message="loadError" />
    <div v-if="loading" role="status" class="space-y-3 rounded-xl bg-surface p-5">
      <div v-for="i in 4" :key="i" class="h-10 animate-pulse rounded bg-slate-100" />
    </div>

    <form v-else-if="!loadError" class="space-y-5 rounded-xl bg-surface p-4 sm:p-5" novalidate @submit.prevent="submit">
      <ErrorToast v-if="formError" :message="formError" />
      <AppAlert v-if="noInventoryAccount" kind="warning">
        {{ $t('inventory.check.noInventoryAccount') }} <NuxtLink to="/inventory/settings" class="underline">{{ $t('inventory.settings.title') }}</NuxtLink>
      </AppAlert>

      <div class="flex flex-wrap gap-2" role="group" :aria-label="$t('inventory.doc.kindLabel')">
        <button v-for="k in kinds" :key="k" type="button" class="rounded-lg border px-4 py-2 text-sm transition"
                :class="kind === k ? 'border-indigo-600 bg-indigo-50 font-medium text-indigo-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'"
                :aria-pressed="kind === k" @click="kind = k">{{ $t(`inventory.doc.kind.${k}`) }}</button>
      </div>

      <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <DateInput v-model="date" :label="$t('inventory.doc.date')" :error="errs.date" />
        <AppSelect v-model="warehouseId" :label="kind === 'transfer' ? $t('inventory.doc.fromWarehouse') : $t('inventory.warehouse.one')"
                   :options="warehouseOptions" :placeholder="$t('inventory.doc.chooseWarehouse')" :error="errs.warehouseId" />
        <AppSelect v-if="kind === 'transfer'" v-model="toWarehouseId" :label="$t('inventory.doc.toWarehouse')"
                   :options="warehouseOptions" :placeholder="$t('inventory.doc.chooseWarehouse')" :error="errs.toWarehouseId" />
        <div v-else>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t(`inventory.doc.counter.${kind}`) }}</label>
          <ComboBox v-model="counterId" :options="counterOptions" :invalid="!!errs.counterAccountId" :aria-label="$t(`inventory.doc.counter.${kind}`)" :placeholder="$t('entries.form.searchAccount')" />
          <p v-if="errs.counterAccountId" class="mt-1 text-xs text-red-600">{{ errs.counterAccountId }}</p>
          <p v-else class="mt-1 text-xs text-slate-500">{{ $t(`inventory.doc.counterHint.${kind}`) }}</p>
        </div>
      </div>

      <div>
        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="w-full min-w-150 text-sm">
            <thead class="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th class="px-3 py-2.5 text-start font-medium">{{ $t('inventory.product.one') }}</th>
              <th class="w-36 px-3 py-2.5 font-medium">{{ $t('inventory.stock.qty') }}</th>
              <th v-if="kind === 'adjust_in'" class="w-44 px-3 py-2.5 font-medium">{{ $t('inventory.doc.unitCost') }}</th>
              <th class="w-12 px-3 py-2.5" />
            </tr>
            </thead>
            <tbody>
            <tr v-for="(l, i) in lines" :key="i" class="border-t border-slate-100 align-top">
              <td class="px-3 py-2">
                <ComboBox v-model="l.productId" :options="productOptions" :invalid="!!errs[`lines.${i}.productId`]" :aria-label="$t('inventory.product.one')" :placeholder="$t('inventory.doc.chooseProduct')" />
                <p v-if="errs[`lines.${i}.productId`]" class="mt-1 text-xs text-red-600">{{ errs[`lines.${i}.productId`] }}</p>
              </td>
              <td class="px-3 py-2">
                <div class="flex items-center gap-2">
                  <input v-model="l.qty" type="text" inputmode="decimal" dir="ltr" autocomplete="off" :aria-label="$t('inventory.stock.qty')"
                         class="block h-10.5 w-full rounded-lg border bg-surface px-3 text-end text-sm tabular-nums outline-none focus:ring-2 focus:ring-indigo-500/40"
                         :class="errs[`lines.${i}.qty`] ? 'border-red-400' : 'border-slate-300 focus:border-indigo-500'">
                  <span class="text-xs whitespace-nowrap text-slate-500">{{ unitOf(l.productId) }}</span>
                </div>
                <p v-if="errs[`lines.${i}.qty`]" class="mt-1 text-xs text-red-600">{{ errs[`lines.${i}.qty`] }}</p>
              </td>
              <td v-if="kind === 'adjust_in'" class="px-3 py-2">
                <MoneyInput v-model="l.unitCost" :invalid="!!errs[`lines.${i}.unitCost`]" :aria-label="$t('inventory.doc.unitCost')" placeholder="0" />
                <p v-if="errs[`lines.${i}.unitCost`]" class="mt-1 text-xs text-red-600">{{ errs[`lines.${i}.unitCost`] }}</p>
              </td>
              <td class="px-3 py-2 text-center">
                <button type="button" class="mt-2 text-slate-400 hover:text-red-600" :aria-label="$t('inventory.doc.removeLine')" @click="removeLine(i)"><AppIcon name="trash" /></button>
              </td>
            </tr>
            </tbody>
          </table>
        </div>
        <p v-if="errs.lines" class="mt-1 text-xs text-red-600">{{ errs.lines }}</p>
        <AppButton class="mt-3" variant="secondary" type="button" @click="addLine"><AppIcon name="plus" />{{ $t('inventory.doc.addLine') }}</AppButton>
      </div>

      <AppInput v-model="description" :label="$t('inventory.doc.description')" />

      <div class="flex justify-end gap-2">
        <AppButton variant="secondary" type="button" @click="router.push('/inventory/documents')">{{ $t('common.cancel') }}</AppButton>
        <AppButton type="submit" :loading="saving">{{ $t('inventory.doc.save') }}</AppButton>
      </div>
    </form>
  </div>
</template>