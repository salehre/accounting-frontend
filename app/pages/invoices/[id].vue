<script setup lang="ts">
import type { Invoice } from '~/types/invoices'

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
      <AppButton v-if="inv && inv.status === 'posted' && canManage" variant="secondary" @click="askCancel">{{ $t('invoices.cancel.button') }}</AppButton>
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
          </tr>
          </thead>
          <tbody>
          <tr v-for="(l, i) in inv.lines" :key="i" class="border-t border-slate-100">
            <td class="px-4 py-2.5">{{ l.name }} <span class="text-slate-400" dir="ltr">{{ l.code }}</span></td>
            <td class="px-4 py-2.5 tabular-nums"><span dir="ltr">{{ qty(l.qty) }}</span> <span class="text-xs text-slate-500">{{ l.unit }}</span></td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ fmt.money(l.unitPrice) }}</td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ l.discount ? fmt.money(l.discount) : '—' }}</td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ fmt.money(l.net) }}</td>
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
      <p class="text-xs text-slate-500">{{ $t('invoices.noEditNote') }}</p>
    </template>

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