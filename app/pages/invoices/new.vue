<script setup lang="ts">
import type { ComboOption } from '~/types/api'
import type { PickedProduct } from '~/types/inventory'
import type { Invoice, InvoiceKind, InvoiceOptions } from '~/types/invoices'

const { t, locale } = useI18n()
const api = useApi()
const notify = useNotify()
const router = useRouter()
const route = useRoute()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('invoices.newTitle')) })

const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const newRequestId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

interface Line { key: number; product: PickedProduct | null; qty: string; unitPrice: number | null; discount: number | null }
// each row keeps its own key, so removing one does not hand its product field to another row
let lastKey = 0
const emptyLine = (): Line => ({ key: ++lastKey, product: null, qty: '', unitPrice: null, discount: null })

const kind = ref<InvoiceKind>(route.query.kind === 'purchase' ? 'purchase' : 'sale')
const date = ref(todayIso())
const dueDate = ref('')
const partyId = ref<number | null>(null)
const warehouseId = ref('')
const vatText = ref('0')
const paid = ref<number | null>(null)
const moneyId = ref<number | string | null>(null)
const description = ref('')
const lines = ref<Line[]>([emptyLine()])
const requestId = ref(newRequestId())

const options = ref<InvoiceOptions | null>(null)
const loadError = ref<string | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})

const warehouseOptions = computed(() => (options.value?.warehouses ?? []).map((w) => ({ value: String(w.id), label: w.name })))
const moneyOptions = computed<ComboOption[]>(() => (options.value?.moneyAccounts ?? []).map((a) => ({ value: a.id, label: `${a.code} ${a.name}` })))
const missing = computed(() => (kind.value === 'sale' ? options.value?.missingSale : options.value?.missingPurchase) ?? [])

watch(kind, () => { errs.value = {}; formError.value = null })

// choosing a product in a sale fills its sale price
function onProduct(l: Line) {
  const p = l.product
  if (p && kind.value === 'sale' && !l.unitPrice && p.salePrice) l.unitPrice = p.salePrice
}

// the same working-out as the server (the server's numbers are the real ones)
const qtyOf = (l: Line) => parseQty(l.qty) ?? 0
const lineAmount = (l: Line) => Math.round(qtyOf(l) * (l.unitPrice ?? 0))
const lineNet = (l: Line) => Math.max(0, lineAmount(l) - (l.discount ?? 0))
const vatRate = computed(() => { const n = Number(normalizeDigits(vatText.value).replace('٫', '.').replace('/', '.')); return Number.isFinite(n) ? n : 0 })
const gross = computed(() => lines.value.reduce((s, l) => s + lineAmount(l), 0))
const discountSum = computed(() => lines.value.reduce((s, l) => s + (l.discount ?? 0), 0))
const net = computed(() => lines.value.reduce((s, l) => s + lineNet(l), 0))
const vat = computed(() => Math.round((net.value * vatRate.value) / 100))
const total = computed(() => net.value + vat.value)
const remaining = computed(() => Math.max(0, total.value - (paid.value ?? 0)))

onMounted(async () => {
  try {
    const o = await api.get<InvoiceOptions>('/invoices/options')
    options.value = o
    vatText.value = String(o.defaultVatRate ?? 0)
    if (o.warehouses.length === 1) warehouseId.value = String(o.warehouses[0]!.id)
    if (o.moneyAccounts.length === 1) moneyId.value = o.moneyAccounts[0]!.id
  } catch (e) {
    loadError.value = errorText.of(e)
  }
})

function check(): boolean {
  const e: Record<string, string> = {}
  if (!date.value) e.date = t('invoices.check.dateRequired')
  if (dueDate.value && date.value && dueDate.value < date.value) e.dueDate = t('invoices.check.dueBefore')
  if (partyId.value === null) e.partyId = t(`invoices.check.party.${kind.value}`)
  if (!warehouseId.value) e.warehouseId = t('invoices.check.warehouseRequired')
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(normalizeDigits(vatText.value).replace('٫', '.').replace('/', '.')) || vatRate.value > 100) e.vatRate = t('invoices.check.vatInvalid')
  lines.value.forEach((l, i) => {
    if (!l.product) e[`lines.${i}.productId`] = t('invoices.check.productRequired')
    if (parseQty(l.qty) === null) e[`lines.${i}.qty`] = t('invoices.check.qtyInvalid')
    if (kind.value === 'purchase' && !l.unitPrice) e[`lines.${i}.unitPrice`] = t('invoices.check.priceRequired')
    if ((l.discount ?? 0) > lineAmount(l)) e[`lines.${i}.discount`] = t('invoices.check.discountTooBig')
  })
  const ids = lines.value.map((l) => l.product?.id).filter((x) => x !== undefined)
  if (new Set(ids).size !== ids.length) e.lines = t('invoices.check.duplicateProduct')
  else if (!e.lines && total.value < 1 && Object.keys(e).length === 0) e.lines = t('invoices.check.zeroTotal')
  if ((paid.value ?? 0) > total.value) e.paidAmount = t('invoices.check.paidMore')
  if ((paid.value ?? 0) > 0 && moneyId.value === null) e.moneyAccountId = t('invoices.check.moneyRequired')
  errs.value = e
  return Object.keys(e).length === 0
}

async function submit() {
  formError.value = null
  if (missing.value.length) { formError.value = t('invoices.check.settingsMissing'); return }
  if (!check()) return
  saving.value = true
  try {
    const inv = await api.post<Invoice>('/invoices', {
      kind: kind.value,
      date: date.value,
      dueDate: dueDate.value || null,
      partyId: partyId.value,
      warehouseId: Number(warehouseId.value),
      vatRate: vatRate.value,
      paidAmount: paid.value ?? 0,
      moneyAccountId: (paid.value ?? 0) > 0 ? Number(moneyId.value) : null,
      description: description.value.trim() || null,
      requestId: requestId.value,
      lines: lines.value.map((l) => ({ productId: l.product!.id, qty: parseQty(l.qty), unitPrice: l.unitPrice ?? 0, discount: l.discount ?? 0 })),
    })
    notify.success(t('invoices.toast.created', { kind: t(`invoices.kind.${inv.kind}`), number: fmt.money(inv.number) }))
    stampSound()
    await router.push(`/invoices/${inv.id}`)
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422 && Object.keys(err.errors).length) {
      for (const [k, msgs] of Object.entries(err.errors)) errs.value[k] = errorText.text(msgs[0] ?? '')
      const known = ['date', 'dueDate', 'partyId', 'warehouseId', 'vatRate', 'paidAmount', 'moneyAccountId', 'lines']
      if (!Object.keys(err.errors).some((k) => known.includes(k) || k.startsWith('lines.'))) formError.value = errorText.of(e)
    } else {
      formError.value = errorText.of(e)
    }
  } finally {
    saving.value = false
  }
}

function addLine() { lines.value.push(emptyLine()) }
function removeLine(i: number) { if (lines.value.length > 1) lines.value.splice(i, 1) }
const unit = (l: Line) => l.product?.unit ?? ''
const rowTotal = (l: Line) => (lineNet(l) ? fmt.money(lineNet(l)) : '—')
void locale
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-4">
    <div>
      <NuxtLink to="/invoices" class="text-sm text-indigo-700 hover:underline">{{ $t('invoices.back') }}</NuxtLink>
      <h1 class="mt-1 text-2xl font-bold text-slate-900">{{ $t('invoices.newTitle') }}</h1>
    </div>

    <ErrorToast v-if="loadError" :message="loadError" />
    <div v-if="!options && !loadError" role="status" :aria-label="$t('common.loading')" class="space-y-5 rounded-xl bg-surface p-4 sm:p-5">
      <div class="flex flex-wrap gap-2"><div class="rounded-lg h-10 w-20 animate-pulse bg-slate-200" /><div class="rounded-lg h-10 w-20 animate-pulse bg-slate-200" /></div>
      <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <div class="mb-2 h-3.5 w-16 animate-pulse rounded bg-slate-200" />
          <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
        </div>
        <div>
          <div class="mb-2 h-3.5 w-20 animate-pulse rounded bg-slate-200" />
          <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
          <div class="mt-1.5 h-3 w-3/4 animate-pulse rounded bg-slate-100" />
        </div>
        <div>
          <div class="mb-2 h-3.5 w-16 animate-pulse rounded bg-slate-200" />
          <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
        </div>
        <div>
          <div class="mb-2 h-3.5 w-14 animate-pulse rounded bg-slate-200" />
          <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
        </div>
      </div>
      <div>
        <div class="rounded-lg border border-slate-200">
          <div class="overflow-x-auto">
            <table class="w-full text-sm min-w-200">
              <thead class="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th class="px-3 py-2.5 font-medium text-start">{{ $t('inventory.product.one') }}</th>
                <th class="px-3 py-2.5 font-medium">{{ $t('inventory.stock.qty') }}</th>
                <th class="px-3 py-2.5 font-medium">{{ $t('invoices.unitPrice') }}</th>
                <th class="px-3 py-2.5 font-medium">{{ $t('invoices.discount') }}</th>
                <th class="px-3 py-2.5 font-medium">{{ $t('invoices.lineTotal') }}</th>
                <th class="px-3 py-2.5 font-medium"></th>
              </tr>
              </thead>
              <tbody>
              <tr v-for="i in 2" :key="i" role="status" class="border-t border-slate-100">
                <td class="px-3 py-2"><div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"></div></td>
                <td class="px-3 py-2"><div class="mx-auto w-28"><div class="h-10.5 w-28 rounded-lg border border-slate-200 bg-surface"></div></div></td>
                <td class="px-3 py-2"><div class="mx-auto w-36"><div class="h-10.5 w-36 rounded-lg border border-slate-200 bg-surface"></div></div></td>
                <td class="px-3 py-2"><div class="mx-auto w-32"><div class="h-10.5 w-32 rounded-lg border border-slate-200 bg-surface"></div></div></td>
                <td class="px-3 py-2"><div class="mx-auto h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
                <td class="px-3 py-2"><div class="mx-auto h-4 w-4 animate-pulse rounded bg-slate-200" /></td>
              </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="mt-3 rounded-lg h-10.5 w-36 animate-pulse bg-slate-200" />
      </div>
      <div class="grid gap-5 lg:grid-cols-2">
        <div class="space-y-4">
          <div>
            <div class="mb-2 h-3.5 w-28 animate-pulse rounded bg-slate-200" />
            <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
            <div class="mt-1.5 h-3 w-2/3 animate-pulse rounded bg-slate-100" />
          </div>
          <div>
            <div class="mb-2 h-3.5 w-32 animate-pulse rounded bg-slate-200" />
            <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
            <div class="mt-1.5 h-3 w-3/4 animate-pulse rounded bg-slate-100" />
          </div>
          <div>
            <div class="mb-2 h-3.5 w-20 animate-pulse rounded bg-slate-200" />
            <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
          </div>
        </div>
        <div class="space-y-2.5 rounded-lg bg-slate-50 p-4">
              <div class="flex justify-between gap-6"><div class="h-4 w-24 animate-pulse rounded bg-slate-200" /><div class="h-4 w-20 animate-pulse rounded bg-slate-200" /></div>
              <div class="flex justify-between gap-6"><div class="h-4 w-24 animate-pulse rounded bg-slate-200" /><div class="h-4 w-20 animate-pulse rounded bg-slate-200" /></div>
              <div class="flex justify-between gap-6"><div class="h-4 w-24 animate-pulse rounded bg-slate-200" /><div class="h-4 w-20 animate-pulse rounded bg-slate-200" /></div>
              <div class="flex justify-between gap-6"><div class="h-4 w-24 animate-pulse rounded bg-slate-200" /><div class="h-4 w-20 animate-pulse rounded bg-slate-200" /></div>
              <div class="flex justify-between gap-6 border-t border-slate-200 pt-2.5"><div class="h-4 w-24 animate-pulse rounded bg-slate-200" /><div class="h-4 w-28 animate-pulse rounded bg-slate-200" /></div>
              <div class="flex justify-between gap-6"><div class="h-4 w-24 animate-pulse rounded bg-slate-200" /><div class="h-4 w-20 animate-pulse rounded bg-slate-200" /></div>
        </div>
      </div>
      <div class="flex justify-end gap-2"><div class="rounded-lg h-10.5 w-20 animate-pulse bg-slate-200" /><div class="rounded-lg h-10.5 w-28 animate-pulse bg-slate-200" /></div>
    </div>

    <form v-if="options" class="space-y-5 rounded-xl bg-surface p-4 sm:p-5" novalidate @submit.prevent="submit">
      <ErrorToast v-if="formError" :message="formError" />
      <AppAlert v-if="missing.length" kind="warning">
        {{ $t('invoices.check.settingsMissing') }} <AppAlertLink to="/invoices/settings">{{ $t('invoices.settings.title') }}</AppAlertLink>
      </AppAlert>

      <div class="flex flex-wrap gap-2" role="group" :aria-label="$t('invoices.type')">
        <button v-for="k in (['sale', 'purchase'] as InvoiceKind[])" :key="k" type="button" class="rounded-lg border px-4 py-2 text-sm transition"
                :class="kind === k ? 'border-indigo-600 bg-indigo-50 font-medium text-indigo-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'"
                :aria-pressed="kind === k" @click="kind = k">{{ $t(`invoices.kind.${k}`) }}</button>
      </div>

      <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <DateInput v-model="date" :label="$t('invoices.date')" :error="errs.date" />
        <DateInput v-model="dueDate" :label="$t('invoices.dueDate')" :hint="$t('invoices.dueDateHint')" :error="errs.dueDate" />
        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t(`invoices.partyLabel.${kind}`) }}</label>
          <DetailPicker v-model="partyId" :invalid="!!errs.partyId" :aria-label="$t(`invoices.partyLabel.${kind}`)" :placeholder="$t('invoices.searchParty')" />
          <p v-if="errs.partyId" class="mt-1 text-xs text-red-600">{{ errs.partyId }}</p>
        </div>
        <AppSelect v-model="warehouseId" :label="$t('inventory.warehouse.one')" :options="warehouseOptions" :placeholder="$t('inventory.doc.chooseWarehouse')" :error="errs.warehouseId" />
      </div>

      <div>
        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="w-full min-w-200 text-sm">
            <thead class="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th class="px-3 py-2.5 text-start font-medium">{{ $t('inventory.product.one') }}</th>
              <th class="w-32 px-3 py-2.5 font-medium">{{ $t('inventory.stock.qty') }}</th>
              <th class="w-40 px-3 py-2.5 font-medium">{{ $t('invoices.unitPrice') }}</th>
              <th class="w-36 px-3 py-2.5 font-medium">{{ $t('invoices.discount') }}</th>
              <th class="w-32 px-3 py-2.5 font-medium">{{ $t('invoices.lineTotal') }}</th>
              <th class="w-10 px-3 py-2.5" />
            </tr>
            </thead>
            <tbody>
            <tr v-for="(l, i) in lines" :key="l.key" class="border-t border-slate-100 align-top">
              <td class="px-3 py-2">
                <ProductPicker v-model="l.product" endpoint="/invoices/products" :invalid="!!errs[`lines.${i}.productId`]" :aria-label="$t('inventory.product.one')" :placeholder="$t('inventory.doc.chooseProduct')" @pick="onProduct(l)" />
                <p v-if="errs[`lines.${i}.productId`]" class="mt-1 text-xs text-red-600">{{ errs[`lines.${i}.productId`] }}</p>
              </td>
              <td class="px-3 py-2">
                <div class="flex items-center gap-2">
                  <input v-model="l.qty" type="text" inputmode="decimal" dir="ltr" autocomplete="off" :aria-label="$t('inventory.stock.qty')"
                         class="block h-10.5 w-full rounded-lg border bg-surface px-3 text-end text-sm tabular-nums outline-none focus:ring-2 focus:ring-indigo-500/40"
                         :class="errs[`lines.${i}.qty`] ? 'border-red-400' : 'border-slate-300 focus:border-indigo-500'">
                  <span class="text-xs whitespace-nowrap text-slate-500">{{ unit(l) }}</span>
                </div>
                <p v-if="errs[`lines.${i}.qty`]" class="mt-1 text-xs text-red-600">{{ errs[`lines.${i}.qty`] }}</p>
              </td>
              <td class="px-3 py-2">
                <MoneyInput v-model="l.unitPrice" :invalid="!!errs[`lines.${i}.unitPrice`]" :aria-label="$t('invoices.unitPrice')" placeholder="0" />
                <p v-if="errs[`lines.${i}.unitPrice`]" class="mt-1 text-xs text-red-600">{{ errs[`lines.${i}.unitPrice`] }}</p>
              </td>
              <td class="px-3 py-2">
                <MoneyInput v-model="l.discount" :invalid="!!errs[`lines.${i}.discount`]" :aria-label="$t('invoices.discount')" placeholder="0" />
                <p v-if="errs[`lines.${i}.discount`]" class="mt-1 text-xs text-red-600">{{ errs[`lines.${i}.discount`] }}</p>
              </td>
              <td class="px-3 py-2 pt-4 text-center tabular-nums" dir="ltr">{{ rowTotal(l) }}</td>
              <td class="px-3 py-2 text-center"><button type="button" class="mt-2 text-slate-400 hover:text-red-600" :aria-label="$t('inventory.doc.removeLine')" @click="removeLine(i)"><AppIcon name="trash" /></button></td>
            </tr>
            </tbody>
          </table>
        </div>
        <p v-if="errs.lines" class="mt-1 text-xs text-red-600">{{ errs.lines }}</p>
        <AppButton class="mt-3" variant="secondary" type="button" @click="addLine"><AppIcon name="plus" />{{ $t('inventory.doc.addLine') }}</AppButton>
      </div>

      <div class="grid gap-5 lg:grid-cols-2">
        <div class="space-y-4">
          <AppInput v-model="vatText" :label="$t('invoices.vatRate')" ltr :hint="$t('invoices.vatRateHint')" :error="errs.vatRate" />
          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('invoices.paidNow') }}</label>
            <MoneyInput v-model="paid" :invalid="!!errs.paidAmount" :aria-label="$t('invoices.paidNow')" placeholder="0" />
            <p v-if="errs.paidAmount" class="mt-1 text-xs text-red-600">{{ errs.paidAmount }}</p>
            <p v-else class="mt-1 text-xs text-slate-500">{{ $t(`invoices.paidNowHint.${kind}`) }}</p>
          </div>
          <div v-if="(paid ?? 0) > 0 || errs.moneyAccountId">
            <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('invoices.moneyAccount') }}</label>
            <ComboBox v-model="moneyId" :options="moneyOptions" :invalid="!!errs.moneyAccountId" :aria-label="$t('invoices.moneyAccount')" :placeholder="$t('entries.form.searchAccount')" />
            <p v-if="errs.moneyAccountId" class="mt-1 text-xs text-red-600">{{ errs.moneyAccountId }}</p>
          </div>
          <AppInput v-model="description" :label="$t('inventory.doc.description')" />
        </div>

        <dl class="space-y-2 rounded-lg bg-slate-50 p-4 text-sm">
          <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.gross') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(gross) }}</dd></div>
          <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.discountTotal') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(discountSum) }}</dd></div>
          <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.net') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(net) }}</dd></div>
          <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.vat') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(vat) }}</dd></div>
          <div class="flex justify-between border-t border-slate-200 pt-2 text-base font-bold"><dt>{{ $t('invoices.total') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(total) }}</dd></div>
          <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.remaining') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(remaining) }}</dd></div>
        </dl>
      </div>

      <div class="flex justify-end gap-2">
        <AppButton variant="secondary" type="button" @click="router.push('/invoices')">{{ $t('common.cancel') }}</AppButton>
        <AppButton type="submit" :loading="saving">{{ $t('invoices.save') }}</AppButton>
      </div>
    </form>
  </div>
</template>