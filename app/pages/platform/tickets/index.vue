<script setup lang="ts">
interface Row { id: number; subject: string; category: string; status: string; tenantCode: string; tenantName: string | null; userName: string; lastMessageAt: string }

definePageMeta({ layout: 'platform', middleware: 'platform-auth' })

const { t } = useI18n()
const api = usePlatformApi()
const perr = usePlatformError()
const fmt = useFormat()
useHead({ title: computed(() => t('platform.nav.tickets')) })

const PAGE_SIZE = 25
const data = ref({ items: [] as Row[], total: 0, openCount: 0 })
const loading = ref(true)
const error = ref<string | null>(null)
const status = ref('')
const search = ref('')
const page = ref(1)
const statusOptions = computed(() => [
  { value: '', label: t('support.all') },
  ...['open', 'answered', 'closed'].map((s) => ({ value: s, label: t(`support.status.${s}`) })),
])

let seq = 0
async function load() {
  const mine = ++seq
  loading.value = true
  error.value = null
  try {
    const r = await api.get<typeof data.value>('/platform/tickets', { status: status.value || undefined, search: search.value.trim() || undefined, page: page.value, pageSize: PAGE_SIZE })
    if (mine === seq) data.value = r
  } catch (e) {
    if (mine === seq) error.value = perr.of(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}
onMounted(load)
let timer: ReturnType<typeof setTimeout> | undefined
watch(status, () => { page.value = 1; void load() })
watch(search, () => { clearTimeout(timer); timer = setTimeout(() => { page.value = 1; void load() }, 300) })
watch(page, () => { void load() })
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{{ $t('support.platformTitle') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('support.openCount', { n: data.openCount }) }}</p>
    </div>

    <div class="flex flex-wrap items-end gap-3">
      <div class="w-44"><AppSelect v-model="status" :label="$t('support.statusLabel')" :options="statusOptions" /></div>
      <div class="min-w-48 flex-1"><AppInput v-model="search" :label="$t('support.search')" /></div>
    </div>

    <ErrorToast v-if="error" :message="error" @retry="load" />
    <div v-else-if="loading" role="status" aria-busy="true" :aria-label="$t('common.loading')" class="animate-pulse">
      <div class="overflow-x-auto rounded-xl bg-surface">
        <table class="w-full min-w-170 text-sm">
          <thead class="bg-slate-50 text-xs">
          <tr>
            <th v-for="(w, i) in ['40%', '40%', '45%', '40%', '50%']" :key="i" class="px-4 py-3"><div class="bg-slate-200 h-3 rounded my-0.5" :style="{ width: w }" /></th>
          </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
          <tr v-for="r in 8" :key="r">
            <td class="px-4 py-3.5"><div class="bg-slate-200 h-4 rounded my-0.5" style="width: 80%" /></td>
            <td class="px-4 py-3.5"><div class="bg-slate-200 h-4 rounded my-0.5" style="width: 65%" /><div class="bg-slate-200 h-3 rounded my-0.5" style="width: 40%" /></td>
            <td class="px-4 py-3.5"><div class="bg-slate-200 h-4 rounded my-0.5" style="width: 5rem" /></td>
            <td class="px-4 py-3.5"><div class="bg-slate-200 h-5 rounded-full" style="width: 4rem" /></td>
            <td class="px-4 py-3.5"><div class="bg-slate-200 h-4 rounded my-0.5" style="width: 6rem" /></td>
          </tr>
          </tbody>
        </table>
      </div>
    </div>
    <div v-else-if="!data.items.length" class="rounded-xl border border-dashed border-slate-300 bg-surface px-6 py-10 text-center text-sm text-slate-500">{{ $t('support.emptyPlatform') }}</div>

    <div v-else class="overflow-x-auto rounded-xl bg-surface">
      <table class="w-full min-w-170 text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500">
        <tr>
          <th class="px-4 py-3 text-start font-medium">{{ $t('support.subject') }}</th>
          <th class="px-4 py-3 text-start font-medium">{{ $t('support.company') }}</th>
          <th class="px-4 py-3 text-start font-medium">{{ $t('support.categoryLabel') }}</th>
          <th class="px-4 py-3 text-start font-medium">{{ $t('support.statusLabel') }}</th>
          <th class="px-4 py-3 text-start font-medium">{{ $t('support.lastActivity') }}</th>
        </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
        <tr v-for="r in data.items" :key="r.id" class="hover:bg-slate-50">
          <td class="px-4 py-3.5"><NuxtLink :to="`/platform/tickets/${r.id}`" class="font-medium text-indigo-700 hover:underline">{{ r.subject }}</NuxtLink></td>
          <td class="px-4 py-3.5">{{ r.tenantName || r.tenantCode }}<span class="block text-xs text-slate-400">{{ r.userName }}</span></td>
          <td class="px-4 py-3.5">{{ $t(`support.category.${r.category}`) }}</td>
          <td class="px-4 py-3.5"><TicketStatus :status="r.status" /></td>
          <td class="px-4 py-3.5 text-slate-600">{{ fmt.date(r.lastMessageAt) }}</td>
        </tr>
        </tbody>
      </table>
    </div>

    <AppPagination v-if="data.total > PAGE_SIZE" v-model:page="page" :page-size="PAGE_SIZE" :total="data.total" />
  </div>
</template>