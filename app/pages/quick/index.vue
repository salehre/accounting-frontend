<script setup lang="ts">
import type { ComboOption } from '~/types/api'
import type { QuickAccount, QuickEntry, QuickKind, QuickList, QuickOptions } from '~/types/quick'

const { t } = useI18n()
const api = useApi()
const notify = useNotify()
const session = useSessionStore()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('quick.title')) })

const PAGE_SIZE = 25
const canPost = computed(() => session.can('entries.post') && !session.readOnly)
const canReverse = computed(() => session.can('entries.reverse') && !session.readOnly)

const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)

// ---- what the form may choose from
const options = ref<QuickOptions | null>(null)
const optionsLoading = ref(true)
const optionsError = ref<string | null>(null)

const asOptions = (list: QuickAccount[]): ComboOption[] => list.map((a) => ({ value: a.id, label: `${a.code} ${a.name}` }))

// ---- the form
const kind = ref<QuickKind>('income')
const amount = ref<number | null>(null)
const categoryId = ref<number | string | null>(null)
const categoryDetailId = ref<number | null>(null)
const moneyId = ref<number | string | null>(null)
const moneyDetailId = ref<number | null>(null)
const date = ref(todayIso())
const description = ref('')

// One id for this form: a second click, or a retry after a lost answer, returns the first entry instead of making another.
const newRequestId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
const requestId = ref('')

const categoryList = computed(() => (kind.value === 'income' ? options.value?.incomeAccounts : options.value?.expenseAccounts) ?? [])
const categoryOptions = computed(() => asOptions(categoryList.value))
const moneyOptions = computed(() => asOptions(options.value?.moneyAccounts ?? []))
const categoryAccount = computed(() => categoryList.value.find((a) => a.id === Number(categoryId.value)) ?? null)
const moneyAccount = computed(() => options.value?.moneyAccounts.find((a) => a.id === Number(moneyId.value)) ?? null)

// changing between income and expense changes the list of accounts
watch(kind, () => { categoryId.value = null; categoryDetailId.value = null; errs.value = {} })
watch(categoryId, () => { categoryDetailId.value = null })
watch(moneyId, () => { moneyDetailId.value = null })

const noCategories = computed(() => !!options.value && categoryList.value.length === 0)
const noMoney = computed(() => !!options.value && options.value.moneyAccounts.length === 0)

async function loadOptions() {
  optionsLoading.value = true
  optionsError.value = null
  try {
    options.value = await api.get<QuickOptions>('/quick-entries/options')
    // only one cash or bank account: nobody needs to choose
    if (moneyId.value === null && options.value.moneyAccounts.length === 1) moneyId.value = options.value.moneyAccounts[0]!.id
  } catch (e) {
    optionsError.value = errorText.of(e)
  } finally {
    optionsLoading.value = false
  }
}

const saving = ref(false)
const formError = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})

// the same rules as the server: nothing is sent until every one of them is met, and each field says what is wrong
function check(): boolean {
  const e: Record<string, string> = {}
  if (!amount.value || amount.value <= 0) e.amount = t('quick.check.amountRequired')
  if (categoryId.value === null) e.categoryAccountId = t(`quick.check.category.${kind.value}`)
  else if (categoryAccount.value?.requiresDetail && categoryDetailId.value === null) e.categoryDetailId = t('quick.check.detailRequired')
  if (moneyId.value === null) e.moneyAccountId = t(`quick.check.money.${kind.value}`)
  else if (moneyAccount.value?.requiresDetail && moneyDetailId.value === null) e.moneyDetailId = t('quick.check.detailRequired')
  if (date.value === '') e.date = t('quick.check.dateRequired')
  errs.value = e
  return Object.keys(e).length === 0
}

async function submit() {
  formError.value = null
  if (!check()) return
  saving.value = true
  try {
    const q = await api.post<QuickEntry>('/quick-entries', {
      kind: kind.value,
      date: date.value,
      amount: amount.value,
      moneyAccountId: Number(moneyId.value),
      moneyDetailId: moneyDetailId.value,
      categoryAccountId: Number(categoryId.value),
      categoryDetailId: categoryDetailId.value,
      description: description.value.trim() || null,
      requestId: requestId.value,
    })
    notify.success(t('quick.toast.created', { kind: t(`quick.kind.${q.kind}`), number: fmt.money(q.number) }))
    stampSound()
    // ready for the next one: the date, the cash account and the kind stay (people enter several in a row)
    amount.value = null
    categoryId.value = null
    categoryDetailId.value = null
    moneyDetailId.value = null
    description.value = ''
    errs.value = {}
    requestId.value = newRequestId()
    page.value = 1
    await load()
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422) {
      for (const f of ['amount', 'date', 'moneyAccountId', 'moneyDetailId', 'categoryAccountId', 'categoryDetailId']) {
        const m = err.field(f)
        if (m) errs.value[f] = errorText.text(m)
      }
      if (!Object.keys(errs.value).length) formError.value = errorText.of(e)
    } else {
      formError.value = errorText.of(e)
    }
  } finally {
    saving.value = false
  }
}

// ---- the list
const data = ref<QuickList>({ items: [], page: 1, pageSize: PAGE_SIZE, total: 0, incomeTotal: 0, expenseTotal: 0 })
const loading = ref(true)
const loadError = ref<string | null>(null)
const filterKind = ref('')
const filterStatus = ref('')
const page = ref(1)

const kindFilterOptions = computed(() => [
  { value: '', label: t('quick.filters.allKinds') },
  { value: 'income', label: t('quick.kind.income') },
  { value: 'expense', label: t('quick.kind.expense') },
])
const statusFilterOptions = computed(() => [
  { value: '', label: t('quick.filters.anyStatus') },
  { value: 'posted', label: t('quick.status.posted') },
  { value: 'cancelled', label: t('quick.status.cancelled') },
])

async function load() {
  loading.value = true
  loadError.value = null
  try {
    data.value = await api.get<QuickList>('/quick-entries', {
      kind: filterKind.value || undefined,
      status: filterStatus.value || undefined,
      page: page.value,
      pageSize: PAGE_SIZE,
    })
  } catch (e) {
    loadError.value = errorText.of(e)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  requestId.value = newRequestId()
  void loadOptions()
  void load()
})
watch([filterKind, filterStatus], () => { page.value = 1; void load() })
watch(page, () => { void load() })

// ---- cancelling
const cancelling = ref<QuickEntry | null>(null)
const cancelOpen = ref(false)
const reason = ref('')
const cancelDate = ref(todayIso())
const cancelBusy = ref(false)
const cancelError = ref<string | null>(null)
const cancelErrs = ref<Record<string, string | null>>({})

function startCancel(q: QuickEntry) {
  cancelling.value = q
  reason.value = ''
  cancelDate.value = todayIso()
  cancelError.value = null
  cancelErrs.value = {}
  cancelOpen.value = true
}
watch([reason, cancelDate], () => { cancelErrs.value = {} })

async function doCancel() {
  const q = cancelling.value
  if (!q) return
  cancelError.value = null
  const e: Record<string, string> = {}
  if (reason.value.trim().length < 5) e.reason = t('quick.check.reasonShort')
  if (cancelDate.value === '') e.date = t('quick.check.dateRequired')
  cancelErrs.value = e
  if (Object.keys(e).length) return

  cancelBusy.value = true
  try {
    await api.post(`/quick-entries/${q.id}/cancel`, { reason: reason.value.trim(), date: cancelDate.value })
    notify.success(t('quick.toast.cancelled', { kind: t(`quick.kind.${q.kind}`), number: fmt.money(q.number) }))
    cancelOpen.value = false
    await load()
  } catch (err) {
    const a = toApiError(err)
    if (a.status === 422) {
      for (const f of ['reason', 'date']) { const m = a.field(f); if (m) cancelErrs.value[f] = errorText.text(m) }
      if (!Object.keys(cancelErrs.value).length) cancelError.value = errorText.of(err)
    } else {
      cancelError.value = errorText.of(err)
      if (a.status === 409) { cancelOpen.value = false; notify.error(cancelError.value); await load() }
    }
  } finally {
    cancelBusy.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{{ $t('quick.title') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('quick.subtitle') }}</p>
    </div>

    <ErrorToast v-if="optionsError" :message="optionsError" @retry="loadOptions" />

    <!-- the form -->
    <div v-else-if="optionsLoading" role="status" aria-busy="true" :aria-label="$t('common.loading')" class="animate-pulse space-y-4 rounded-xl bg-surface p-5">
      <div class="flex gap-2"><div class="h-11 flex-1 rounded-lg bg-slate-200" /><div class="h-11 flex-1 rounded-lg bg-slate-200" /></div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div v-for="n in 4" :key="n"><div class="mb-2 h-4 rounded bg-slate-200" style="width: 30%" /><div class="h-10.5 rounded-lg bg-slate-200" /></div>
      </div>
      <div><div class="mb-2 h-4 rounded bg-slate-200" style="width: 20%" /><div class="h-10.5 rounded-lg bg-slate-200" /></div>
      <div class="flex justify-end"><div class="h-10 rounded-lg bg-slate-200" style="width: 8rem" /></div>
    </div>

    <form v-else-if="canPost" class="space-y-4 rounded-xl bg-surface p-5" novalidate @submit.prevent="submit">
      <ErrorToast v-if="formError" :message="formError" />

      <div class="grid grid-cols-2 gap-2" role="group" :aria-label="$t('quick.form.kind')">
        <button type="button" class="h-11 rounded-lg border text-sm font-semibold transition"
                :class="kind === 'income' ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'"
                :aria-pressed="kind === 'income'" @click="kind = 'income'">{{ $t('quick.kind.income') }}</button>
        <button type="button" class="h-11 rounded-lg border text-sm font-semibold transition"
                :class="kind === 'expense' ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-surface text-slate-700 hover:bg-slate-50'"
                :aria-pressed="kind === 'expense'" @click="kind = 'expense'">{{ $t('quick.kind.expense') }}</button>
      </div>

      <AppAlert v-if="noCategories" kind="warning">
        {{ $t(`quick.setup.noCategory.${kind}`) }}
        <NuxtLink to="/settings/accounting" class="underline">{{ $t('menu.accountingSettings') }}</NuxtLink>
      </AppAlert>
      <AppAlert v-if="noMoney" kind="warning">
        {{ $t('quick.setup.noMoney') }}
        <NuxtLink to="/settings/accounting" class="underline">{{ $t('menu.accountingSettings') }}</NuxtLink>
      </AppAlert>

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('quick.form.amount') }} ({{ $t('common.rial') }})</label>
          <MoneyInput v-model="amount" :invalid="!!errs.amount" :aria-label="$t('quick.form.amount')" :placeholder="$t('quick.form.amount')" />
          <p v-if="errs.amount" class="mt-1 text-xs text-red-600">{{ errs.amount }}</p>
        </div>
        <DateInput v-model="date" :label="$t('quick.form.date')" :error="errs.date" />

        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t(`quick.form.category.${kind}`) }}</label>
          <ComboBox v-model="categoryId" :options="categoryOptions" :invalid="!!errs.categoryAccountId"
                    :aria-label="$t(`quick.form.category.${kind}`)" :placeholder="$t('quick.form.categoryPlaceholder')" />
          <p v-if="errs.categoryAccountId" class="mt-1 text-xs text-red-600">{{ errs.categoryAccountId }}</p>
        </div>
        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t(`quick.form.money.${kind}`) }}</label>
          <ComboBox v-model="moneyId" :options="moneyOptions" :invalid="!!errs.moneyAccountId"
                    :aria-label="$t(`quick.form.money.${kind}`)" :placeholder="$t('quick.form.moneyPlaceholder')" />
          <p v-if="errs.moneyAccountId" class="mt-1 text-xs text-red-600">{{ errs.moneyAccountId }}</p>
        </div>

        <div v-if="categoryAccount?.requiresDetail">
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('quick.form.categoryDetail') }}</label>
          <DetailPicker v-model="categoryDetailId" :invalid="!!errs.categoryDetailId" :aria-label="$t('quick.form.categoryDetail')" :placeholder="$t('quick.form.detailPlaceholder')" />
          <p v-if="errs.categoryDetailId" class="mt-1 text-xs text-red-600">{{ errs.categoryDetailId }}</p>
        </div>
        <div v-if="moneyAccount?.requiresDetail">
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('quick.form.moneyDetail') }}</label>
          <DetailPicker v-model="moneyDetailId" :invalid="!!errs.moneyDetailId" :aria-label="$t('quick.form.moneyDetail')" :placeholder="$t('quick.form.detailPlaceholder')" />
          <p v-if="errs.moneyDetailId" class="mt-1 text-xs text-red-600">{{ errs.moneyDetailId }}</p>
        </div>

        <div class="sm:col-span-2"><AppInput v-model="description" :label="$t('quick.form.description')" :hint="$t('quick.form.descriptionHint')" /></div>
      </div>

      <div class="flex justify-end">
        <AppButton type="submit" :loading="saving">{{ $t(`quick.form.submit.${kind}`) }}</AppButton>
      </div>
    </form>

    <!-- the list -->
    <div class="space-y-3">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <h2 class="text-lg font-semibold text-slate-900">{{ $t('quick.list.title') }}</h2>
        <div class="flex flex-wrap gap-3">
          <div class="w-40"><AppSelect v-model="filterKind" :label="$t('quick.filters.kind')" :options="kindFilterOptions" /></div>
          <div class="w-40"><AppSelect v-model="filterStatus" :label="$t('quick.filters.status')" :options="statusFilterOptions" /></div>
        </div>
      </div>

      <ErrorToast v-if="loadError" :message="loadError" @retry="load" />

      <div v-else-if="!loading && !data.items.length" class="rounded-xl border border-dashed border-slate-300 bg-surface px-6 py-12 text-center">
        <p class="font-medium text-slate-700">{{ $t('quick.list.empty') }}</p>
        <p class="mt-1 text-sm text-slate-500">{{ $t('quick.list.emptyHint') }}</p>
      </div>

      <div v-else class="overflow-x-auto rounded-xl bg-surface">
        <table class="w-full min-w-190 text-sm">
          <thead class="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th class="px-4 py-3 text-start font-medium">{{ $t('quick.cols.number') }}</th>
            <th class="px-4 py-3 text-start font-medium">{{ $t('quick.cols.date') }}</th>
            <th class="px-4 py-3 text-start font-medium">{{ $t('quick.cols.what') }}</th>
            <th class="px-4 py-3 text-start font-medium">{{ $t('quick.cols.money') }}</th>
            <th class="px-4 py-3 text-start font-medium">{{ $t('quick.cols.amount') }}</th>
            <th class="px-4 py-3 text-start font-medium">{{ $t('quick.cols.status') }}</th>
            <th v-if="canReverse" class="w-12 px-4 py-2.5" />
          </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
          <template v-if="loading">
            <tr v-for="r in 6" :key="r" class="animate-pulse" aria-hidden="true">
              <td v-for="(w, c) in (canReverse ? ['5rem', '6rem', '60%', '55%', '5rem', '4rem', '2rem'] : ['5rem', '6rem', '60%', '55%', '5rem', '4rem'])" :key="c" class="px-4 py-3">
                <div class="h-4 rounded bg-slate-200" :class="c > 0 ? 'mx-auto' : ''" :style="{ width: w }" />
              </td>
            </tr>
          </template>
          <tr v-for="r in data.items" v-else :key="r.id" :class="r.status === 'cancelled' ? 'text-slate-400' : ''">
            <td class="px-4 py-3 font-medium">{{ $t(`quick.kind.${r.kind}`) }} {{ fmt.money(r.number) }}</td>
            <td class="px-4 py-3"><span dir="auto">{{ fmt.date(r.date) }}</span></td>
            <td class="px-4 py-3">
              <div class="mx-auto flex max-w-xs flex-col items-center gap-0.5">
                <span>{{ r.categoryAccountName }}<bdi v-if="r.categoryDetailName"> — {{ r.categoryDetailName }}</bdi></span>
                <span v-if="r.description" class="max-w-full truncate text-xs text-slate-400">{{ r.description }}</span>
              </div>
            </td>
            <td class="px-4 py-3">{{ r.moneyAccount }}</td>
            <td class="px-4 py-3 tabular-nums" dir="ltr" :class="[r.status === 'cancelled' ? 'line-through' : '', r.status === 'posted' ? (r.kind === 'income' ? 'text-emerald-700' : 'text-rose-700') : '']">{{ fmt.money(r.amount) }}</td>
            <td class="px-4 py-3">
              <span class="rounded-full px-2.5 py-0.5 text-xs font-medium" :class="r.status === 'posted' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'">{{ $t(`quick.status.${r.status}`) }}</span>
            </td>
            <td v-if="canReverse" class="px-4 py-3">
              <button v-if="r.status === 'posted'" class="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-red-600" :title="$t('quick.cancel.button')" :aria-label="$t('quick.cancel.button')" @click="startCancel(r)">
                <AppIcon name="x" />
              </button>
            </td>
          </tr>
          </tbody>
        </table>
      </div>

      <div v-if="!loadError && !loading && data.items.length" class="flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
        <span>{{ $t('quick.list.incomeTotal') }}: <b class="tabular-nums text-emerald-700" dir="ltr">{{ fmt.money(data.incomeTotal) }}</b></span>
        <span>{{ $t('quick.list.expenseTotal') }}: <b class="tabular-nums text-rose-700" dir="ltr">{{ fmt.money(data.expenseTotal) }}</b></span>
        <span>{{ $t('quick.list.net') }}: <b class="tabular-nums text-slate-900" dir="ltr">{{ fmt.money(data.incomeTotal - data.expenseTotal) }}</b> {{ $t('common.rial') }}</span>
      </div>

      <AppPagination v-if="data.total > PAGE_SIZE" v-model:page="page" :page-size="PAGE_SIZE" :total="data.total" />
    </div>

    <AppModal v-model:open="cancelOpen" :title="$t('quick.cancel.title')">
      <div class="space-y-4">
        <p class="text-sm text-slate-600">{{ $t('quick.cancel.hint') }}</p>
        <ErrorToast v-if="cancelError" :message="cancelError" />
        <AppInput v-model="reason" :label="$t('quick.cancel.reason')" :error="cancelErrs.reason" :hint="$t('quick.cancel.reasonHint')" />
        <DateInput v-model="cancelDate" :label="$t('quick.cancel.date')" :error="cancelErrs.date" />
      </div>
      <template #footer>
        <AppButton variant="secondary" @click="cancelOpen = false">{{ $t('common.cancel') }}</AppButton>
        <AppButton variant="danger" :loading="cancelBusy" @click="doCancel">{{ $t('quick.cancel.confirm') }}</AppButton>
      </template>
    </AppModal>
  </div>
</template>