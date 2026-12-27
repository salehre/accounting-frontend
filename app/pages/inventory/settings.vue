<script setup lang="ts">
import type { ComboOption } from '~/types/api'
import type { InventorySettings } from '~/types/inventory'

const { t } = useI18n()
const api = useApi()
const notify = useNotify()
const session = useSessionStore()
const errorText = useErrorText()
useHead({ title: computed(() => t('inventory.settings.title')) })

const canManage = computed(() => session.can('inventory.manage') && !session.readOnly)
const settings = ref<InventorySettings | null>(null)
const method = ref('average')
const inventoryId = ref<number | string | null>(null)
const loadError = ref<string | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})

const accountOptions = computed<ComboOption[]>(() => (settings.value?.accounts ?? []).map((a) => ({ value: a.id, label: `${a.code} ${a.name}` })))
const methodOptions = computed(() => ['average', 'fifo'].map((m) => ({ value: m, label: t(`inventory.settings.${m}`) })))

function fill(s: InventorySettings) {
  settings.value = s
  method.value = s.costingMethod
  inventoryId.value = s.inventoryAccountId
}

onMounted(async () => {
  try { fill(await api.get<InventorySettings>('/inventory/settings')) } catch (e) { loadError.value = errorText.of(e) }
})

async function save() {
  formError.value = null
  errs.value = {}
  if (inventoryId.value === null) { errs.value.inventoryAccountId = t('inventory.settings.accountRequired'); return }
  saving.value = true
  try {
    const body: Record<string, unknown> = { inventoryAccountId: Number(inventoryId.value) }
    if (!settings.value?.methodLocked) body.costingMethod = method.value
    fill(await api.put<InventorySettings>('/inventory/settings', body))
    notify.success(t('inventory.settings.saved'))
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422 && Object.keys(err.errors).length) {
      for (const [k, msgs] of Object.entries(err.errors)) errs.value[k] = errorText.text(msgs[0] ?? '')
    } else {
      formError.value = errorText.of(e)
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-4">
    <div>
      <h1 class="text-2xl font-bold text-slate-900">{{ $t('inventory.settings.title') }}</h1>
      <p class="mt-1 text-sm text-slate-600">{{ $t('inventory.settings.subtitle') }}</p>
    </div>

    <ErrorToast v-if="loadError" :message="loadError" />
    <div v-if="!settings && !loadError" role="status" :aria-label="$t('common.loading')" class="space-y-5 rounded-xl bg-surface p-4 sm:p-5">
      <div>
        <div>
          <div class="mb-2 h-3.5 w-36 animate-pulse rounded bg-slate-200" />
          <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
          <div class="mt-1.5 h-3 w-3/4 animate-pulse rounded bg-slate-100" />
        </div>
        <div class="mt-2 space-y-2"><div class="h-3 w-5/6 animate-pulse rounded bg-slate-100" /><div class="h-3 w-4/6 animate-pulse rounded bg-slate-100" /></div>
      </div>
      <div>
        <div class="mb-2 h-3.5 w-32 animate-pulse rounded bg-slate-200" />
        <div class="h-10.5 w-full rounded-lg border border-slate-200 bg-surface"><div class="m-3 h-4 w-1/3 animate-pulse rounded bg-slate-100" /></div>
        <div class="mt-1.5 h-3 w-4/5 animate-pulse rounded bg-slate-100" />
      </div>
      <div class="flex justify-end"><div class="rounded-lg h-10.5 w-24 animate-pulse bg-slate-200" /></div>
    </div>

    <form v-if="settings" class="space-y-5 rounded-xl bg-surface p-4 sm:p-5" novalidate @submit.prevent="save">
      <ErrorToast v-if="formError" :message="formError" />

      <div>
        <AppSelect v-model="method" :label="$t('inventory.settings.method')" :options="methodOptions" :disabled="settings.methodLocked || !canManage" :error="errs.costingMethod" />
        <p class="mt-1 text-xs text-slate-500">{{ settings.methodLocked ? $t('inventory.settings.methodLocked') : $t('inventory.settings.methodHint') }}</p>
        <ul class="mt-2 space-y-1 text-xs text-slate-600">
          <li><b>{{ $t('inventory.settings.average') }}:</b> {{ $t('inventory.settings.averageHelp') }}</li>
          <li><b>{{ $t('inventory.settings.fifo') }}:</b> {{ $t('inventory.settings.fifoHelp') }}</li>
        </ul>
      </div>

      <div>
        <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('inventory.settings.inventoryAccount') }}</label>
        <ComboBox v-model="inventoryId" :options="accountOptions" :invalid="!!errs.inventoryAccountId" :aria-label="$t('inventory.settings.inventoryAccount')" :placeholder="$t('entries.form.searchAccount')" />
        <p v-if="errs.inventoryAccountId" class="mt-1 text-xs text-red-600">{{ errs.inventoryAccountId }}</p>
        <p v-else class="mt-1 text-xs text-slate-500">{{ $t('inventory.settings.inventoryAccountHint') }}</p>
      </div>

      <div v-if="canManage" class="flex justify-end"><AppButton type="submit" :loading="saving">{{ $t('common.save') }}</AppButton></div>
    </form>
  </div>
</template>