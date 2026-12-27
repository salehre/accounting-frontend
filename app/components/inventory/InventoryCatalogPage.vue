<script setup lang="ts">
import type { Product, Warehouse } from '~/types/inventory'
import InventoryCatalogFormModal from "~/components/inventory/InventoryCatalogFormModal.vue";

const props = defineProps<{ kind: 'product' | 'warehouse' }>()

const { t } = useI18n()
const api = useApi()
const notify = useNotify()
const session = useSessionStore()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t(`inventory.${props.kind}.title`)) })

const PAGE_SIZE = 50
const path = computed(() => (props.kind === 'product' ? '/inventory/products' : '/inventory/warehouses'))
const items = ref<Array<Product | Warehouse>>([])
const total = ref(0)
const page = ref(1)
const search = ref('')
const includeInactive = ref(true)
const loading = ref(true)
const loadError = ref<string | null>(null)
const canManage = computed(() => session.can('inventory.manage') && !session.readOnly)

let seq = 0
async function load() {
  const mine = ++seq
  loadError.value = null
  try {
    const q: Record<string, unknown> = { page: page.value, limit: PAGE_SIZE }
    const s = normalizeDigits(search.value.trim())
    if (s) q.search = s
    if (includeInactive.value) q.includeInactive = 1
    const res = await api.get<{ data: Array<Product | Warehouse>; total: number }>(path.value, q)
    if (mine !== seq) return
    items.value = res.data
    total.value = res.total
  } catch (e) {
    if (mine === seq) loadError.value = errorText.of(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(search, () => { clearTimeout(timer); timer = setTimeout(() => { page.value = 1; void load() }, 300) })
watch(includeInactive, () => { page.value = 1; void load() })
watch(page, () => { void load() })
onMounted(load)
onBeforeUnmount(() => clearTimeout(timer))

const formOpen = ref(false)
const editing = ref<Product | Warehouse | null>(null)
function add() { editing.value = null; formOpen.value = true }
function edit(i: Product | Warehouse) { editing.value = i; formOpen.value = true }

const busyId = ref<number | null>(null)
async function setActive(i: Product | Warehouse, active: boolean) {
  busyId.value = i.id
  try {
    await api.patch(`${path.value}/${i.id}`, { isActive: active })
    notify.success(t(active ? 'inventory.toast.enabled' : 'inventory.toast.disabled', { name: i.name }))
    await load()
  } catch (e) {
    notify.error(errorText.of(e))
  } finally {
    busyId.value = null
  }
}

const deleting = ref<Product | Warehouse | null>(null)
const deleteOpen = ref(false)
const deleteBusy = ref(false)
function askDelete(i: Product | Warehouse) { deleting.value = i; deleteOpen.value = true }
async function doDelete() {
  if (!deleting.value) return
  deleteBusy.value = true
  try {
    const name = deleting.value.name
    await api.del(`${path.value}/${deleting.value.id}`)
    notify.success(t('inventory.toast.deleted', { name }))
    deleteOpen.value = false
    await load()
  } catch (e) {
    deleteOpen.value = false
    notify.error(errorText.of(e))
  } finally {
    deleteBusy.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">{{ $t(`inventory.${kind}.title`) }}</h1>
        <p class="mt-1 text-sm text-slate-600">{{ $t(`inventory.${kind}.subtitle`) }}</p>
      </div>
      <AppButton v-if="canManage" @click="add"><AppIcon name="plus" />{{ $t(`inventory.${kind}.add`) }}</AppButton>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <div class="relative min-w-56 flex-1 sm:max-w-sm">
        <span class="pointer-events-none absolute inset-y-0 inset-s-3 flex items-center text-slate-400"><AppIcon name="search" /></span>
        <input v-model="search" type="search" :placeholder="$t('inventory.searchPlaceholder')" :aria-label="$t('inventory.searchPlaceholder')"
               class="block h-10.5 w-full rounded-lg border border-slate-300 bg-surface ps-10 pe-3 text-sm shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/40">
      </div>
      <label class="flex items-center gap-2 text-sm text-slate-700"><input v-model="includeInactive" type="checkbox" class="size-4 rounded border-slate-300">{{ $t('inventory.showInactive') }}</label>
    </div>

    <ErrorToast v-if="loadError" :message="loadError" />
    <AppButton v-if="loadError" variant="secondary" @click="load">{{ $t('common.retry') }}</AppButton>

    <div class="overflow-x-auto rounded-xl bg-surface">
      <table class="w-full min-w-150 text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500">
        <tr>
          <th class="px-4 py-3 text-start font-medium">{{ $t('inventory.name') }}</th>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.code') }}</th>
          <template v-if="kind === 'product'">
            <th class="px-4 py-3 font-medium">{{ $t('inventory.unit') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('inventory.salePrice') }}</th>
          </template>
          <th class="px-4 py-3 font-medium">{{ $t('inventory.status') }}</th>
          <th v-if="canManage" class="px-4 py-3 font-medium">{{ $t('inventory.actions') }}</th>
        </tr>
        </thead>
        <tbody>
        <template v-if="loading">
          <tr v-for="i in 6" :key="i" role="status" class="border-t border-slate-100">
            <td class="px-4 py-2.5"><div class="h-4 w-40 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-4 w-16 animate-pulse rounded bg-slate-200" /></td>
            <td v-if="kind === 'product'" class="px-4 py-2.5"><div class="mx-auto h-4 w-12 animate-pulse rounded bg-slate-200" /></td>
            <td v-if="kind === 'product'" class="px-4 py-2.5"><div class="mx-auto h-4 w-20 animate-pulse rounded bg-slate-200" /></td>
            <td class="px-4 py-2.5"><div class="mx-auto h-5 w-14 animate-pulse rounded-full bg-slate-200"></div></td>
            <td v-if="canManage" class="px-4 py-2.5"><div class="mx-auto h-4 w-32 animate-pulse rounded bg-slate-200" /></td>
          </tr>
        </template>
        <tr v-else-if="items.length === 0"><td :colspan="kind === 'product' ? 6 : 4" class="px-4 py-10 text-center text-slate-500">{{ search ? $t('common.noResults') : $t(`inventory.${kind}.empty`) }}</td></tr>
        <template v-else>
          <tr v-for="i in items" :key="i.id" class="border-t border-slate-100 hover:bg-slate-50/60" :class="i.isActive ? '' : 'text-slate-400'">
            <td class="px-4 py-2.5">{{ i.name }}</td>
            <td class="px-4 py-2.5" dir="ltr">{{ i.code }}</td>
            <template v-if="kind === 'product'">
              <td class="px-4 py-2.5">{{ (i as Product).unit }}</td>
              <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ (i as Product).salePrice ? fmt.money((i as Product).salePrice) : '—' }}</td>
            </template>
            <td class="px-4 py-2.5">
              <span class="rounded px-1.5 py-0.5 text-[11px] whitespace-nowrap" :class="i.isActive ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-500'">{{ i.isActive ? $t('inventory.active') : $t('inventory.inactive') }}</span>
            </td>
            <td v-if="canManage" class="px-4 py-2.5">
              <div class="flex flex-wrap items-center justify-center gap-3 text-sm">
                <button type="button" class="text-indigo-700 hover:underline" @click="edit(i)">{{ $t('common.edit') }}</button>
                <button type="button" class="text-slate-600 hover:underline" :disabled="busyId === i.id" @click="setActive(i, !i.isActive)">{{ i.isActive ? $t('inventory.disable') : $t('inventory.enable') }}</button>
                <button type="button" class="text-red-600 hover:underline" @click="askDelete(i)">{{ $t('common.delete') }}</button>
              </div>
            </td>
          </tr>
        </template>
        </tbody>
      </table>
    </div>
    <AppPagination v-if="total > PAGE_SIZE" v-model:page="page" :page-size="PAGE_SIZE" :total="total" />

    <InventoryCatalogFormModal v-model:open="formOpen" :kind="kind" :item="editing" @saved="load" />
    <ConfirmDialog v-model:open="deleteOpen" :title="$t(`inventory.${kind}.deleteTitle`)" :message="$t(`inventory.${kind}.deleteMessage`, { name: deleting?.name ?? '' })"
                   :confirm-label="$t('common.delete')" :loading="deleteBusy" @confirm="doDelete" />
  </div>
</template>