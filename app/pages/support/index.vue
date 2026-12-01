<script setup lang="ts">
interface Row { id: number; subject: string; category: string; status: string; lastMessageAt: string }

const { t } = useI18n()
const api = useApi()
const notify = useNotify()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('support.title')) })

const info = ref<{ enabled: boolean; email: string; phone: string; hours: string } | null>(null)
const rows = ref<Row[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const formOpen = ref(false)
const saving = ref(false)
const form = reactive({ subject: '', category: 'general', body: '' })
const categories = computed(() => ['general', 'technical', 'billing', 'suggestion'].map((c) => ({ value: c, label: t(`support.category.${c}`) })))

async function load() {
  loading.value = true
  error.value = null
  try {
    info.value = await api.get('/support/info')
    if (info.value?.enabled) rows.value = await api.get<Row[]>('/support/tickets')
  } catch (e) {
    error.value = errorText.of(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)

async function submit() {
  saving.value = true
  try {
    const created = await api.post<{ id: number }>('/support/tickets', { ...form })
    notify.success(t('support.created'))
    await navigateTo(`/support/${created.id}`)
  } catch (e) {
    notify.error(errorText.of(e))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold text-slate-900">{{ $t('support.title') }}</h1>
        <p class="mt-1 text-sm text-slate-600">{{ $t('support.subtitle') }}</p>
      </div>
      <AppButton v-if="info?.enabled" @click="formOpen = !formOpen"><AppIcon name="plus" />{{ $t('support.newTicket') }}</AppButton>
    </div>

    <ErrorToast v-if="error" :message="error" @retry="load" />

    <section v-if="info" class="grid gap-4 rounded-xl bg-surface p-5 text-sm sm:grid-cols-3">
      <div v-if="info.email" class="flex items-start gap-3">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700"><AppIcon name="mail" /></span>
        <div class="min-w-0"><div class="text-xs pb-1 text-slate-500">{{ $t('support.email') }}</div><a :href="`mailto:${info.email}`" class="block truncate font-medium text-indigo-700 hover:underline" dir="ltr">{{ info.email }}</a></div>
      </div>
      <div v-if="info.phone" class="flex items-start gap-3">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700"><AppIcon name="phone" /></span>
        <div class="min-w-0"><div class="text-xs pb-1 text-slate-500">{{ $t('support.phone') }}</div><a :href="`tel:${info.phone}`" class="block font-medium text-indigo-700 hover:underline" dir="ltr">{{ info.phone }}</a></div>
      </div>
      <div v-if="info.hours" class="flex items-start gap-3">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700"><AppIcon name="clock" /></span>
        <div class="min-w-0"><div class="text-xs pb-1 text-slate-500">{{ $t('support.hours') }}</div><div class="font-medium text-slate-800">{{ info.hours }}</div></div>
      </div>
    </section>

    <form v-if="formOpen && info?.enabled" class="space-y-4 rounded-xl bg-surface p-5" @submit.prevent="submit">
      <div class="grid gap-4 sm:grid-cols-3">
        <div class="sm:col-span-2"><AppInput v-model="form.subject" :label="$t('support.subject')" /></div>
        <AppSelect v-model="form.category" :label="$t('support.categoryLabel')" :options="categories" />
      </div>
      <textarea v-model="form.body" rows="6" maxlength="5000" :placeholder="$t('support.bodyPlaceholder')" :aria-label="$t('support.bodyPlaceholder')"
                class="block w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/40" />
      <div class="flex justify-end">
        <AppButton type="submit" :loading="saving" :disabled="form.subject.trim().length < 3 || form.body.trim().length < 3"><AppIcon name="send" />{{ $t('support.send') }}</AppButton>
      </div>
    </form>

    <template v-if="info?.enabled">
      <div v-if="loading" role="status" aria-busy="true" :aria-label="$t('common.loading')" class="animate-pulse">
        <div class="overflow-x-auto rounded-xl bg-surface">
          <table class="w-full min-w-120 text-sm">
            <thead class="bg-slate-50 text-xs">
            <tr>
              <th v-for="(w, i) in ['40%', '45%', '40%', '50%']" :key="i" class="px-4 py-3"><div class="bg-slate-200 h-3 rounded my-0.5" :style="{ width: w }" /></th>
            </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
            <tr v-for="r in 5" :key="r">
              <td class="px-4 py-3.5"><div class="bg-slate-200 h-4 rounded my-0.5" style="width: 80%" /></td>
              <td class="px-4 py-3.5"><div class="bg-slate-200 h-4 rounded my-0.5" style="width: 5rem" /></td>
              <td class="px-4 py-3.5"><div class="bg-slate-200 h-5 rounded-full" style="width: 4rem" /></td>
              <td class="px-4 py-3.5"><div class="bg-slate-200 h-4 rounded my-0.5" style="width: 6rem" /></td>
            </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div v-else-if="!rows.length" class="rounded-xl border border-dashed border-slate-300 bg-surface px-6 py-10 text-center text-sm text-slate-500">{{ $t('support.empty') }}</div>
      <div v-else class="overflow-x-auto rounded-xl bg-surface">
        <table class="w-full min-w-120 text-sm">
          <thead class="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th class="px-4 py-3 text-start font-medium">{{ $t('support.subject') }}</th>
            <th class="px-4 py-3 text-start font-medium">{{ $t('support.categoryLabel') }}</th>
            <th class="px-4 py-3 text-start font-medium">{{ $t('support.statusLabel') }}</th>
            <th class="px-4 py-3 text-start font-medium">{{ $t('support.lastActivity') }}</th>
          </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
          <tr v-for="r in rows" :key="r.id" class="hover:bg-slate-50">
            <td class="px-4 py-3.5"><NuxtLink :to="`/support/${r.id}`" class="font-medium text-indigo-700 hover:underline">{{ r.subject }}</NuxtLink></td>
            <td class="px-4 py-3.5">{{ $t(`support.category.${r.category}`) }}</td>
            <td class="px-4 py-3.5"><TicketStatus :status="r.status" /></td>
            <td class="px-4 py-3.5 text-slate-600">{{ fmt.date(r.lastMessageAt) }}</td>
          </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>