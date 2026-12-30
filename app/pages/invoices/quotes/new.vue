<script setup lang="ts">
import type { PickedProduct } from '~/types/inventory'
import type { InvoiceOptions, Quote } from '~/types/invoices'

const { t } = useI18n()
const api = useApi()
const notify = useNotify()
const router = useRouter()
const route = useRoute()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('invoices.quotes.newTitle')) })

const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const plusDays = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 86_400_000).toISOString().slice(0, 10)
const newRequestId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

interface Line { key: number; product: PickedProduct | null; qty: string; unitPrice: number | null; discount: number | null }
// each row keeps its own key, so removing one does not hand its product field to another row
let lastKey = 0
const emptyLine = (): Line => ({ key: ++lastKey, product: null, qty: '', unitPrice: null, discount: null })

const date = ref(todayIso())
const validUntil = ref(plusDays(todayIso(), 7))
const partyId = ref<number | null>(null)
const vatText = ref('0')
const description = ref('')
const lines = ref<Line[]>([emptyLine()])
const requestId = ref(newRequestId())

const options = ref<InvoiceOptions | null>(null)
const loadError = ref<string | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})

function onProduct(l: Line) {
  const p = l.product
  if (p && !l.unitPrice && p.salePrice) l.unitPrice = p.salePrice
}

const qtyOf = (l: Line) => parseQty(l.qty) ?? 0
const lineAmount = (l: Line) => Math.round(qtyOf(l) * (l.unitPrice ?? 0))
const lineNet = (l: Line) => Math.max(0, lineAmount(l) - (l.discount ?? 0))
const vatRate = computed(() => { const n = Number(normalizeDigits(vatText.value).replace('٫', '.').replace('/', '.')); return Number.isFinite(n) ? n : 0 })
const gross = computed(() => lines.value.reduce((s, l) => s + lineAmount(l), 0))
const discountSum = computed(() => lines.value.reduce((s, l) => s + (l.discount ?? 0), 0))
const net = computed(() => lines.value.reduce((s, l) => s + lineNet(l), 0))
const vat = computed(() => Math.round((net.value * vatRate.value) / 100))
const total = computed(() => net.value + vat.value)

onMounted(async () => {
  try {
    const o = await api.get<InvoiceOptions>('/invoices/options')
    options.value = o
    vatText.value = String(o.defaultVatRate ?? 0)
    // "copy as new": the lines, the customer and the tax of another quote
    const from = Number(route.query.from)
    if (from) {
      const q = await api.get<Quote>(`/quotes/${from}`)
      partyId.value = q.partyId
      vatText.value = String(q.vatRate)
      description.value = q.description ?? ''
      lines.value = (q.lines ?? []).map((l) => ({
        key: ++lastKey, product: { id: l.productId, code: l.code, name: l.name, unit: l.unit, salePrice: 0 }, qty: formatQty(l.qty, 'en'), unitPrice: l.unitPrice, discount: l.discount || null,
      }))
      if (!lines.value.length) lines.value = [emptyLine()]
    }
  } catch (e) {
    loadError.value = errorText.of(e)
  }
})

function check(): boolean {
  const e: Record<string, string> = {}
  if (!date.value) e.date = t('invoices.check.dateRequired')
  if (validUntil.value && date.value && validUntil.value < date.value) e.validUntil = t('invoices.quotes.check.validBefore')
  if (partyId.value === null) e.partyId = t('invoices.check.party.sale')
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(normalizeDigits(vatText.value).replace('٫', '.').replace('/', '.')) || vatRate.value > 100) e.vatRate = t('invoices.check.vatInvalid')
  lines.value.forEach((l, i) => {
    if (!l.product) e[`lines.${i}.productId`] = t('invoices.check.productRequired')
    if (parseQty(l.qty) === null) e[`lines.${i}.qty`] = t('invoices.check.qtyInvalid')
    if (!l.unitPrice) e[`lines.${i}.unitPrice`] = t('invoices.check.priceRequired')
    if ((l.discount ?? 0) > lineAmount(l)) e[`lines.${i}.discount`] = t('invoices.check.discountTooBig')
  })
  const ids = lines.value.map((l) => l.product?.id).filter((x) => x !== undefined)
  if (new Set(ids).size !== ids.length) e.lines = t('invoices.check.duplicateProduct')
  errs.value = e
  return Object.keys(e).length === 0
}

async function submit() {
  formError.value = null
  if (!check()) return
  saving.value = true
  try {
    const q = await api.post<Quote>('/quotes', {
      date: date.value,
      validUntil: validUntil.value || null,
      partyId: partyId.value,
      vatRate: vatRate.value,
      description: description.value.trim() || null,
      requestId: requestId.value,
      lines: lines.value.map((l) => ({ productId: l.product!.id, qty: parseQty(l.qty), unitPrice: l.unitPrice ?? 0, discount: l.discount ?? 0 })),
    })
    notify.success(t('invoices.quotes.toast.created', { number: fmt.money(q.number) }))
    stampSound()
    await router.push(`/invoices/quotes/${q.id}`)
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422 && Object.keys(err.errors).length) {
      for (const [k, msgs] of Object.entries(err.errors)) errs.value[k] = errorText.text(msgs[0] ?? '')
      const known = ['date', 'validUntil', 'partyId', 'vatRate', 'lines']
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
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-4">
    <div>
      <NuxtLink to="/invoices/quotes" class="text-sm text-indigo-700 hover:underline">{{ $t('invoices.quotes.back') }}</NuxtLink>
      <h1 class="mt-1 text-2xl font-bold text-slate-900">{{ $t('invoices.quotes.newTitle') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('invoices.quotes.newHelp') }}</p>
    </div>

    <ErrorToast v-if="loadError" :message="loadError" />
    <div v-if="!options && !loadError" role="status" class="space-y-3 rounded-xl bg-surface p-5">
      <div v-for="i in 5" :key="i" class="h-10 animate-pulse rounded bg-slate-100" />
    </div>

    <form v-if="options" class="space-y-5 rounded-xl bg-surface p-4 sm:p-5" novalidate @submit.prevent="submit">
      <ErrorToast v-if="formError" :message="formError" />

      <div class="grid gap-4 md:grid-cols-3">
        <DateInput v-model="date" :label="$t('invoices.date')" :error="errs.date" />
        <DateInput v-model="validUntil" :label="$t('invoices.quotes.validUntil')" :hint="$t('invoices.quotes.validUntilHint')" :error="errs.validUntil" />
        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('invoices.partyLabel.sale') }}</label>
          <DetailPicker v-model="partyId" :invalid="!!errs.partyId" :aria-label="$t('invoices.partyLabel.sale')" :placeholder="$t('invoices.searchParty')" />
          <p v-if="errs.partyId" class="mt-1 text-xs text-red-600">{{ errs.partyId }}</p>
        </div>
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
          <AppInput v-model="description" :label="$t('inventory.doc.description')" />
        </div>
        <dl class="space-y-2 rounded-lg bg-slate-50 p-4 text-sm">
          <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.gross') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(gross) }}</dd></div>
          <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.discountTotal') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(discountSum) }}</dd></div>
          <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.net') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(net) }}</dd></div>
          <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.vat') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(vat) }}</dd></div>
          <div class="flex justify-between border-t border-slate-200 pt-2 text-base font-bold"><dt>{{ $t('invoices.total') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(total) }}</dd></div>
        </dl>
      </div>

      <div class="flex justify-end gap-2">
        <AppButton variant="secondary" type="button" @click="router.push('/invoices/quotes')">{{ $t('common.cancel') }}</AppButton>
        <AppButton type="submit" :loading="saving">{{ $t('invoices.quotes.save') }}</AppButton>
      </div>
    </form>
  </div>
</template>