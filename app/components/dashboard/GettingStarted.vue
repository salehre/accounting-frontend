<script setup lang="ts">
import type { DashboardSnapshot } from '~/types/dashboard'

const props = defineProps<{ snapshot: DashboardSnapshot | null; snapshotReady: boolean }>()

const api = useApi()
const session = useSessionStore()
const { t, locale } = useI18n()

const HIDE_KEY = 'acc_start_hidden'
const hidden = ref(false)
onMounted(() => {
  try { hidden.value = localStorage.getItem(HIDE_KEY) === '1' } catch { /* private window: show it */ }
})
function setHidden(v: boolean) {
  hidden.value = v
  try { if (v) localStorage.setItem(HIDE_KEY, '1'); else localStorage.removeItem(HIDE_KEY) } catch { /* nothing to remember it with */ }
}

// how many records exist (null = not known yet / could not be read)
type CountKey = 'party' | 'product' | 'invoice' | 'entry'
const counts = reactive<Record<CountKey, number | null>>({ party: null, product: null, invoice: null, entry: null })

async function count(key: CountKey, path: string, query: Record<string, unknown>, pick: (r: any) => number) {
  try { counts[key] = pick(await api.get<any>(path, query)) } catch { counts[key] = null }
}

const canParty = computed(() => session.can('accounts.read'))
const canProduct = computed(() => session.hasFeature('inventory') && session.can('inventory.read'))
const canInvoice = computed(() => session.hasFeature('invoices') && session.can('invoices.read'))
const canEntry = computed(() => session.can('entries.read'))

onMounted(() => {
  if (canParty.value) void count('party', '/detail-accounts', { page: 1, limit: 1, includeInactive: 1 }, (r) => Number(r.total))
  if (canProduct.value) void count('product', '/inventory/products', { page: 1, limit: 1, includeInactive: 1 }, (r) => Number(r.total))
  if (canInvoice.value) void count('invoice', '/invoices', { page: 1, pageSize: 1 }, (r) => Number(r.total))
  if (canEntry.value) void count('entry', '/entries', { page: 1, pageSize: 1 }, (r) => Number(r.total))
})

interface Step { key: string; done: boolean | null; to: string }

const steps = computed<Step[]>(() => {
  const list: Step[] = []
  if (props.snapshot && session.hasFeature('treasury.vouchers') && session.can('treasury.read')) {
    list.push({ key: 'money', done: props.snapshot.moneyListIsSet, to: '/treasury/vouchers/accounts' })
  }
  if (canParty.value) list.push({ key: 'party', done: counts.party === null ? null : counts.party > 0, to: '/detail-accounts' })
  if (canProduct.value) list.push({ key: 'product', done: counts.product === null ? null : counts.product > 0, to: '/inventory/products' })
  if (canInvoice.value) list.push({ key: 'invoice', done: counts.invoice === null ? null : counts.invoice > 0, to: '/invoices/new' })
  if (canEntry.value) {
    list.push({ key: 'entry', done: counts.entry === null ? null : counts.entry > 0, to: session.hasFeature('quick-entry') ? '/quick' : '/entries/new' })
  }
  return list
})

const known = computed(() => steps.value.every((s) => s.done !== null))
const doneCount = computed(() => steps.value.filter((s) => s.done).length)
const allDone = computed(() => known.value && steps.value.length > 0 && doneCount.value === steps.value.length)
const percent = computed(() => (steps.value.length ? Math.round((doneCount.value / steps.value.length) * 100) : 0))
const visible = computed(() => !hidden.value && props.snapshotReady && steps.value.length > 0 && !allDone.value)
const canReopen = computed(() => hidden.value && steps.value.length > 0 && !allDone.value)
const num = (n: number) => n.toLocaleString(locale.value === 'fa' ? 'fa-IR' : 'en-US')
const label = (key: string, part: string) => t(`dashboard.start.steps.${key}.${part}`)
</script>

<template>
  <section v-if="visible" class="rounded-xl border border-indigo-100 bg-indigo-50/60 p-5" aria-labelledby="start-h">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 id="start-h" class="text-base font-semibold text-slate-900">{{ $t('dashboard.start.title') }}</h2>
        <p class="mt-0.5 text-sm text-slate-600">{{ $t('dashboard.start.subtitle') }}</p>
      </div>
      <button type="button" class="text-xs text-slate-500 hover:text-slate-800 hover:underline" @click="setHidden(true)">{{ $t('dashboard.start.hide') }}</button>
    </div>

    <div class="mt-3 flex items-center gap-3">
      <div class="h-2 flex-1 overflow-hidden rounded-full bg-surface" role="progressbar" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100" :aria-label="$t('dashboard.start.title')">
        <div class="h-full rounded-full bg-indigo-600 transition-all" :style="{ width: `${percent}%` }" />
      </div>
      <span class="text-xs tabular-nums text-slate-600">{{ $t('dashboard.start.progress', { done: num(doneCount), total: num(steps.length) }) }}</span>
    </div>

    <ol class="mt-4 grid gap-2 md:grid-cols-2">
      <li v-for="s in steps" :key="s.key" class="flex gap-3 rounded-lg bg-surface p-3">
        <span class="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border text-xs"
              :class="s.done ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 text-transparent'" aria-hidden="true">✓</span>
        <div class="min-w-0 flex-1">
          <div class="text-sm font-medium" :class="s.done ? 'text-slate-400 line-through' : 'text-slate-900'">{{ label(s.key, 'title') }}</div>
          <p class="mt-0.5 text-xs text-slate-500">{{ label(s.key, 'desc') }}</p>
          <div v-if="!s.done" class="mt-2 flex justify-end">
            <AppAlertLink :to="s.to" tone="indigo" class="ms-0!">{{ label(s.key, 'cta') }}</AppAlertLink>
          </div>
          <span v-else class="sr-only">{{ $t('dashboard.start.done') }}</span>
        </div>
      </li>
    </ol>
  </section>
  <div v-else-if="canReopen" class="text-end">
    <button type="button" class="text-xs text-indigo-700 hover:underline" @click="setHidden(false)">{{ $t('dashboard.start.show') }}</button>
  </div>
</template>