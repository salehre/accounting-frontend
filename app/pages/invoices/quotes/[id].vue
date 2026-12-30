<script setup lang="ts">
import type { ComboOption } from '~/types/api'
import type { InvoiceOptions, Quote } from '~/types/invoices'

const { t, locale } = useI18n()
const api = useApi()
const route = useRoute()
const router = useRouter()
const notify = useNotify()
const session = useSessionStore()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('invoices.quotes.detailTitle')) })

const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const canManage = computed(() => session.can('invoices.manage') && !session.readOnly)
const quote = ref<Quote | null>(null)
const error = ref<string | null>(null)
const qty = (v: string | number) => formatQty(v, locale.value)
const isOpen = computed(() => quote.value?.status === 'open')
const state = computed(() => (quote.value ? (quote.value.status === 'open' && quote.value.expired ? 'expired' : quote.value.status) : ''))

async function load() {
  try { quote.value = await api.get<Quote>(`/quotes/${route.params.id}`) } catch (e) { error.value = errorText.of(e) }
}
onMounted(load)

// ---- cancel
const cancelOpen = ref(false)
const reason = ref('')
const cancelBusy = ref(false)
const cancelError = ref<string | null>(null)
const cancelErr = ref<string | null>(null)

function askCancel() { reason.value = ''; cancelError.value = null; cancelErr.value = null; cancelOpen.value = true }
async function doCancel() {
  cancelError.value = null
  cancelErr.value = null
  if (reason.value.trim().length < 3) { cancelErr.value = t('invoices.quotes.cancel.reasonShort'); return }
  cancelBusy.value = true
  try {
    quote.value = await api.post<Quote>(`/quotes/${route.params.id}/cancel`, { reason: reason.value.trim() })
    cancelOpen.value = false
    notify.success(t('invoices.quotes.toast.cancelled', { number: fmt.money(quote.value.number) }))
  } catch (e) {
    cancelError.value = errorText.of(e)
  } finally {
    cancelBusy.value = false
  }
}

// ---- turn it into a sales invoice
const convOpen = ref(false)
const convDate = ref(todayIso())
const convDue = ref('')
const convWarehouse = ref('')
const convPaid = ref<number | null>(null)
const convMoney = ref<number | string | null>(null)
const convBusy = ref(false)
const convError = ref<string | null>(null)
const convErrs = ref<Record<string, string | null>>({})
const options = ref<InvoiceOptions | null>(null)
const warehouseOptions = computed(() => (options.value?.warehouses ?? []).map((w) => ({ value: String(w.id), label: w.name })))
const moneyOptions = computed<ComboOption[]>(() => (options.value?.moneyAccounts ?? []).map((a) => ({ value: a.id, label: `${a.code} ${a.name}` })))

async function askConvert() {
  convDate.value = todayIso(); convDue.value = ''; convPaid.value = null; convMoney.value = null
  convError.value = null; convErrs.value = {}; convOpen.value = true
  if (!options.value) {
    try {
      options.value = await api.get<InvoiceOptions>('/invoices/options')
    } catch (e) { convError.value = errorText.of(e); return }
  }
  const w = options.value.warehouses
  if (!convWarehouse.value && w.length === 1) convWarehouse.value = String(w[0]!.id)
  if (options.value.moneyAccounts.length === 1) convMoney.value = options.value.moneyAccounts[0]!.id
}

async function doConvert() {
  convError.value = null
  const e: Record<string, string> = {}
  if (!convDate.value) e.date = t('invoices.check.dateRequired')
  if (convDue.value && convDate.value && convDue.value < convDate.value) e.dueDate = t('invoices.check.dueBefore')
  if (!convWarehouse.value) e.warehouseId = t('invoices.check.warehouseRequired')
  if ((convPaid.value ?? 0) > (quote.value?.total ?? 0)) e.paidAmount = t('invoices.check.paidMore')
  if ((convPaid.value ?? 0) > 0 && convMoney.value === null) e.moneyAccountId = t('invoices.check.moneyRequired')
  convErrs.value = e
  if (Object.keys(e).length) return
  convBusy.value = true
  try {
    const res = await api.post<{ quote: Quote; invoice: { id: number; number: number } }>(`/quotes/${route.params.id}/convert`, {
      date: convDate.value, dueDate: convDue.value || null, warehouseId: Number(convWarehouse.value),
      paidAmount: convPaid.value ?? 0, moneyAccountId: (convPaid.value ?? 0) > 0 ? Number(convMoney.value) : null,
    })
    convOpen.value = false
    notify.success(t('invoices.quotes.toast.converted', { number: fmt.money(res.invoice.number) }))
    stampSound()
    await router.push(`/invoices/${res.invoice.id}`)
  } catch (err) {
    const x = toApiError(err)
    if (x.status === 422 && Object.keys(x.errors).length) {
      for (const [k, msgs] of Object.entries(x.errors)) convErrs.value[k] = errorText.text(msgs[0] ?? '')
      const known = ['date', 'dueDate', 'warehouseId', 'paidAmount', 'moneyAccountId']
      const other = Object.entries(x.errors).filter(([k]) => !known.includes(k))
      if (other.length) convError.value = errorText.text(other[0]![1][0] ?? '')
    } else {
      convError.value = errorText.of(err)
    }
  } finally {
    convBusy.value = false
  }
}

const statusClass = computed(() => (({
  open: 'bg-indigo-50 text-indigo-700', expired: 'bg-amber-50 text-amber-700', converted: 'bg-emerald-50 text-emerald-700', cancelled: 'bg-slate-100 text-slate-500',
} as Record<string, string>)[state.value] ?? 'bg-slate-100 text-slate-600'))
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <NuxtLink to="/invoices/quotes" class="text-sm text-indigo-700 hover:underline">{{ $t('invoices.quotes.back') }}</NuxtLink>
        <h1 class="mt-1 flex flex-wrap items-center gap-3 text-2xl font-bold text-slate-900">
          <span v-if="quote">{{ $t('invoices.quotes.one') }} — {{ $t('invoices.number', { n: fmt.money(quote.number) }) }}</span>
          <span v-else>{{ $t('invoices.quotes.detailTitle') }}</span>
          <span v-if="quote" class="rounded-full px-2.5 py-0.5 text-xs font-medium" :class="statusClass">{{ $t(`invoices.quotes.status.${state}`) }}</span>
        </h1>
      </div>
      <div v-if="quote" class="flex flex-wrap items-start gap-2">
        <NuxtLink :to="`/invoices/quotes/print/${quote.id}`"><AppButton type="button" variant="secondary"><AppIcon name="download" />{{ $t('invoices.print.open') }}</AppButton></NuxtLink>
        <NuxtLink v-if="canManage" :to="`/invoices/quotes/new?from=${quote.id}`"><AppButton type="button" variant="secondary">{{ $t('invoices.quotes.copy') }}</AppButton></NuxtLink>
        <template v-if="isOpen && canManage">
          <AppButton variant="secondary" @click="askCancel">{{ $t('invoices.quotes.cancel.button') }}</AppButton>
          <AppButton @click="askConvert">{{ $t('invoices.quotes.convert.button') }}</AppButton>
        </template>
      </div>
    </div>

    <ErrorToast v-if="error" :message="error" />
    <div v-if="!quote && !error" role="status" class="space-y-2 rounded-xl bg-surface p-5">
      <div v-for="i in 5" :key="i" class="h-8 animate-pulse rounded bg-slate-100" />
    </div>

    <template v-if="quote">
      <AppAlert v-if="quote.status === 'cancelled'" kind="warning">{{ $t('invoices.quotes.cancel.done', { reason: quote.cancelReason ?? '' }) }}</AppAlert>
      <AppAlert v-else-if="quote.status === 'converted' && quote.invoiceId" kind="info">
        {{ $t('invoices.quotes.convert.done') }}
        <AppAlertLink :to="`/invoices/${quote.invoiceId}`">{{ $t('invoices.quotes.invoiceNo', { n: fmt.money(quote.invoiceNumber) }) }}</AppAlertLink>
      </AppAlert>
      <AppAlert v-else-if="state === 'expired'" kind="warning">{{ $t('invoices.quotes.expiredNote') }}</AppAlert>

      <div class="grid gap-3 rounded-xl bg-surface p-4 text-sm sm:grid-cols-3">
        <div><div class="text-xs text-slate-500">{{ $t('invoices.date') }}</div><b dir="ltr">{{ fmt.date(quote.date) }}</b></div>
        <div><div class="text-xs text-slate-500">{{ $t('invoices.quotes.validUntil') }}</div><b dir="ltr">{{ quote.validUntil ? fmt.date(quote.validUntil) : '—' }}</b></div>
        <div><div class="text-xs text-slate-500">{{ $t('invoices.partyLabel.sale') }}</div><b>{{ quote.partyName }}</b></div>
        <div v-if="quote.description" class="sm:col-span-3"><div class="text-xs text-slate-500">{{ $t('inventory.doc.description') }}</div>{{ quote.description }}</div>
      </div>

      <div class="overflow-x-auto rounded-xl bg-surface">
        <table class="w-full min-w-150 text-sm">
          <thead class="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th class="px-4 py-3 text-start font-medium">{{ $t('inventory.product.one') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.qty') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.unitPrice') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.discount') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('invoices.lineTotal') }}</th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="(l, i) in quote.lines" :key="i" class="border-t border-slate-100">
            <td class="px-4 py-2.5">{{ l.name }} <span class="text-slate-400" dir="ltr">{{ l.code }}</span></td>
            <td class="px-4 py-2.5 text-center tabular-nums"><span dir="ltr">{{ qty(l.qty) }}</span> <span class="text-xs text-slate-500">{{ l.unit }}</span></td>
            <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ fmt.money(l.unitPrice) }}</td>
            <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ l.discount ? fmt.money(l.discount) : '—' }}</td>
            <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ fmt.money(l.net) }}</td>
          </tr>
          </tbody>
        </table>
      </div>

      <dl class="ms-auto max-w-sm space-y-2 rounded-xl bg-surface p-4 text-sm">
        <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.gross') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(quote.grossTotal) }}</dd></div>
        <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.discountTotal') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(quote.discountTotal) }}</dd></div>
        <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.net') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(quote.netTotal) }}</dd></div>
        <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.vat') }} (<span dir="ltr">{{ qty(quote.vatRate) }}%</span>)</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(quote.vatAmount) }}</dd></div>
        <div class="flex justify-between border-t border-slate-200 pt-2 text-base font-bold"><dt>{{ $t('invoices.total') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(quote.total) }}</dd></div>
      </dl>
      <p class="text-xs text-slate-500">{{ $t('invoices.quotes.noEditNote') }}</p>
    </template>

    <AppModal v-model:open="cancelOpen" :title="$t('invoices.quotes.cancel.title')">
      <form id="cancel-quote" class="space-y-4" novalidate @submit.prevent="doCancel">
        <ErrorToast v-if="cancelError" :message="cancelError" />
        <p class="text-sm text-slate-700">{{ $t('invoices.quotes.cancel.help') }}</p>
        <AppInput v-model="reason" :label="$t('invoices.cancel.reason')" :error="cancelErr" :autofocus="true" />
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="cancelOpen = false">{{ $t('common.cancel') }}</AppButton>
        <AppButton type="submit" form="cancel-quote" variant="danger" :loading="cancelBusy">{{ $t('invoices.quotes.cancel.confirm') }}</AppButton>
      </template>
    </AppModal>

    <AppModal v-model:open="convOpen" :title="$t('invoices.quotes.convert.title')">
      <form id="convert-quote" class="space-y-4" novalidate @submit.prevent="doConvert">
        <ErrorToast v-if="convError" :message="convError" />
        <p class="text-sm text-slate-700">{{ $t('invoices.quotes.convert.help') }}</p>
        <div v-if="!options && !convError" role="status" class="space-y-2"><div v-for="i in 3" :key="i" class="h-10 animate-pulse rounded bg-slate-100" /></div>
        <template v-if="options">
          <DateInput v-model="convDate" :label="$t('invoices.date')" :error="convErrs.date" />
          <DateInput v-model="convDue" :label="$t('invoices.dueDate')" :hint="$t('invoices.dueDateHint')" :error="convErrs.dueDate" />
          <AppSelect v-model="convWarehouse" :label="$t('inventory.warehouse.one')" :options="warehouseOptions" :placeholder="$t('inventory.doc.chooseWarehouse')" :error="convErrs.warehouseId" />
          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('invoices.paidNow') }}</label>
            <MoneyInput v-model="convPaid" :invalid="!!convErrs.paidAmount" :aria-label="$t('invoices.paidNow')" placeholder="0" />
            <p v-if="convErrs.paidAmount" class="mt-1 text-xs text-red-600">{{ convErrs.paidAmount }}</p>
            <p v-else class="mt-1 text-xs text-slate-500">{{ $t('invoices.paidNowHint.sale') }}</p>
          </div>
          <div v-if="(convPaid ?? 0) > 0 || convErrs.moneyAccountId">
            <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('invoices.moneyAccount') }}</label>
            <ComboBox v-model="convMoney" :options="moneyOptions" :invalid="!!convErrs.moneyAccountId" :aria-label="$t('invoices.moneyAccount')" :placeholder="$t('entries.form.searchAccount')" />
            <p v-if="convErrs.moneyAccountId" class="mt-1 text-xs text-red-600">{{ convErrs.moneyAccountId }}</p>
          </div>
        </template>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="convOpen = false">{{ $t('common.cancel') }}</AppButton>
        <AppButton type="submit" form="convert-quote" :loading="convBusy">{{ $t('invoices.quotes.convert.confirm') }}</AppButton>
      </template>
    </AppModal>
  </div>
</template>