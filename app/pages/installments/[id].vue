<script setup lang="ts">
import type { ComboOption } from '~/types/api'
import type { InstallmentOptions, InstallmentPlan, InstallmentRow } from '~/types/installments'

const { t } = useI18n()
const api = useApi()
const route = useRoute()
const notify = useNotify()
const session = useSessionStore()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('installments.detail.title')) })

const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const canManage = computed(() => session.can('installments.manage') && !session.readOnly)
const plan = ref<InstallmentPlan | null>(null)
const error = ref<string | null>(null)
const active = computed(() => plan.value?.status === 'active')
const base = computed(() => `/installments/${route.params.id}`)

async function load() {
  try { plan.value = await api.get<InstallmentPlan>(base.value) } catch (e) { error.value = errorText.of(e) }
}
onMounted(load)

const rowState = (r: InstallmentRow) => (r.paid ? 'paid' : r.overdue ? 'overdue' : 'unpaid')
const badgeClass = (s: string) => ({ paid: 'bg-emerald-50 text-emerald-700', overdue: 'bg-red-50 text-red-700', unpaid: 'bg-slate-100 text-slate-600' }[s] ?? '')

// ---- pay
const payOpen = ref(false)
const payNo = ref(0)
const payDate = ref(todayIso())
const payMoney = ref<number | string | null>(null)
const payBusy = ref(false)
const payError = ref<string | null>(null)
const payErrs = ref<Record<string, string | null>>({})
const options = ref<InstallmentOptions | null>(null)
const moneyOptions = computed<ComboOption[]>(() => (options.value?.moneyAccounts ?? []).map((a) => ({ value: a.id, label: `${a.code} ${a.name}` })))

async function askPay(r: InstallmentRow) {
  payNo.value = r.no
  payDate.value = todayIso()
  payMoney.value = null
  payError.value = null
  payErrs.value = {}
  payOpen.value = true
  if (!options.value) {
    try { options.value = await api.get<InstallmentOptions>('/installments/options') } catch (e) { payError.value = errorText.of(e); return }
  }
  if (options.value.moneyAccounts.length === 1) payMoney.value = options.value.moneyAccounts[0]!.id
}
async function doPay() {
  payError.value = null
  const e: Record<string, string> = {}
  if (!payDate.value) e.date = t('invoices.check.dateRequired')
  if (payMoney.value === null) e.moneyAccountId = t('installments.check.moneyRequired')
  payErrs.value = e
  if (Object.keys(e).length) return
  payBusy.value = true
  try {
    plan.value = await api.post<InstallmentPlan>(`${base.value}/installments/${payNo.value}/pay`, { date: payDate.value, moneyAccountId: Number(payMoney.value) })
    payOpen.value = false
    notify.success(t('installments.toast.paid', { n: fmt.money(payNo.value) }))
    stampSound()
  } catch (err) {
    const a = toApiError(err)
    if (a.status === 422 && Object.keys(a.errors).length) {
      for (const [k, msgs] of Object.entries(a.errors)) payErrs.value[k] = errorText.text(msgs[0] ?? '')
      if (!Object.keys(a.errors).some((k) => ['date', 'moneyAccountId'].includes(k))) payError.value = errorText.of(err)
    } else {
      payError.value = errorText.of(err)
    }
  } finally {
    payBusy.value = false
  }
}

// ---- take a payment back
const undoOpen = ref(false)
const undoNo = ref(0)
const undoBusy = ref(false)
const undoError = ref<string | null>(null)
function askUndo(r: InstallmentRow) { undoNo.value = r.no; undoError.value = null; undoOpen.value = true }
async function doUndo() {
  undoBusy.value = true
  undoError.value = null
  try {
    plan.value = await api.post<InstallmentPlan>(`${base.value}/installments/${undoNo.value}/undo`, {})
    undoOpen.value = false
    notify.success(t('installments.toast.undone', { n: fmt.money(undoNo.value) }))
  } catch (e) { undoError.value = errorText.of(e) } finally { undoBusy.value = false }
}

// ---- cancel the plan
const cancelOpen = ref(false)
const reason = ref('')
const cancelBusy = ref(false)
const cancelError = ref<string | null>(null)
const cancelErr = ref<string | null>(null)
function askCancel() { reason.value = ''; cancelError.value = null; cancelErr.value = null; cancelOpen.value = true }
async function doCancel() {
  cancelError.value = null
  cancelErr.value = null
  if (reason.value.trim().length < 3) { cancelErr.value = t('installments.cancel.reasonShort'); return }
  cancelBusy.value = true
  try {
    plan.value = await api.post<InstallmentPlan>(`${base.value}/cancel`, { reason: reason.value.trim() })
    cancelOpen.value = false
    notify.success(t('installments.toast.cancelled'))
  } catch (e) { cancelError.value = errorText.of(e) } finally { cancelBusy.value = false }
}
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-4">
    <NuxtLink to="/installments" class="text-sm text-indigo-700 hover:underline">{{ $t('installments.back') }}</NuxtLink>
    <ErrorToast v-if="error" :message="error" />
    <div v-if="!plan && !error" role="status" class="space-y-3 rounded-xl bg-surface p-5">
      <div v-for="i in 5" :key="i" class="h-10 animate-pulse rounded bg-slate-100" />
    </div>

    <template v-if="plan">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 class="text-2xl font-bold text-slate-900">{{ plan.title }}</h1>
          <p class="mt-1 text-sm text-slate-600">
            {{ $t(`installments.kind.${plan.kind}`) }} · {{ $t('installments.planNo', { n: fmt.money(plan.number) }) }}
            <template v-if="plan.partyName"> · {{ plan.partyName }}</template>
          </p>
        </div>
        <AppButton v-if="canManage && active && plan.paidCount === 0" variant="danger" type="button" @click="askCancel">{{ $t('installments.cancel.button') }}</AppButton>
      </div>

      <AppAlert v-if="plan.status === 'cancelled'" kind="warning">{{ $t('installments.detail.cancelled', { reason: plan.cancelReason ?? '' }) }}</AppAlert>
      <AppAlert v-else-if="plan.settled" kind="success">{{ $t('installments.detail.settled') }}</AppAlert>

      <dl class="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
        <div class="rounded-xl bg-surface p-4"><dt class="text-xs text-slate-500">{{ $t('installments.detail.principal') }}</dt><dd class="mt-1 font-bold tabular-nums" dir="ltr">{{ fmt.money(plan.principal) }}</dd></div>
        <div class="rounded-xl bg-surface p-4"><dt class="text-xs text-slate-500">{{ $t('installments.detail.interestTotal') }}</dt><dd class="mt-1 font-bold tabular-nums" dir="ltr">{{ fmt.money(plan.interestTotal) }}</dd></div>
        <div class="rounded-xl bg-surface p-4"><dt class="text-xs text-slate-500">{{ $t('installments.detail.paid') }}</dt><dd class="mt-1 font-bold tabular-nums">{{ $t('installments.progress', { paid: fmt.money(plan.paidCount), count: fmt.money(plan.count) }) }}</dd></div>
        <div class="rounded-xl bg-surface p-4"><dt class="text-xs text-slate-500">{{ $t('installments.detail.remaining') }}</dt><dd class="mt-1 font-bold tabular-nums" dir="ltr">{{ active ? fmt.money(plan.remaining) : '—' }}</dd></div>
      </dl>
      <p v-if="plan.note" class="text-sm text-slate-600">{{ plan.note }}</p>

      <div class="overflow-x-auto rounded-xl bg-surface">
        <table class="w-full min-w-170 text-sm">
          <thead class="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th class="px-4 py-3 text-start font-medium">{{ $t('installments.table.no') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('installments.table.due') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('installments.table.amount') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('installments.table.principal') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('installments.table.interest') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('installments.col.status') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('installments.detail.action') }}</th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="r in plan.installments" :key="r.no" class="border-t border-slate-100">
            <td class="px-4 py-2.5 tabular-nums">{{ fmt.money(r.no) }}</td>
            <td class="whitespace-nowrap px-4 py-2.5 text-center" dir="ltr">{{ fmt.date(r.dueDate) }}</td>
            <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ fmt.money(r.amount) }}</td>
            <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ fmt.money(r.principalPart) }}</td>
            <td class="px-4 py-2.5 text-center tabular-nums" dir="ltr">{{ fmt.money(r.interestPart) }}</td>
            <td class="px-4 py-2.5">
              <div class="flex flex-col items-center gap-1">
                <span class="rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap" :class="badgeClass(rowState(r))">{{ $t(`installments.state.${rowState(r)}`) }}</span>
                <span v-if="r.paidDate" class="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-slate-600" dir="ltr">{{ fmt.date(r.paidDate) }}</span>
              </div>
            </td>
            <td class="px-4 py-2.5 text-center">
              <template v-if="canManage && active">
                <AppButton v-if="!r.paid" type="button" @click="askPay(r)">{{ $t(`installments.detail.pay.${plan.kind}`) }}</AppButton>
                <button v-else type="button" class="text-sm text-slate-500 hover:text-red-600 hover:underline" @click="askUndo(r)">{{ $t('installments.detail.undo') }}</button>
              </template>
              <NuxtLink v-else-if="r.entryId" :to="`/entries/${r.entryId}`" class="text-indigo-700 hover:underline">{{ $t('installments.detail.entry') }}</NuxtLink>
            </td>
          </tr>
          </tbody>
        </table>
      </div>
    </template>

    <AppModal v-model:open="payOpen" :title="$t('installments.pay.title')">
      <form id="pay-installment" class="space-y-4" novalidate @submit.prevent="doPay">
        <ErrorToast v-if="payError" :message="payError" />
        <p class="text-sm text-slate-700">{{ $t(`installments.pay.help.${plan?.kind ?? 'loan'}`, { n: fmt.money(payNo) }) }}</p>
        <div v-if="!options && !payError" role="status" class="space-y-2"><div v-for="i in 2" :key="i" class="h-10 animate-pulse rounded bg-slate-100" /></div>
        <template v-if="options">
          <DateInput v-model="payDate" :label="$t('installments.pay.date')" :error="payErrs.date" />
          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('installments.pay.money') }}</label>
            <ComboBox v-model="payMoney" :options="moneyOptions" :invalid="!!payErrs.moneyAccountId" :aria-label="$t('installments.pay.money')" :placeholder="$t('entries.form.searchAccount')" />
            <p v-if="payErrs.moneyAccountId" class="mt-1 text-xs text-red-600">{{ payErrs.moneyAccountId }}</p>
          </div>
        </template>
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="payOpen = false">{{ $t('common.cancel') }}</AppButton>
        <AppButton type="submit" form="pay-installment" :loading="payBusy">{{ $t('installments.pay.confirm') }}</AppButton>
      </template>
    </AppModal>

    <AppModal v-model:open="undoOpen" :title="$t('installments.undo.title')">
      <div class="space-y-3">
        <ErrorToast v-if="undoError" :message="undoError" />
        <p class="text-sm text-slate-700">{{ $t('installments.undo.help', { n: fmt.money(undoNo) }) }}</p>
      </div>
      <template #footer>
        <AppButton variant="secondary" @click="undoOpen = false">{{ $t('common.cancel') }}</AppButton>
        <AppButton variant="danger" :loading="undoBusy" @click="doUndo">{{ $t('installments.undo.confirm') }}</AppButton>
      </template>
    </AppModal>

    <AppModal v-model:open="cancelOpen" :title="$t('installments.cancel.title')">
      <form id="cancel-plan" class="space-y-4" novalidate @submit.prevent="doCancel">
        <ErrorToast v-if="cancelError" :message="cancelError" />
        <p class="text-sm text-slate-700">{{ $t('installments.cancel.help') }}</p>
        <AppInput v-model="reason" :label="$t('installments.cancel.reason')" :error="cancelErr" :autofocus="true" />
      </form>
      <template #footer>
        <AppButton variant="secondary" @click="cancelOpen = false">{{ $t('common.cancel') }}</AppButton>
        <AppButton type="submit" form="cancel-plan" variant="danger" :loading="cancelBusy">{{ $t('installments.cancel.confirm') }}</AppButton>
      </template>
    </AppModal>
  </div>
</template>