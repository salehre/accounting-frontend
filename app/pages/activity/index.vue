<script setup lang="ts">
interface Row {
  id: number; source: 'activity' | 'login'; userId: number | null; userName: string; resource: string; action: string
  targetId: string | null; method: string; status: number; ip: string | null; fields: string[]; createdAt: string
}

const { t, te } = useI18n()
const fmt = useFormat()
const api = useApi()
const errorText = useErrorText()
useHead({ title: computed(() => t('menu.activity')) })

const PAGE_SIZE = 50
const data = ref({ items: [] as Row[], total: 0, users: [] as Array<{ userId: number; userName: string }>, resources: [] as string[] })
const loading = ref(true)
const error = ref<string | null>(null)
const userId = ref('')
const resource = ref('')
const from = ref('')
const to = ref('')
const page = ref(1)

const resourceLabel = (r: string) => (te(`activity.resource.${r}`) ? t(`activity.resource.${r}`) : r)
// the same action can mean something else on another resource (a cheque is "cleared" = collected), so that wins
const actionLabel = (a: string, r: string) => {
  if (te(`activity.actionOn.${r}.${a}`)) return t(`activity.actionOn.${r}.${a}`)
  return te(`activity.action.${a}`) ? t(`activity.action.${a}`) : a
}
const fieldLabel = (f: string) => (te(`activity.field.${f}`) ? t(`activity.field.${f}`) : f)
const fieldsText = (list: string[]) => list.map(fieldLabel).join('، ')
const failed = (r: Row) => r.status >= 400
const when = (iso: string) => fmt.moment(iso)

const userOptions = computed(() => [{ value: '', label: t('activity.allUsers') }, ...data.value.users.map((u) => ({ value: String(u.userId), label: u.userName }))])
const resourceOptions = computed(() => [{ value: '', label: t('activity.allAreas') }, ...data.value.resources.map((r) => ({ value: r, label: resourceLabel(r) }))])

let seq = 0
async function load() {
  const mine = ++seq
  loading.value = true
  error.value = null
  try {
    const r = await api.get<typeof data.value>('/activity-log', {
      userId: userId.value || undefined, resource: resource.value || undefined,
      from: from.value || undefined, to: to.value || undefined, page: page.value, pageSize: PAGE_SIZE,
    })
    if (mine === seq) data.value = r
  } catch (e) {
    if (mine === seq) error.value = errorText.of(e)
  } finally {
    if (mine === seq) loading.value = false
  }
}
onMounted(load)
watch([userId, resource, from, to], () => { page.value = 1; void load() })
watch(page, () => { void load() })
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-6">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{{ $t('menu.activity') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('activity.subtitle') }}</p>
    </div>

    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <AppSelect v-model="userId" :label="$t('activity.user')" :options="userOptions" />
      <AppSelect v-model="resource" :label="$t('activity.area')" :options="resourceOptions" />
      <DateInput v-model="from" :label="$t('activity.from')" />
      <DateInput v-model="to" :label="$t('activity.to')" />
    </div>

    <ErrorToast v-if="error" :message="error" @retry="load" />
    <div v-else-if="!loading && !data.items.length" class="rounded-xl border border-dashed border-slate-300 bg-surface px-6 py-10 text-center text-sm text-slate-500">{{ $t('activity.empty') }}</div>

    <div v-else class="overflow-x-auto rounded-xl bg-surface">
      <table class="w-full min-w-190 text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500">
        <tr>
          <th class="px-4 py-3 text-start font-medium">{{ $t('activity.time') }}</th>
          <th class="px-4 py-3 text-start font-medium">{{ $t('activity.user') }}</th>
          <th class="px-4 py-3 text-start font-medium">{{ $t('activity.what') }}</th>
          <th class="px-4 py-3 text-start font-medium">{{ $t('activity.fields') }}</th>
          <th class="px-4 py-3 text-start font-medium">{{ $t('activity.ip') }}</th>
        </tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
        <template v-if="loading">
          <tr v-for="r in 8" :key="r" class="animate-pulse" aria-hidden="true">
            <td v-for="(w, c) in ['8rem', '6rem', '60%', '6rem', '5rem']" :key="c" class="px-4 py-3.5"><div class="h-4 rounded bg-slate-200" :class="c > 0 ? 'mx-auto' : ''" :style="{ width: w }" /></td>
          </tr>
        </template>
        <tr v-for="r in data.items" v-else :key="`${r.source}-${r.id}`">
          <td class="px-4 py-3.5 whitespace-nowrap text-slate-600">{{ when(r.createdAt) }}</td>
          <td class="px-4 py-3.5 font-medium">{{ r.userName }}</td>
          <td class="px-4 py-3.5">
            <div class="flex flex-col items-start gap-1">
              <span class="rounded-full px-2.5 py-0.5 text-xs font-medium" :class="failed(r) ? 'bg-red-50 text-red-700' : r.resource === 'session' ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700'">{{ actionLabel(r.action, r.resource) }}</span>
              <span v-if="r.resource !== 'session' || r.targetId" class="flex items-center gap-1.5">
                <template v-if="r.resource !== 'session'">{{ resourceLabel(r.resource) }}</template>
                <span v-if="r.targetId" class="text-xs text-slate-400" dir="ltr">#{{ r.targetId }}</span>
              </span>
            </div>
          </td>
          <td class="px-4 py-3.5 text-xs text-slate-500">{{ fieldsText(r.fields) }}</td>
          <td class="px-4 py-3.5 text-xs text-slate-500" dir="ltr">{{ r.ip }}</td>
        </tr>
        </tbody>
      </table>
    </div>

    <AppPagination v-if="data.total > PAGE_SIZE" v-model:page="page" :page-size="PAGE_SIZE" :total="data.total" />
  </div>
</template>