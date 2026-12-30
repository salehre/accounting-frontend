<script setup lang="ts">
import type { ComboOption } from '~/types/api'
import type { InstallmentKind, InstallmentOptions, InstallmentPlan } from '~/types/installments'

const { t, locale } = useI18n()
const api = useApi()
const notify = useNotify()
const router = useRouter()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('installments.new.title')) })

const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const newRequestId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

interface Row { dueDate: string; amount: number | null; interest: number | null }

const kind = ref<InstallmentKind>('loan')
const title = ref('')
const partyId = ref<number | null>(null)
const principal = ref<number | null>(null)
const startDate = ref(todayIso())
const receiveNow = ref(true)
const moneyAccountId = ref<number | string | null>(null)
const note = ref('')
const requestId = ref(newRequestId())

// the table maker
const count = ref('12')
const firstDue = ref('')
const totalInterest = ref<number | null>(null)
const rows = ref<Row[]>([])

const options = ref<InstallmentOptions | null>(null)
const loadError = ref<string | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})

const moneyOptions = computed<ComboOption[]>(() => (options.value?.moneyAccounts ?? []).map((a) => ({ value: a.id, label: `${a.code} ${a.name}` })))
const notReady = computed(() => !!options.value && !options.value.ready[kind.value])

onMounted(async () => {
  try {
    options.value = await api.get<InstallmentOptions>('/installments/options')
    if (options.value.moneyAccounts.length === 1) moneyAccountId.value = options.value.moneyAccounts[0]!.id
  } catch (e) {
    loadError.value = errorText.of(e)
  }
})

watch(startDate, (v, old) => { if (!firstDue.value || (old && firstDue.value === addMonthsIso(old, 1, locale.value === 'fa'))) firstDue.value = v ? addMonthsIso(v, 1, locale.value === 'fa') : '' }, { immediate: true })

function make() {
  const e: Record<string, string> = {}
  const n = Number(normalizeDigits(count.value))
  if (!Number.isInteger(n) || n < 1 || n > 360) e.count = t('installments.check.countInvalid')
  if (!firstDue.value) e.firstDue = t('installments.check.firstDueRequired')
  if (!principal.value) e.principal = t('installments.check.principalRequired')
  errs.value = { ...errs.value, count: null, firstDue: null, principal: null, ...e }
  if (Object.keys(e).length) return
  const p = principal.value!
  const interest = totalInterest.value ?? 0
  const pEach = Math.floor(p / n)
  const iEach = Math.floor(interest / n)
  rows.value = Array.from({ length: n }, (_, i) => {
    const last = i === n - 1
    const pp = last ? p - pEach * (n - 1) : pEach
    const ip = last ? interest - iEach * (n - 1) : iEach
    return { dueDate: addMonthsIso(firstDue.value, i, locale.value === 'fa'), amount: pp + ip, interest: ip }
  })
  errs.value.installments = null
}

const sumPrincipal = computed(() => rows.value.reduce((s, r) => s + Math.max(0, (r.amount ?? 0) - (r.interest ?? 0)), 0))
const sumInterest = computed(() => rows.value.reduce((s, r) => s + (r.interest ?? 0), 0))
const sumAmount = computed(() => rows.value.reduce((s, r) => s + (r.amount ?? 0), 0))
const diff = computed(() => (principal.value ?? 0) - sumPrincipal.value)
const partOf = (r: Row) => Math.max(0, (r.amount ?? 0) - (r.interest ?? 0))
function removeRow(i: number) { rows.value.splice(i, 1) }
function addRow() {
  const last = rows.value[rows.value.length - 1]
  rows.value.push({ dueDate: last ? addMonthsIso(last.dueDate, 1, locale.value === 'fa') : firstDue.value, amount: null, interest: null })
}

function check(): boolean {
  const e: Record<string, string> = {}
  if (!title.value.trim()) e.title = t('installments.check.titleRequired')
  if (kind.value === 'sale' && partyId.value === null) e.partyId = t('installments.check.partyRequired')
  if (kind.value === 'loan' && options.value?.loanPayableNeedsParty && partyId.value === null) e.partyId = t('installments.check.lenderRequired')
  if (!principal.value) e.principal = t('installments.check.principalRequired')
  if (!startDate.value) e.startDate = t('installments.check.startRequired')
  if (kind.value === 'loan' && receiveNow.value && moneyAccountId.value === null) e.moneyAccountId = t('installments.check.moneyRequired')
  if (rows.value.length === 0) e.installments = t('installments.check.noRows')
  let prev = startDate.value
  rows.value.forEach((r, i) => {
    if (!r.amount) e[`installments.${i}.amount`] = t('installments.check.amountRequired')
    else if ((r.interest ?? 0) > r.amount) e[`installments.${i}.interest`] = t('installments.check.interestTooBig')
    if (!r.dueDate || r.dueDate < prev) e[`installments.${i}.dueDate`] = t('installments.check.dueOrder')
    else prev = r.dueDate
  })
  if (rows.value.length && !e.installments && diff.value !== 0 && !Object.keys(e).some((k) => k.startsWith('installments.'))) e.installments = t('installments.check.principalMismatch')
  errs.value = e
  return Object.keys(e).length === 0
}

async function submit() {
  formError.value = null
  if (!check()) return
  saving.value = true
  try {
    const plan = await api.post<InstallmentPlan>('/installments', {
      kind: kind.value, title: title.value.trim(), partyId: partyId.value, principal: principal.value, startDate: startDate.value,
      receiveNow: kind.value === 'loan' && receiveNow.value,
      moneyAccountId: kind.value === 'loan' && receiveNow.value ? Number(moneyAccountId.value) : null,
      note: note.value.trim() || null, requestId: requestId.value,
      installments: rows.value.map((r) => ({ dueDate: r.dueDate, amount: r.amount ?? 0, interest: r.interest ?? 0 })),
    })
    notify.success(t('installments.toast.created', { number: fmt.money(plan.number) }))
    stampSound()
    await router.push(`/installments/${plan.id}`)
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422 && Object.keys(err.errors).length) {
      for (const [k, msgs] of Object.entries(err.errors)) errs.value[k] = errorText.text(msgs[0] ?? '')
      const known = ['title', 'partyId', 'principal', 'startDate', 'moneyAccountId', 'installments']
      if (!Object.keys(err.errors).some((k) => known.includes(k) || k.startsWith('installments.'))) formError.value = errorText.of(e)
    } else {
      formError.value = errorText.of(e)
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-4">
    <div>
      <NuxtLink to="/installments" class="text-sm text-indigo-700 hover:underline">{{ $t('installments.back') }}</NuxtLink>
      <h1 class="mt-1 text-2xl font-bold text-slate-900">{{ $t('installments.new.title') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('installments.new.help') }}</p>
    </div>

    <ErrorToast v-if="loadError" :message="loadError" />
    <div v-if="!options && !loadError" role="status" :aria-label="$t('common.loading')" class="space-y-5 rounded-xl bg-surface p-4 sm:p-5">
      <div class="grid gap-3 sm:grid-cols-2">
        <div v-for="n in 2" :key="n" class="rounded-lg border border-slate-200 p-3"><div class="h-4 w-28 animate-pulse rounded bg-slate-200" /><div class="mt-2 h-3 w-4/5 animate-pulse rounded bg-slate-100" /></div>
      </div>
      <div class="grid gap-4 md:grid-cols-2">
        <div>
          <div class="mb-2 h-3.5 w-24 animate-pulse rounded bg-slate-200" />
          <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
          <div class="mt-1.5 h-3 w-3/4 animate-pulse rounded bg-slate-100" />
        </div>
        <div>
          <div class="mb-2 h-3.5 w-28 animate-pulse rounded bg-slate-200" />
          <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
        </div>
        <div>
          <div class="mb-2 h-3.5 w-24 animate-pulse rounded bg-slate-200" />
          <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
          <div class="mt-1.5 h-3 w-2/3 animate-pulse rounded bg-slate-100" />
        </div>
        <div>
          <div class="mb-2 h-3.5 w-24 animate-pulse rounded bg-slate-200" />
          <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
        </div>
      </div>
      <div class="flex items-start gap-2 rounded-lg bg-slate-50 p-4"><div class="mt-1 h-4 size-4 animate-pulse rounded bg-slate-200" /><div class="flex-1"><div class="h-4 w-64 max-w-full animate-pulse rounded bg-slate-200" /><div class="mt-2 h-3 w-4/5 animate-pulse rounded bg-slate-100" /></div></div>
      <div class="space-y-3 rounded-lg border border-slate-200 p-4">
        <div><div class="h-4 w-32 animate-pulse rounded bg-slate-200" /><div class="mt-2 h-3 w-4/5 animate-pulse rounded bg-slate-100" /></div>
        <div class="grid gap-4 md:grid-cols-3">
          <div>
            <div class="mb-2 h-3.5 w-20 animate-pulse rounded bg-slate-200" />
            <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
          </div>
          <div>
            <div class="mb-2 h-3.5 w-28 animate-pulse rounded bg-slate-200" />
            <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
          </div>
          <div>
            <div class="mb-2 h-3.5 w-20 animate-pulse rounded bg-slate-200" />
            <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
            <div class="mt-1.5 h-3 w-3/4 animate-pulse rounded bg-slate-100" />
          </div>
        </div>
        <div class="rounded-lg h-10.5 w-32 animate-pulse bg-slate-200" />
      </div>
      <div>
        <div class="mb-2 h-3.5 w-20 animate-pulse rounded bg-slate-200" />
        <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
      </div>
      <div class="flex justify-end gap-2"><div class="rounded-lg h-10.5 w-20 animate-pulse bg-slate-200" /><div class="rounded-lg h-10.5 w-24 animate-pulse bg-slate-200" /></div>
    </div>

    <form v-if="options" class="space-y-5 rounded-xl bg-surface p-4 sm:p-5" novalidate @submit.prevent="submit">
      <ErrorToast v-if="formError" :message="formError" />

      <div class="grid gap-3 sm:grid-cols-2">
        <button v-for="k in (['loan', 'sale'] as const)" :key="k" type="button" class="rounded-lg border p-3 text-start"
                :class="kind === k ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'" @click="kind = k">
          <div class="font-bold text-slate-900">{{ $t(`installments.kind.${k}`) }}</div>
          <div class="mt-1 text-xs text-slate-600">{{ $t(`installments.kindHelp.${k}`) }}</div>
        </button>
      </div>
      <AppAlert v-if="notReady" kind="warning">
        {{ $t(`installments.new.notReady.${kind}`) }}
        <AppAlertLink :to="kind === 'loan' ? '/installments/settings' : '/invoices/settings'">{{ $t('installments.new.goSettings') }}</AppAlertLink>
      </AppAlert>

      <div class="grid gap-4 md:grid-cols-2">
        <AppInput v-model="title" :label="$t('installments.new.planTitle')" :hint="$t(`installments.new.planTitleHint.${kind}`)" :error="errs.title" />
        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t(`installments.new.party.${kind}`) }}</label>
          <DetailPicker v-model="partyId" :invalid="!!errs.partyId" :aria-label="$t(`installments.new.party.${kind}`)" :placeholder="$t('invoices.searchParty')" />
          <p v-if="errs.partyId" class="mt-1 text-xs text-red-600">{{ errs.partyId }}</p>
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('installments.new.principal') }}</label>
          <MoneyInput v-model="principal" :invalid="!!errs.principal" :aria-label="$t('installments.new.principal')" placeholder="0" />
          <p v-if="errs.principal" class="mt-1 text-xs text-red-600">{{ errs.principal }}</p>
          <p v-else class="mt-1 text-xs text-slate-500">{{ $t(`installments.new.principalHint.${kind}`) }}</p>
        </div>
        <DateInput v-model="startDate" :label="$t('installments.new.startDate')" :error="errs.startDate" />
      </div>

      <div v-if="kind === 'loan'" class="space-y-3 rounded-lg bg-slate-50 p-4">
        <label class="flex items-start gap-2 text-sm text-slate-800">
          <input v-model="receiveNow" type="checkbox" class="mt-1 size-4 rounded border-slate-300">
          <span><span class="font-medium">{{ $t('installments.new.receiveNow') }}</span><br><span class="text-xs text-slate-500">{{ $t('installments.new.receiveNowHint') }}</span></span>
        </label>
        <div v-if="receiveNow">
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('installments.new.moneyAccount') }}</label>
          <ComboBox v-model="moneyAccountId" :options="moneyOptions" :invalid="!!errs.moneyAccountId" :aria-label="$t('installments.new.moneyAccount')" :placeholder="$t('entries.form.searchAccount')" />
          <p v-if="errs.moneyAccountId" class="mt-1 text-xs text-red-600">{{ errs.moneyAccountId }}</p>
        </div>
      </div>

      <div class="space-y-3 rounded-lg border border-slate-200 p-4">
        <div>
          <h2 class="text-sm font-bold text-slate-900">{{ $t('installments.generator.title') }}</h2>
          <p class="mt-1 text-xs text-slate-500">{{ $t('installments.generator.help') }}</p>
        </div>
        <div class="grid gap-4 md:grid-cols-3">
          <AppInput v-model="count" :label="$t('installments.generator.count')" ltr :error="errs.count" />
          <DateInput v-model="firstDue" :label="$t('installments.generator.firstDue')" :error="errs.firstDue" />
          <div>
            <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('installments.generator.interest') }}</label>
            <MoneyInput v-model="totalInterest" :aria-label="$t('installments.generator.interest')" placeholder="0" />
            <p class="mt-1 text-xs text-slate-500">{{ $t('installments.generator.interestHint') }}</p>
          </div>
        </div>
        <AppButton type="button" variant="secondary" @click="make">{{ rows.length ? $t('installments.generator.remake') : $t('installments.generator.make') }}</AppButton>
      </div>

      <div>
        <div v-if="rows.length" class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="w-full min-w-160 text-sm">
            <thead class="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th class="w-12 px-3 py-2.5 font-medium">{{ $t('installments.table.no') }}</th>
              <th class="w-44 px-3 py-2.5 font-medium">{{ $t('installments.table.due') }}</th>
              <th class="px-3 py-2.5 font-medium">{{ $t('installments.table.amount') }}</th>
              <th class="px-3 py-2.5 font-medium">{{ $t('installments.table.interest') }}</th>
              <th class="w-32 px-3 py-2.5 font-medium">{{ $t('installments.table.principal') }}</th>
              <th class="w-10 px-3 py-2.5" />
            </tr>
            </thead>
            <tbody>
            <tr v-for="(r, i) in rows" :key="i" class="border-t border-slate-100 align-top">
              <td class="px-3 py-2 pt-4 text-center tabular-nums">{{ fmt.money(i + 1) }}</td>
              <td class="px-3 py-2">
                <div class="[&>div>label]:sr-only [&>label]:sr-only"><DateInput v-model="r.dueDate" :label="$t('installments.table.due')" :error="errs[`installments.${i}.dueDate`]" /></div>
              </td>
              <td class="px-3 py-2">
                <MoneyInput v-model="r.amount" :invalid="!!errs[`installments.${i}.amount`]" :aria-label="$t('installments.table.amount')" placeholder="0" />
                <p v-if="errs[`installments.${i}.amount`]" class="mt-1 text-xs text-red-600">{{ errs[`installments.${i}.amount`] }}</p>
              </td>
              <td class="px-3 py-2">
                <MoneyInput v-model="r.interest" :invalid="!!errs[`installments.${i}.interest`]" :aria-label="$t('installments.table.interest')" placeholder="0" />
                <p v-if="errs[`installments.${i}.interest`]" class="mt-1 text-xs text-red-600">{{ errs[`installments.${i}.interest`] }}</p>
              </td>
              <td class="px-3 py-2 pt-4 text-center tabular-nums" dir="ltr">{{ fmt.money(partOf(r)) }}</td>
              <td class="px-3 py-2 text-center"><button type="button" class="mt-2 text-slate-400 hover:text-red-600" :aria-label="$t('installments.table.remove')" @click="removeRow(i)"><AppIcon name="trash" /></button></td>
            </tr>
            </tbody>
          </table>
        </div>
        <p v-if="errs.installments" class="mt-1 text-xs text-red-600">{{ errs.installments }}</p>
        <AppButton v-if="rows.length" class="mt-3" variant="secondary" type="button" @click="addRow"><AppIcon name="plus" />{{ $t('installments.table.add') }}</AppButton>
      </div>

      <div class="grid gap-5 lg:grid-cols-2">
        <AppInput v-model="note" :label="$t('installments.new.note')" />
        <dl v-if="rows.length" class="space-y-2 rounded-lg bg-slate-50 p-4 text-sm">
          <div class="flex justify-between"><dt class="text-slate-600">{{ $t('installments.totals.principal') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(sumPrincipal) }}</dd></div>
          <div class="flex justify-between"><dt class="text-slate-600">{{ $t('installments.totals.interest') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(sumInterest) }}</dd></div>
          <div class="flex justify-between border-t border-slate-200 pt-2 text-base font-bold"><dt>{{ $t('installments.totals.sum') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(sumAmount) }}</dd></div>
          <p class="text-xs" :class="diff === 0 ? 'text-emerald-700' : 'text-red-600'">{{ diff === 0 ? $t('installments.totals.match') : $t('installments.totals.diff', { n: fmt.money(Math.abs(diff)) }) }}</p>
        </dl>
      </div>

      <div class="flex justify-end gap-2">
        <AppButton variant="secondary" type="button" @click="router.push('/installments')">{{ $t('common.cancel') }}</AppButton>
        <AppButton type="submit" :loading="saving">{{ $t('installments.new.save') }}</AppButton>
      </div>
    </form>
  </div>
</template>