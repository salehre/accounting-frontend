<script setup lang="ts">
import type { EntryRow, FiscalYear, Paginated } from '~/types/api'
import type { Cheque, ChequeList, TreasurySummary } from '~/types/treasury'
import type { Invoice, InvoiceList } from '~/types/invoices'
import type { DashboardSnapshot } from '~/types/dashboard'
import InstallmentsDue from "~/components/dashboard/InstallmentsDue.vue";

const session = useSessionStore()
const api = useApi()
const fmt = useFormat()
const { t } = useI18n()
useHead({ title: computed(() => t('menu.dashboard')) })

// ---- the first numbers and the getting-started list
const canSeeSnapshot = computed(() => session.can('reports.read'))
const snapshot = ref<DashboardSnapshot | null>(null)
const snapshotReady = ref(false)
function onSnapshot(s: DashboardSnapshot | null) { snapshot.value = s; snapshotReady.value = true }
onMounted(() => { if (!canSeeSnapshot.value) snapshotReady.value = true })

// ---- subscription
const sub = computed(() => session.features?.subscription ?? null)
const planName = computed(() => {
  const p = session.features?.plan
  if (!p) return ''
  return typeof p === 'string' ? p : (p.name ?? p.code ?? '')
})
const daysLeft = computed(() => {
  const end = sub.value?.endsAt
  if (!end) return null
  const ms = new Date(end.slice(0, 10) + 'T23:59:59').getTime() - Date.now()
  return Math.ceil(ms / 86_400_000)
})
const subColor = computed(() => {
  const s = sub.value?.state
  if (s === 'active') return (daysLeft.value !== null && daysLeft.value <= 14) ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
  if (s === 'grace') return 'bg-amber-50 text-amber-700'
  return 'bg-red-50 text-red-700'
})
const limits = computed(() => Object.entries(session.features?.limits ?? {}))
function percent(l: { max: number | null; used: number }): number {
  return l.max ? Math.min(100, Math.round((l.used / l.max) * 100)) : 0
}

// ---- fiscal years and recent entries (each card loads on its own)
const canReadEntries = computed(() => session.can('entries.read'))
const canWrite = computed(() => session.can('entries.write') && !session.readOnly)
const years = ref<FiscalYear[] | null>(null)
const recent = ref<EntryRow[] | null>(null)

onMounted(async () => {
  if (!canReadEntries.value) return
  const [y, r] = await Promise.allSettled([
    api.get<FiscalYear[]>('/fiscal-years'),
    api.get<Paginated<EntryRow>>('/entries', { page: 1, pageSize: 5 }),
  ])
  if (y.status === 'fulfilled') years.value = y.value.map((x) => ({ ...x, id: Number(x.id), postedEntries: Number(x.postedEntries), draftEntries: Number(x.draftEntries) }))
  if (r.status === 'fulfilled') recent.value = r.value.items.map((x) => ({ ...x, id: Number(x.id), totalDebit: Number(x.totalDebit) }))
})

// ---- what falls due (cheques that still wait for something: overdue and the next 30 days)
const DUE_ROWS = 6
const canSeeDues = computed(() => session.can('treasury.read') && session.hasFeature('treasury'))
const dues = ref<ChequeList | null>(null)
const dueSummary = ref<TreasurySummary | null>(null)
const dueFailed = ref(false)

const localIso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const todayLocal = localIso(new Date())

async function loadDues() {
  if (!canSeeDues.value) return
  dueFailed.value = false
  const until = localIso(new Date(Date.now() + 30 * 86_400_000))
  const [l, s] = await Promise.allSettled([
    api.get<ChequeList>('/cheques', { open: 1, dueTo: until, page: 1, pageSize: DUE_ROWS }),
    api.get<TreasurySummary>('/treasury/summary'),
  ])
  if (l.status === 'fulfilled') dues.value = l.value
  else dueFailed.value = true
  if (s.status === 'fulfilled') dueSummary.value = s.value
}
onMounted(() => { void loadDues() })

/** whole days from today to the due date: negative = already late */
const daysTo = (iso: string) => Math.round((Date.parse(iso.slice(0, 10) + 'T00:00:00Z') - Date.parse(todayLocal + 'T00:00:00Z')) / 86_400_000)
const dueWhen = (c: Cheque) => {
  const n = daysTo(c.dueDate)
  if (n < 0) return { text: t('dashboard.due.late', { n: fmt.money(-n) }), cls: 'text-red-700' }
  if (n === 0) return { text: t('dashboard.due.today'), cls: 'text-amber-700' }
  return { text: t('dashboard.due.in', { n: fmt.money(n) }), cls: n <= 7 ? 'text-amber-700' : 'text-slate-500' }
}
const dueCounts = computed(() => {
  const s = dueSummary.value
  if (!s) return null
  const both = (k: 'overdue' | 'next7' | 'next30') => ({ count: s.received[k].count + s.issued[k].count, total: s.received[k].total + s.issued[k].total })
  return { overdue: both('overdue'), next7: both('next7'), next30: both('next30') }
})

// ---- invoices that still wait for money (overdue and the next 30 days)
const canSeeInstallments = computed(() => session.can('installments.read') && session.hasFeature('installments'))
const canSeeInvDues = computed(() => session.can('invoices.read') && session.hasFeature('invoices'))
const invDues = ref<InvoiceList | null>(null)
const invDueFailed = ref(false)
async function loadInvDues() {
  if (!canSeeInvDues.value) return
  invDueFailed.value = false
  try {
    invDues.value = await api.get<InvoiceList>('/invoices', { open: 1, dueTo: localIso(new Date(Date.now() + 30 * 86_400_000)), page: 1, pageSize: DUE_ROWS })
  } catch { invDueFailed.value = true }
}
onMounted(() => { void loadInvDues() })
const invWhen = (i: Invoice) => dueWhen({ dueDate: i.dueDate ?? todayLocal } as Cheque)

const openYears = computed(() => (years.value ?? []).filter((y) => y.status === 'open'))
const drafts = computed(() => openYears.value.reduce((s, y) => s + y.draftEntries, 0))

const actions = computed(() => [
  { to: '/entries/new', label: 'dashboard.newEntry', icon: 'plus', show: canWrite.value },
  { to: '/reports/trial-balance', label: 'reports.trialBalance.name', icon: 'chart', show: session.can('reports.read') },
  { to: '/accounts', label: 'menu.accounts', icon: 'list', show: session.can('accounts.read') },
  { to: '/fiscal-years', label: 'menu.fiscalYears', icon: 'calendar', show: canReadEntries.value },
].filter((a) => a.show))
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{{ $t('home.welcome', { name: session.user?.fullName }) }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('home.subtitle') }}</p>
    </div>

    <GettingStarted :snapshot="snapshot" :snapshot-ready="snapshotReady" />

    <BusinessSnapshot v-if="canSeeSnapshot" @loaded="onSnapshot" />

    <div v-if="actions.length" class="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <NuxtLink v-for="a in actions" :key="a.to" :to="a.to"
                class="group relative flex min-h-36 flex-col justify-between overflow-hidden rounded-xl bg-brand p-5 text-white transition hover:-translate-y-0.5 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
        <!-- decorative corner -->
        <span class="pointer-events-none absolute -inset-e-7 -top-7 size-24 rounded-full bg-white/10 transition group-hover:scale-110" aria-hidden="true" />
        <span class="pointer-events-none absolute -inset-e-5 -top-5 size-16 rounded-full bg-[#2a8fb8]/70" aria-hidden="true" />
        <AppIcon :name="a.icon" class="size-8!" />
        <span class="text-base font-semibold leading-snug">{{ $t(a.label) }}</span>
      </NuxtLink>
    </div>

    <div class="grid gap-4 md:grid-cols-2">
      <!-- subscription -->
      <section class="rounded-xl bg-surface p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 class="text-sm font-semibold text-slate-900">{{ $t('dashboard.subscription') }}</h2>
            <p v-if="planName" class="mt-0.5 text-xs text-slate-500">{{ $t('dashboard.plan', { name: planName }) }}</p>
          </div>
          <span v-if="sub" class="rounded-full px-2.5 py-0.5 text-xs font-medium" :class="subColor">{{ $t(`dashboard.states.${sub.state}`) }}</span>
        </div>
        <dl v-if="sub" class="mt-4 space-y-2 text-sm">
          <div class="flex justify-between gap-3">
            <dt class="text-slate-500">{{ $t('dashboard.endsAt') }}</dt>
            <dd class="rtl:text-right font-medium" dir="ltr">{{ sub.endsAt ? fmt.date(sub.endsAt) : $t('dashboard.noEnd') }}</dd>
          </div>
          <div v-if="daysLeft !== null && sub.state === 'active'" class="flex justify-between gap-3">
            <dt class="text-slate-500">{{ $t('dashboard.daysLeft') }}</dt>
            <dd class="font-medium" :class="daysLeft <= 14 ? 'text-amber-700' : ''">{{ $t('dashboard.days', { n: fmt.money(Math.max(daysLeft, 0)) }) }}</dd>
          </div>
          <div v-if="sub.state === 'grace' && sub.graceEndsAt" class="flex justify-between gap-3">
            <dt class="text-slate-500">{{ $t('dashboard.graceEnds') }}</dt>
            <dd class="rtl:text-right font-medium text-amber-700" dir="ltr">{{ fmt.date(sub.graceEndsAt) }}</dd>
          </div>
        </dl>
        <p v-else class="mt-4 text-sm text-slate-500">{{ $t('dashboard.noSubscription') }}</p>

        <div v-if="limits.length" class="mt-5 space-y-3 border-t border-slate-100 pt-4">
          <div v-for="[code, l] in limits" :key="code">
            <div class="flex justify-between text-xs">
              <span class="text-slate-500">{{ $te(`limits.${code}`) ? $t(`limits.${code}`) : code }}</span>
              <span class="font-medium tabular-nums">{{ fmt.money(l.used) }} / {{ l.max === null ? '∞' : fmt.money(l.max) }}</span>
            </div>
            <div v-if="l.max" class="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div class="h-full rounded-full" :class="percent(l) >= 90 ? 'bg-red-500' : percent(l) >= 70 ? 'bg-amber-500' : 'bg-indigo-500'" :style="{ width: percent(l) + '%' }" />
            </div>
          </div>
        </div>
      </section>

      <!-- fiscal year -->
      <section v-if="canReadEntries" class="rounded-xl bg-surface p-5">
        <h2 class="text-sm font-semibold text-slate-900">{{ $t('dashboard.fiscalYear') }}</h2>
        <div v-if="years === null" role="status" aria-busy="true" :aria-label="$t('common.loading')" class="animate-pulse mt-3 space-y-3">
          <div class="rounded-lg bg-slate-50 p-3">
            <div class="flex items-center justify-between gap-3">
              <div class="bg-slate-200 h-4 rounded my-1" style="width: 45%" />
              <div class="bg-slate-200 h-3 rounded" style="width: 3.5rem" />
            </div>
            <div class="bg-slate-200 h-3 rounded mt-1 mb-0.5" style="width: 55%" />
            <div class="mt-2 flex gap-4">
              <div class="bg-slate-200 h-4 rounded my-0.5" style="width: 5rem" />
              <div class="bg-slate-200 h-4 rounded my-0.5" style="width: 4rem" />
            </div>
          </div>
        </div>
        <template v-else-if="openYears.length === 0">
          <p class="mt-4 text-sm text-slate-600">{{ $t('dashboard.noOpenYear') }}</p>
          <NuxtLink v-if="session.can('fiscal-years.manage')" to="/fiscal-years" class="mt-2 inline-block text-sm text-indigo-700 hover:underline">{{ $t('menu.fiscalYears') }}</NuxtLink>
        </template>
        <ul v-else class="mt-3 space-y-3">
          <li v-for="y in openYears" :key="y.id" class="rounded-lg bg-slate-50 p-3">
            <div class="flex items-center justify-between gap-3">
              <span class="font-medium">{{ y.title }}</span>
              <NuxtLink :to="`/entries?fiscalYearId=${y.id}`" class="text-xs text-indigo-700 hover:underline">{{ $t('menu.entries') }}</NuxtLink>
            </div>
            <div class="rtl:text-right mt-1 text-xs text-slate-500" dir="ltr">{{ fmt.date(y.startDate) }} → {{ fmt.date(y.endDate) }}</div>
            <div class="mt-2 flex gap-4 text-sm">
              <span class="text-emerald-700">{{ $t('dashboard.posted', { n: fmt.money(y.postedEntries) }) }}</span>
              <span :class="y.draftEntries ? 'text-amber-700' : 'text-slate-500'">{{ $t('dashboard.drafts', { n: fmt.money(y.draftEntries) }) }}</span>
            </div>
          </li>
        </ul>
        <AppAlert v-if="drafts > 0" kind="warning" class="mt-3">{{ $t('dashboard.draftsNote', { n: fmt.money(drafts) }) }}</AppAlert>
      </section>
    </div>

    <!-- what falls due -->
    <section v-if="canSeeDues" class="rounded-xl bg-surface p-5">
      <div class="flex items-center justify-between gap-3">
        <h2 class="text-sm font-semibold text-slate-900">{{ $t('dashboard.due.title') }}</h2>
        <NuxtLink to="/treasury" class="text-xs text-indigo-700 hover:underline">{{ $t('dashboard.due.all') }}</NuxtLink>
      </div>

      <div v-if="dues === null && !dueFailed" role="status" aria-busy="true" :aria-label="$t('common.loading')" class="animate-pulse mt-4 space-y-4">
        <div class="grid grid-cols-3 gap-3">
          <div v-for="n in 3" :key="n" class="rounded-lg bg-slate-50 p-3">
            <div class="mx-auto h-3 rounded bg-slate-200" style="width: 60%" />
            <div class="mx-auto mt-2 h-5 rounded bg-slate-200" style="width: 30%" />
            <div class="mx-auto mt-2 h-3 rounded bg-slate-200" style="width: 50%" />
          </div>
        </div>
        <div v-for="n in 3" :key="n" class="flex items-center gap-3 border-t border-slate-100 pt-3">
          <div class="h-4 rounded bg-slate-200" style="width: 6rem" />
          <div class="h-4 flex-1 rounded bg-slate-200" />
          <div class="h-4 rounded bg-slate-200" style="width: 5rem" />
        </div>
      </div>

      <p v-else-if="dueFailed" class="mt-4 text-sm text-slate-500">{{ $t('dashboard.due.failed') }} <button class="text-indigo-700 hover:underline" @click="loadDues">{{ $t('common.retry') }}</button></p>

      <template v-else-if="dues">
        <div v-if="dueCounts" class="mt-4 grid grid-cols-3 gap-3 text-center">
          <div class="rounded-lg p-3" :class="dueCounts.overdue.count ? 'bg-red-50' : 'bg-slate-50'">
            <div class="text-xs text-slate-500">{{ $t('treasury.summary.overdue') }}</div>
            <div class="mt-1 text-lg font-bold tabular-nums" :class="dueCounts.overdue.count ? 'text-red-700' : 'text-slate-700'">{{ fmt.money(dueCounts.overdue.count) }}</div>
            <div class="text-xs tabular-nums text-slate-500">{{ fmt.money(dueCounts.overdue.total) }}</div>
          </div>
          <div class="rounded-lg bg-amber-50 p-3">
            <div class="text-xs text-slate-500">{{ $t('treasury.summary.next7') }}</div>
            <div class="mt-1 text-lg font-bold tabular-nums text-amber-800">{{ fmt.money(dueCounts.next7.count) }}</div>
            <div class="text-xs tabular-nums text-slate-500">{{ fmt.money(dueCounts.next7.total) }}</div>
          </div>
          <div class="rounded-lg bg-slate-50 p-3">
            <div class="text-xs text-slate-500">{{ $t('treasury.summary.next30') }}</div>
            <div class="mt-1 text-lg font-bold tabular-nums text-slate-700">{{ fmt.money(dueCounts.next30.count) }}</div>
            <div class="text-xs tabular-nums text-slate-500">{{ fmt.money(dueCounts.next30.total) }}</div>
          </div>
        </div>

        <p v-if="dues.items.length === 0" class="mt-4 text-sm text-slate-600">{{ $t('dashboard.due.empty') }}</p>
        <ul v-else class="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-sm">
          <li v-for="c in dues.items" :key="c.id">
            <NuxtLink :to="`/treasury/${c.id}`" class="flex items-center gap-3 py-2.5 hover:bg-slate-50">
              <div class="w-28 shrink-0">
                <div dir="auto">{{ fmt.date(c.dueDate) }}</div>
                <div class="text-xs" :class="dueWhen(c).cls">{{ dueWhen(c).text }}</div>
              </div>
              <div class="min-w-0 flex-1">
                <div class="truncate">{{ c.counterpartyDetailName ?? c.counterpartyAccount }}</div>
                <div class="truncate text-xs text-slate-500"><bdi>{{ c.bankName }}</bdi> · <bdi>{{ c.number }}</bdi></div>
              </div>
              <div class="flex shrink-0 flex-col items-end gap-1">
                <span class="tabular-nums" dir="ltr">{{ fmt.money(c.amount) }}</span>
                <span class="rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap" :class="c.direction === 'received' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'">{{ $t(`treasury.direction.${c.direction}`) }}</span>
              </div>
            </NuxtLink>
          </li>
        </ul>
        <NuxtLink v-if="dues.total > dues.items.length" to="/treasury" class="mt-3 inline-block text-xs text-indigo-700 hover:underline">{{ $t('dashboard.due.more', { n: fmt.money(dues.total - dues.items.length) }) }}</NuxtLink>
      </template>
    </section>

    <!-- invoices that fall due -->
    <section v-if="canSeeInvDues" class="rounded-xl bg-surface p-5">
      <div class="flex items-center justify-between gap-3">
        <h2 class="text-sm font-semibold text-slate-900">{{ $t('dashboard.invDue.title') }}</h2>
        <NuxtLink to="/invoices" class="text-xs text-indigo-700 hover:underline">{{ $t('dashboard.due.all') }}</NuxtLink>
      </div>
      <div v-if="invDues === null && !invDueFailed" role="status" aria-busy="true" :aria-label="$t('common.loading')" class="animate-pulse mt-4 space-y-3">
        <div v-for="n in 3" :key="n" class="flex items-center gap-3 border-t border-slate-100 pt-3">
          <div class="h-4 rounded bg-slate-200" style="width: 6rem" />
          <div class="h-4 flex-1 rounded bg-slate-200" />
          <div class="h-4 rounded bg-slate-200" style="width: 5rem" />
        </div>
      </div>
      <p v-else-if="invDueFailed" class="mt-4 text-sm text-slate-500">{{ $t('dashboard.due.failed') }} <button class="text-indigo-700 hover:underline" @click="loadInvDues">{{ $t('common.retry') }}</button></p>
      <template v-else-if="invDues">
        <p v-if="invDues.items.length === 0" class="mt-4 text-sm text-slate-600">{{ $t('dashboard.invDue.empty') }}</p>
        <template v-else>
          <div class="mt-4 grid grid-cols-2 gap-3 text-center">
            <div class="rounded-lg p-3" :class="invDues.lateCount ? 'bg-red-50' : 'bg-slate-50'">
              <div class="text-xs text-slate-500">{{ $t('treasury.summary.overdue') }}</div>
              <div class="mt-1 text-lg font-bold tabular-nums" :class="invDues.lateCount ? 'text-red-700' : 'text-slate-700'">{{ fmt.money(invDues.lateCount) }}</div>
              <div class="text-xs tabular-nums text-slate-500">{{ fmt.money(invDues.lateTotal) }}</div>
            </div>
            <div class="rounded-lg bg-slate-50 p-3">
              <div class="text-xs text-slate-500">{{ $t('dashboard.invDue.within30') }}</div>
              <div class="mt-1 text-lg font-bold tabular-nums text-slate-700">{{ fmt.money(invDues.total) }}</div>
              <div class="text-xs tabular-nums text-slate-500">{{ fmt.money(invDues.openRemaining) }}</div>
            </div>
          </div>
          <ul class="mt-4 divide-y divide-slate-100 border-t border-slate-100 text-sm">
            <li v-for="i in invDues.items" :key="i.id">
              <NuxtLink :to="`/invoices/${i.id}`" class="flex items-center gap-3 py-2.5 hover:bg-slate-50">
                <div class="w-28 shrink-0">
                  <div dir="auto">{{ i.dueDate ? fmt.date(i.dueDate) : '' }}</div>
                  <div class="text-xs" :class="invWhen(i).cls">{{ invWhen(i).text }}</div>
                </div>
                <div class="min-w-0 flex-1">
                  <div class="truncate">{{ i.partyName }}</div>
                  <div class="truncate text-xs text-slate-500">{{ $t(`invoices.kind.${i.kind}`) }} · {{ $t('invoices.number', { n: fmt.money(i.number) }) }}</div>
                </div>
                <div class="flex shrink-0 flex-col items-end gap-1">
                  <span class="tabular-nums" dir="ltr">{{ fmt.money(i.remaining) }}</span>
                  <span class="rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap" :class="i.kind === 'sale' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'">{{ $t(`dashboard.invDue.${i.kind}`) }}</span>
                </div>
              </NuxtLink>
            </li>
          </ul>
          <NuxtLink v-if="invDues.total > invDues.items.length" to="/invoices" class="mt-3 inline-block text-xs text-indigo-700 hover:underline">{{ $t('dashboard.due.more', { n: fmt.money(invDues.total - invDues.items.length) }) }}</NuxtLink>
        </template>
      </template>
    </section>

    <!-- installments and loans that fall due -->
    <InstallmentsDue v-if="canSeeInstallments" />

    <!-- recent entries -->
    <section v-if="canReadEntries && recent && recent.length" class="rounded-xl bg-surface">
      <div class="flex items-center justify-between px-5 py-4">
        <h2 class="text-sm font-semibold text-slate-900">{{ $t('dashboard.recent') }}</h2>
        <NuxtLink to="/entries" class="text-xs text-indigo-700 hover:underline">{{ $t('dashboard.all') }}</NuxtLink>
      </div>
      <ul class="divide-y divide-slate-100 border-t border-slate-100 text-sm">
        <li v-for="e in recent" :key="e.id">
          <NuxtLink :to="`/entries/${e.id}`" class="flex items-center gap-3 px-5 py-2.5 hover:bg-slate-50">
            <span class="w-14 shrink-0 text-slate-500 tabular-nums" dir="ltr">{{ e.number === null ? '—' : fmt.money(e.number) }}</span>
            <span class="w-24 shrink-0 text-slate-600" dir="ltr">{{ fmt.date(e.entryDate) }}</span>
            <span class="min-w-0 flex-1 truncate">{{ e.description || '—' }}</span>
            <span class="hidden shrink-0 tabular-nums sm:block" dir="ltr">{{ fmt.money(e.totalDebit) }}</span>
            <StatusBadge :status="e.status" />
          </NuxtLink>
        </li>
      </ul>
    </section>
  </div>
</template>