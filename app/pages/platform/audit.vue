<script setup lang="ts">
import type { PlatformAuditRow } from '~/types/platform'
import {usePlatformApi} from "~/composables/usePlatformApi.ts";
import {usePlatformError} from "~/composables/usePlatformError.ts";

definePageMeta({ layout: 'platform', middleware: 'platform-auth' })

const { t, te } = useI18n()
const api = usePlatformApi()
const perr = usePlatformError()
const fmt = useFormat()
useHead({ title: computed(() => t('platform.audit.title')) })

const ACTIONS = [
  'tenant_create', 'tenant_rename', 'tenant_renew', 'tenant_suspend', 'tenant_activate', 'tenant_plan',
  'license_issue', 'license_revoke', 'override', 'plan', 'platform_login',
]

const rows = ref<PlatformAuditRow[]>([])
const loading = ref(true)
const loadError = ref<string | null>(null)
const company = ref('')
const action = ref('')
const limit = ref('50')
const page = ref(1)
const total = ref(0)

const actionOptions = computed(() => [
  { value: '', label: t('platform.audit.allActions') },
  ...ACTIONS.map((a) => ({ value: a, label: actionLabel(a) })),
])
const limitOptions = [{ value: '50', label: '50' }, { value: '100', label: '100' }, { value: '200', label: '200' }]

const actionLabel = (a: string) => (te(`platform.action.${a}`) ? t(`platform.action.${a}`) : a)
const dayTime = (v: string | null | undefined) => (v ? fmt.dateTime(v) : '—')

let seq = 0
async function load() {
  const mine = ++seq
  loadError.value = null
  try {
    const query: Record<string, unknown> = { pageSize: Number(limit.value), page: page.value }
    if (company.value.trim()) query.company = company.value.trim().toLowerCase()
    if (action.value) query.action = action.value
    const res = await api.get<{ data: PlatformAuditRow[], total: number }>('/platform/audit', query)
    if (mine === seq) { rows.value = res.data; total.value = res.total }
  } catch (e) {
    if (mine === seq) loadError.value = perr.of(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(company, () => { clearTimeout(timer); timer = setTimeout(() => { page.value = 1; void load() }, 300) })
watch([action, limit], () => { page.value = 1; void load() })
watch(page, () => { void load() })
onBeforeUnmount(() => clearTimeout(timer))
onMounted(load)

const detailParts = (row: PlatformAuditRow) => auditDetailParts(row, t, te, fmt.date)
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-4">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{{ $t('platform.audit.title') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('platform.audit.subtitle') }}</p>
    </div>

    <div class="flex flex-wrap items-end gap-3 rounded-xl bg-surface p-4">
      <div class="min-w-48 flex-1"><AppInput v-model="company" :label="$t('platform.audit.company')" ltr /></div>
      <div class="w-56"><AppSelect v-model="action" :label="$t('platform.audit.action')" :options="actionOptions" /></div>
      <div class="w-28"><AppSelect v-model="limit" :label="$t('platform.audit.count')" :options="limitOptions" /></div>
    </div>

    <ErrorToast v-if="loadError" :message="loadError" @retry="load" />

    <div v-else class="overflow-x-auto rounded-xl bg-surface">
      <table class="w-full min-w-205 text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500">
        <tr>
          <th class="px-4 py-3 text-start font-medium">{{ $t('platform.audit.when') }}</th>
          <th class="px-4 py-3 text-start font-medium">{{ $t('platform.audit.action') }}</th>
          <th class="px-4 py-3 text-start font-medium">{{ $t('platform.audit.company') }}</th>
          <th class="px-4 py-3 text-start font-medium">{{ $t('platform.audit.details') }}</th>
          <th class="px-4 py-3 text-start font-medium">{{ $t('platform.audit.by') }}</th>
        </tr>
        </thead>
        <tbody>
        <template v-if="loading">
          <tr v-for="r in 8" :key="r" class="animate-pulse border-t border-slate-100" aria-hidden="true">
            <td v-for="(w, c) in ['8rem', '6rem', '6rem', '65%', '6rem']" :key="c" class="px-4 py-3"><div class="h-4 rounded bg-slate-200" :class="c > 0 ? 'mx-auto' : ''" :style="{ width: w }" /></td>
          </tr>
        </template>
        <tr v-else-if="rows.length === 0"><td colspan="5" class="px-4 py-10 text-center text-slate-500">{{ $t('platform.audit.empty') }}</td></tr>
        <tr v-for="r in rows" v-else :key="r.id" class="border-t border-slate-100 align-top">
          <td class="whitespace-nowrap px-4 py-2.5">{{ dayTime(r.at) }}</td>
          <td class="px-4 py-2.5 font-medium">{{ actionLabel(r.action) }}</td>
          <td class="rtl:text-right px-4 py-2.5" dir="ltr">
            <NuxtLink v-if="r.company" :to="`/platform/companies/${r.company}`" class="hover:underline">{{ r.company }}</NuxtLink>
            <span v-else>—</span>
          </td>
          <td class="wrap-break-word px-4 py-2.5 text-xs text-slate-600">
            <template v-for="(d, i) in detailParts(r)" :key="d.k"><template v-if="i"> · </template><bdi>{{ d.k }}:</bdi> <bdi>{{ d.v }}</bdi></template>
          </td>
          <td class="rtl:text-right px-4 py-2.5 text-xs" dir="ltr">{{ r.by }}</td>
        </tr>
        </tbody>
      </table>
    </div>

    <AppPagination v-if="!loading && total > Number(limit)" v-model:page="page" :page-size="Number(limit)" :total="total" />
  </div>
</template>