<script setup lang="ts">
import type { ComboOption } from '~/types/api'
import type { Invoice, InvoiceOptions } from '~/types/invoices'

const { t, locale } = useI18n()
const api = useApi()
const route = useRoute()
const notify = useNotify()
const session = useSessionStore()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('invoices.detailTitle')) })

const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const canManage = computed(() => session.can('invoices.manage') && !session.readOnly)
const inv = ref<Invoice | null>(null)
const error = ref<string | null>(null)
const qty = (v: string | number) => formatQty(v, locale.value)

async function load() {
  try { inv.value = await api.get<Invoice>(`/invoices/${route.params.id}`) } catch (e) { error.value = errorText.of(e) }
}
onMounted(load)

// ---- return of goods
const retOpen = ref(false)
const retDate = ref(todayIso())
const retQty = ref<string[]>([])
const retRefund = ref<number | null>(null)
const retMoney = ref<number | string | null>(null)
const retNote = ref('')
const retRequestId = ref('')
const retBusy = ref(false)
const retError = ref<string | null>(null)
const retErrs = ref<Record<string, string | null>>({})
const moneyOptions = ref<ComboOption[]>([])
const leftOf = (l: NonNullable<Invoice['lines']>[number]) => Math.max(0, Number(l.qty) - Number(l.returnedQty))
const canReturn = computed(() => inv.value?.status === 'posted' && canManage.value && (inv.value.lines ?? []).some((l) => leftOf(l) > 0))

async function askReturn() {
  retDate.value = todayIso(); retQty.value = (inv.value?.lines ?? []).map(() => ''); retRefund.value = null; retMoney.value = null; retNote.value = ''
  retRequestId.value = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  retError.value = null; retErrs.value = {}; retOpen.value = true
  if (!moneyOptions.value.length) {
    try {
      const o = await api.get<InvoiceOptions>('/invoices/options')
      moneyOptions.value = o.moneyAccounts.map((a) => ({ value: a.id, label: `${a.code} ${a.name}` }))
    } catch { /* the refund is optional: the form still works */ }
  }
}

async function doReturn() {
  retError.value = null
  const e: Record<string, string> = {}
  const lines: Array<{ invoiceLineId: number; qty: number }> = []
  ;(inv.value?.lines ?? []).forEach((l, i) => {
    const raw = (retQty.value[i] ?? '').trim()
    if (raw === '') return
    const q = parseQty(raw)
    if (q === null) e[`lines.${lines.length}.qty`] = t('invoices.check.qtyInvalid')
    else if (q > leftOf(l)) e[`lines.${lines.length}.qty`] = t('serverMsg.returnTooMuch', { qty: qty(String(leftOf(l))) })
    lines.push({ invoiceLineId: l.id, qty: q ?? 0 })
  })
  if (!lines.length) e.lines = t('invoices.ret.nothing')
  if (!retDate.value) e.date = t('invoices.check.dateRequired')
  if ((retRefund.value ?? 0) > 0 && retMoney.value === null) e.moneyAccountId = t('invoices.check.moneyRequired')
  if (Object.keys(e).length) { retErrs.value = e; return }
  retBusy.value = true
  try {
    await api.post(`/invoices/${route.params.id}/returns`, {
      date: retDate.value, lines, refundAmount: retRefund.value ?? 0, moneyAccountId: (retRefund.value ?? 0) > 0 ? Number(retMoney.value) : null,
      description: retNote.value.trim() || null, requestId: retRequestId.value,
    })
    retOpen.value = false
    notify.success(t('invoices.ret.done'))
    stampSound()
    await load()
  } catch (err) {
    const x = toApiError(err)
    if (x.status === 422 && Object.keys(x.errors).length) {
      const mapped: Record<string, string | null> = {}
      for (const [k, msgs] of Object.entries(x.errors)) mapped[k] = errorText.text(msgs[0] ?? '')
      // the server counts only the lines that were sent: map them back to the rows of the form
      retErrs.value = mapped
      if (mapped.lines) retError.value = mapped.lines
    } else if (x.status === 409) {
      retOpen.value = false
      notify.error(errorText.of(err))
      await load()
    } else {
      retError.value = errorText.of(err)
    }
  } finally {
    retBusy.value = false
  }
}
// the error of the n-th SENT line belongs to the n-th row that has a quantity
const sentIndex = (i: number) => retQty.value.slice(0, i).filter((q) => q.trim() !== '').length
const lineErr = (i: number, field: string) => (retQty.value[i] ?? '').trim() === '' ? null : retErrs.value[`lines.${sentIndex(i)}.${field}`]

// ---- cancel
const cancelOpen = ref(false)
const reason = ref('')
const cancelDate = ref(todayIso())
const cancelBusy = ref(false)
const cancelError = ref<string | null>(null)
const cancelErrs = ref<Record<string, string | null>>({})

function askCancel() { reason.value = ''; cancelDate.value = todayIso(); cancelError.value = null; cancelErrs.value = {}; cancelOpen.value = true }
async function doCancel() {
  cancelError.value = null
  cancelErrs.value = {}
  if (reason.value.trim().length < 5) cancelErrs.value.reason = t('invoices.cancel.reasonShort')
  if (!cancelDate.value) cancelErrs.value.date = t('invoices.check.dateRequired')
  if (Object.keys(cancelErrs.value).length) return
  cancelBusy.value = true
  try {
    inv.value = await api.post<Invoice>(`/invoices/${route.params.id}/cancel`, { reason: reason.value.trim(), date: cancelDate.value })
    cancelOpen.value = false
    notify.success(t('invoices.toast.cancelled', { number: fmt.money(inv.value.number) }))
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422 && Object.keys(err.errors).length) {
      for (const [k, msgs] of Object.entries(err.errors)) cancelErrs.value[k] = errorText.text(msgs[0] ?? '')
      if (cancelErrs.value.lines) { cancelError.value = cancelErrs.value.lines; delete cancelErrs.value.lines }
    } else if (err.status === 409) {
      cancelOpen.value = false
      notify.error(errorText.of(e))
      await load()
    } else {
      cancelError.value = errorText.of(e)
    }
  } finally {
    cancelBusy.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <NuxtLink to="/invoices" class="text-sm text-indigo-700 hover:underline">{{ $t('invoices.back') }}</NuxtLink>
        <h1 class="mt-1 text-2xl font-bold text-slate-900">
          <template v-if="inv">{{ $t(`invoices.kind.${inv.kind}`) }} — {{ $t('invoices.number', { n: fmt.money(inv.number) }) }}</template>
          <template v-else>{{ $t('invoices.detailTitle') }}</template>
        </h1>
      </div>
      <div v-if="inv" class="flex flex-wrap items-start gap-2">
        <NuxtLink :to="`/invoices/print/${inv.id}`"><AppButton type="button" variant="secondary"><AppIcon name="download" />{{ $t('invoices.print.open') }}</AppButton></NuxtLink>
        <InvoiceExportButtons :path="`/invoices/${inv.id}/export`" />
      </div>
      <div v-if="inv && inv.status === 'posted' && canManage" class="flex gap-2">
        <AppButton v-if="canReturn" variant="secondary" @click="askReturn">{{ $t(`invoices.ret.button.${inv.kind}`) }}</AppButton>
        <AppButton variant="secondary" @click="askCancel">{{ $t('invoices.cancel.button') }}</AppButton>
      </div>
    </div>

    <ErrorToast v-if="error" :message="error" />
    <div v-if="!inv && !error" role="status" class="space-y-2 rounded-xl bg-surface p-5">
      <div v-for="i in 5" :key="i" class="h-8 animate-pulse rounded bg-slate-100" />
    </div>

    <template v-if="inv">
      <AppAlert v-if="inv.status === 'cancelled'" kind="warning">
        {{ $t('invoices.cancel.done', { reason: inv.cancelReason ?? '' }) }}
        <NuxtLink v-if="inv.reversalEntryId" :to="`/entries/${inv.reversalEntryId}`" class="underline">{{ $t('invoices.cancel.reversal') }}</NuxtLink>
      </AppAlert>

      <div class="grid gap-3 rounded-xl bg-surface p-4 text-sm sm:grid-cols-4">
        <div><div class="text-xs text-slate-500">{{ $t('invoices.date') }}</div><b dir="ltr">{{ fmt.date(inv.date) }}</b></div>
        <div><div class="text-xs text-slate-500">{{ $t('invoices.dueDate') }}</div><b dir="ltr">{{ inv.dueDate ? fmt.date(inv.dueDate) : '—' }}</b></div>
        <div><div class="text-xs text-slate-500">{{ $t(`invoices.partyLabel.${inv.kind}`) }}</div><b>{{ inv.partyName }}</b></div>
        <div><div class="text-xs text-slate-500">{{ $t('inventory.warehouse.one') }}</div><b>{{ inv.warehouseName }}</b></div>
        <div v-if="inv.entryId">
          <div class="text-xs text-slate-500">{{ $t('inventory.doc.entry') }}</div>
          <NuxtLink :to="`/entries/${inv.entryId}`" class="text-indigo-700 hover:underline">{{ $t('inventory.doc.entryNo', { n: fmt.money(inv.entryNumber) }) }}</NuxtLink>
        </div>
        <div v-if="inv.description" class="sm:col-span-4"><div class="text-xs text-slate-500">{{ $t('inventory.doc.description') }}</div>{{ inv.description }}</div>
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
            <th class="px-4 py-3 font-medium">{{ $t('invoices.ret.returned') }}</th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="(l, i) in inv.lines" :key="i" class="border-t border-slate-100">
            <td class="px-4 py-2.5">{{ l.name }} <span class="text-slate-400" dir="ltr">{{ l.code }}</span></td>
            <td class="px-4 py-2.5 tabular-nums"><span dir="ltr">{{ qty(l.qty) }}</span> <span class="text-xs text-slate-500">{{ l.unit }}</span></td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ fmt.money(l.unitPrice) }}</td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ l.discount ? fmt.money(l.discount) : '—' }}</td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ fmt.money(l.net) }}</td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ Number(l.returnedQty) ? qty(l.returnedQty) : '—' }}</td>
          </tr>
          </tbody>
        </table>
      </div>

      <dl class="ms-auto max-w-sm space-y-2 rounded-xl bg-surface p-4 text-sm">
        <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.gross') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(inv.grossTotal) }}</dd></div>
        <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.discountTotal') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(inv.discountTotal) }}</dd></div>
        <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.net') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(inv.netTotal) }}</dd></div>
        <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.vat') }} (<span dir="ltr">{{ qty(inv.vatRate) }}%</span>)</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(inv.vatAmount) }}</dd></div>
        <div class="flex justify-between border-t border-slate-200 pt-2 text-base font-bold"><dt>{{ $t('invoices.total') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(inv.total) }}</dd></div>
        <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.paid') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(inv.paidAmount) }}</dd></div>
        <div class="flex justify-between"><dt class="text-slate-600">{{ $t('invoices.remaining') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(inv.remaining) }}</dd></div>
        <div v-if="inv.kind === 'sale'" class="flex justify-between border-t border-slate-200 pt-2 text-xs text-slate-500"><dt>{{ $t('invoices.cost') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(inv.costTotal) }}</dd></div>
        <div v-if="inv.kind === 'sale'" class="flex justify-between text-xs text-slate-500"><dt>{{ $t('invoices.profit') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(inv.netTotal - inv.costTotal) }}</dd></div>
      </dl>
      <div v-if="inv.returns?.length" class="rounded-xl bg-surface p-4">
        <h2 class="mb-2 text-sm font-bold text-slate-900">{{ $t(`invoices.ret.list.${inv.kind}`) }}</h2>
        <ul class="divide-y divide-slate-100 text-sm">
          <li v-for="r in inv.returns" :key="r.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>{{ $t('invoices.number', { n: fmt.money(r.number) }) }} — <span dir="ltr">{{ fmt.date(r.date) }}</span></span>
            <span class="tabular-nums" dir="ltr">{{ fmt.money(r.total) }}</span>
            <NuxtLink v-if="r.entryId" :to="`/entries/${r.entryId}`" class="text-indigo-700 hover:underline">{{ $t('inventory.doc.entryNo', { n: fmt.money(r.entryNumber) }) }}</NuxtLink>
          </li>
        </ul>
      </div>
      <p class="text-xs text-slate-500">{{ $t('invoices.noEditNote') }}</p>
    </template>

    <AppModal v-model:open="retOpen" :title="inv ? $t(`invoices.ret.title.${inv.kind}`) : ''" size="lg">
      <form id="return-invoice" class="space-y-4" novalidate @submit.prevent="doReturn">
        <ErrorToast v-if="retError" :message="retError" />
        <p class="text-sm text-slate-700">{{ inv?.kind === 'sale' ? $t('invoices.ret.helpSale') : $t('invoices.ret.helpPurchase') }}</p>
        <DateInput v-model="retDate" :label="$t('invoices.ret.date')" :error="retErrs.date" />
        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="w-full min-w-120 text-sm">
            <thead class="bg-slate-50 text-xs text-slate-500">
            <tr><th class="px-3 py-2 text-start font-medium">{{ $t('inventory.product.one') }}</th><th class="px-3 py-2 font-medium">{{ $t('invoices.ret.left') }}</th><th class="w-36 px-3 py-2 font-medium">{{ $t('invoices.ret.qty') }}</th></tr>
            </thead>
            <tbody>
            <tr v-for="(l, i) in inv?.lines ?? []" :key="l.id" class="border-t border-slate-100 align-top">
              <td class="px-3 py-2">{{ l.name }}</td>
              <td class="px-3 py-2 text-center tabular-nums" dir="ltr">{{ qty(String(leftOf(l))) }} <span class="text-xs text-slate-500">{{ l.unit }}</span></td>
              <td class="px-3 py-2">
                <input v-model="retQty[i]" type="text" inputmode="decimal" dir="ltr" autocomplete="off" :disabled="leftOf(l) <= 0" :aria-label="$t('invoices.ret.qty')"
                       class="block h-10.5 w-full rounded-lg border bg-surface px-3 text-end text-sm tabular-nums outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:bg-slate-50"
                       :class="lineErr(i, 'qty') || lineErr(i, 'invoiceLineId') ? 'border-red-400' : 'border-slate-300 focus:border-indigo-500'">
                <p v-if="lineErr(i, 'qty') || lineErr(i, 'invoiceLineId')" class="mt-1 text-xs text-red-600">{{ lineErr(i, 'qty') || lineErr(i, 'invoiceLineId') }}</p>
              </td>
            </tr>
            </tbody>
          </table>
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t(`invoices.ret.refund.${inv?.kind ?? 'sale'}`) }}</label>
          <MoneyInput v-model="retRefund" :invalid="!!retErrs.refundAmount" :aria-label="$t('invoices.ret.refund.sale')" placeholder="0" />
          <p v-if="retErrs.refundAmount" class="mt-1 text-xs text-red-600">{{ retErrs.refundAmount }}</p>
          <p v-else class="mt-1 text-xs text-slate-500">{{ $t('invoices.ret.refundHint') }}</p>
        </div>
        <div v-if="(retRefund ?? 0) > 0 || retErrs.moneyAccountId">
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('invoices.moneyAccount') }}</label>
          <ComboBox v-model="retMoney" :options="moneyOptions" :invalid="!!retErrs.moneyAccountId" :aria-label="$t('invoices.moneyAccount')" :placeholder="$t('entries.form.searchAccount')" />
          <p v-if="retErrs.moneyAccountId" class="mt-1 text-xs text-red-600">{{ retErrs.moneyAccountId }}</p>
        </div>
        <AppInput v-model="retNote" :label="$t('inventory.doc.description')" />
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="retOpen = false">{{ $t('common.cancel') }}</AppButton>
        <AppButton type="submit" form="return-invoice" :loading="retBusy">{{ $t('invoices.ret.confirm') }}</AppButton>
      </template>
    </AppModal>

    <AppModal v-model:open="cancelOpen" :title="$t('invoices.cancel.title')">
      <form id="cancel-invoice" class="space-y-4" novalidate @submit.prevent="doCancel">
        <ErrorToast v-if="cancelError" :message="cancelError" />
        <p class="text-sm text-slate-700">{{ inv?.kind === 'sale' ? $t('invoices.cancel.helpSale') : $t('invoices.cancel.helpPurchase') }}</p>
        <AppInput v-model="reason" :label="$t('invoices.cancel.reason')" :error="cancelErrs.reason" :autofocus="true" />
        <DateInput v-model="cancelDate" :label="$t('invoices.cancel.date')" :error="cancelErrs.date" />
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="cancelOpen = false">{{ $t('common.cancel') }}</AppButton>
        <AppButton type="submit" form="cancel-invoice" variant="danger" :loading="cancelBusy">{{ $t('invoices.cancel.confirm') }}</AppButton>
      </template>
    </AppModal>
  </div>
</template>