<script setup lang="ts">
import type { StockDocKind, StockDocument } from '~/types/inventory'

const { t } = useI18n()
const api = useApi()
const session = useSessionStore()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('inventory.doc.title')) })

const PAGE_SIZE = 25
const canManage = computed(() => session.can('inventory.manage') && !session.readOnly)
const items = ref<StockDocument[]>([])
const total = ref(0)
const page = ref(1)
const kind = ref('')
const search = ref('')
const loading = ref(true)
const error = ref<string | null>(null)

const kindOptions = computed(() => [{ value: '', label: t('inventory.doc.allKinds') }, ...(['adjust_in', 'adjust_out', 'transfer'] as StockDocKind[]).map((k) => ({ value: k, label: t(`inventory.doc.kind.${k}`) }))])

let seq = 0
async function load() {
  const mine = ++seq
  error.value = null
  loading.value = true
  try {
    const q: Record<string, unknown> = { page: page.value, pageSize: PAGE_SIZE }
    if (kind.value) q.kind = kind.value
    const s = normalizeDigits(search.value.trim())
    if (s) q.search = s
    const res = await api.get<{ items: StockDocument[]; total: number }>('/inventory/documents', q)
    if (mine !== seq) return
    items.value = res.items
    total.value = res.total
  } catch (e) {
    if (mine === seq) error.value = errorText.of(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(search, () => { clearTimeout(timer); timer = setTimeout(() => { page.value = 1; void load() }, 300) })
watch(kind, () => { page.value = 1; void load() })
watch(page, () => { void load() })
onMounted(load)
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">{{ $t('inventory.doc.title') }}</h1>
        <p class="mt-1 text-sm text-slate-600">{{ $t('inventory.doc.subtitle') }}</p>
      </div>
      <NuxtLink v-if="canManage" to="/inventory/documents/new"><AppButton type="button"><AppIcon name="plus" />{{ $t('inventory.doc.new') }}</AppButton></NuxtLink>
    </div>

    <div class="flex flex-wrap items-end gap-3">
      <div class="w-56"><AppSelect v-model="kind" :label="$t('inventory.doc.kindLabel')" :options="kindOptions" /></div>
      <div class="relative min-w-56 flex-1 sm:max-w-sm">
        <span class="pointer-events-none absolute inset-y-0 inset-s-3 flex items-center text-slate-400"><AppIcon name="search" /></span>
        <input v-model="search" type="search" :placeholder="$t('inventory.doc.searchPlaceholder')" :aria-label="$t('inventory.doc.searchPlaceholder')"
               class="block h-10.5 w-full rounded-lg border border-slate-300 bg-surface ps-10 pe-3 text-sm shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/40">
      </div>
    </div>

    <ErrorToast v-if="error" :message="error" />
    <AppButton v-if="error" variant="secondary" @click="load">{{ $t('common.retry') }}</AppButton>

    <div class="overflow-x-auto rounded-xl bg-surface">
      <table class="w-full min-w-175 text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500">
        <tr>
          <th class="px-4 py-3 text-start font-medium">{{ $t('inventory.doc.date') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.doc.type') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.warehouse.one') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.doc.lines') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.value') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.doc.view') }}</th>
        </tr>
        </thead>
        <tbody>
        <template v-if="loading && items.length === 0">
          <tr v-for="i in 6" :key="i" role="status" class="border-t border-slate-100">
            <td class="px-4 py-2.5"><div class="h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="flex flex-col items-center gap-1.5"><div class="h-4 w-24 animate-pulse rounded bg-slate-200" /><div class="h-4 w-14 animate-pulse rounded bg-slate-100" /></div></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-8 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-24 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-12 animate-pulse rounded bg-slate-200" /></td>
          </tr>
        </template>
        <tr v-else-if="items.length === 0"><td colspan="6" class="px-4 py-10 text-center text-slate-500">{{ $t('inventory.doc.empty') }}</td></tr>
        <template v-else>
          <tr v-for="d in items" :key="d.id" class="border-t border-slate-100 hover:bg-slate-50/60">
            <td class="whitespace-nowrap px-4 py-2.5 rtl:text-right" dir="ltr">{{ fmt.date(d.date) }}</td>
            <td class="px-4 py-2.5">
              <div class="flex flex-col items-center gap-1">
                <span>{{ $t(`inventory.doc.kind.${d.kind}`) }}</span>
                <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-slate-600">{{ $t('inventory.doc.number', { n: fmt.money(d.number) }) }}</span>
              </div>
            </td>
            <td class="px-4 py-2.5">
              <div class="flex flex-col items-center gap-1">
                <span>{{ d.warehouseName }}</span>
                <span v-if="d.toWarehouseName" class="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-slate-600">{{ $t('inventory.doc.toLine', { name: d.toWarehouseName }) }}</span>
              </div>
            </td>
            <td class="px-4 py-2.5 tabular-nums">{{ fmt.money(d.lineCount) }}</td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ d.totalValue ? fmt.money(d.totalValue) : '—' }}</td>
            <td class="px-4 py-2.5"><NuxtLink :to="`/inventory/documents/${d.id}`" class="text-indigo-700 hover:underline">{{ $t('inventory.doc.view') }}</NuxtLink></td>
          </tr>
        </template>
        </tbody>
      </table>
    </div>
    <AppPagination v-if="total > PAGE_SIZE" v-model:page="page" :page-size="PAGE_SIZE" :total="total" />
  </div>
</template>