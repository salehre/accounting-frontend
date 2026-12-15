<script setup lang="ts">
import type { Product, Warehouse } from '~/types/inventory'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ kind: 'product' | 'warehouse'; item: Product | Warehouse | null }>() // item null = create
const emit = defineEmits<{ saved: [] }>()

const { t } = useI18n()
const api = useApi()
const notify = useNotify()
const errorText = useErrorText()

const code = ref('')
const name = ref('')
const unit = ref('')
const price = ref<number | null>(null)
const minStock = ref('')
const saving = ref(false)
const error = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})

const path = computed(() => (props.kind === 'product' ? '/inventory/products' : '/inventory/warehouses'))

watch(open, (v) => {
  if (!v) return
  error.value = null
  errs.value = {}
  const i = props.item as Product | null
  code.value = i?.code ?? ''
  name.value = i?.name ?? ''
  unit.value = (i as Product | null)?.unit ?? ''
  price.value = (i as Product | null)?.salePrice || null
  const m = (i as Product | null)?.minStock
  minStock.value = m && Number(m) > 0 ? formatQty(m, 'en') : ''
})

function validate(): boolean {
  errs.value = {}
  code.value = code.value.trim()
  if (!/^[A-Za-z0-9._-]{1,40}$/.test(code.value)) errs.value.code = t('inventory.errors.code')
  if (!name.value.trim()) errs.value.name = t('inventory.errors.nameRequired')
  else if (name.value.length > 200) errs.value.name = t('inventory.errors.nameLong')
  if (props.kind === 'product' && unit.value.length > 30) errs.value.unit = t('inventory.errors.unitLong')
  if (props.kind === 'product' && minStock.value.trim() && parseQty(minStock.value) === null) errs.value.minStock = t('inventory.errors.minStock')
  return !Object.values(errs.value).some(Boolean)
}

async function save() {
  error.value = null
  if (!validate()) return
  saving.value = true
  try {
    const body: Record<string, unknown> = { code: code.value, name: name.value.trim() }
    if (props.kind === 'product') { body.unit = unit.value.trim() || t('inventory.defaultUnit'); body.salePrice = price.value ?? 0; body.minStock = minStock.value.trim() ? parseQty(minStock.value) : null }
    if (!props.item) await api.post(path.value, body)
    else await api.patch(`${path.value}/${props.item.id}`, body)
    notify.success(t(props.item ? 'inventory.toast.updated' : 'inventory.toast.created', { name: name.value.trim() }))
    open.value = false
    emit('saved')
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422 && Object.keys(err.errors).length > 0) {
      for (const [field, msgs] of Object.entries(err.errors)) errs.value[field] = errorText.text(msgs[0] ?? '')
    } else {
      error.value = errorText.of(e)
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <AppModal v-model:open="open" :title="$t(`inventory.${kind}.${item ? 'editTitle' : 'addTitle'}`)">
    <form id="catalog-form" class="space-y-4" novalidate @submit.prevent="save">
      <ErrorToast v-if="error" :message="error" />
      <AppInput v-model="code" :label="$t('inventory.code')" ltr :error="errs.code" :hint="$t('inventory.codeHint')" />
      <AppInput v-model="name" :label="$t('inventory.name')" :error="errs.name" :autofocus="true" />
      <template v-if="kind === 'product'">
        <AppInput v-model="unit" :label="$t('inventory.unit')" :hint="$t('inventory.unitHint')" :error="errs.unit" />
        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700">{{ $t('inventory.salePrice') }}</label>
          <MoneyInput v-model="price" :invalid="!!errs.salePrice" :aria-label="$t('inventory.salePrice')" placeholder="0" />
          <p v-if="errs.salePrice" class="mt-1 text-xs text-red-600">{{ errs.salePrice }}</p>
          <p v-else class="mt-1 text-xs text-slate-500">{{ $t('inventory.salePriceHint') }}</p>
        </div>
        <AppInput v-model="minStock" :label="$t('inventory.minStock')" ltr :hint="$t('inventory.minStockHint')" :error="errs.minStock" />
      </template>
    </form>
    <template #footer>
      <AppButton variant="secondary" @click="open = false">{{ $t('common.cancel') }}</AppButton>
      <AppButton type="submit" form="catalog-form" :loading="saving">{{ $t('common.save') }}</AppButton>
    </template>
  </AppModal>
</template>