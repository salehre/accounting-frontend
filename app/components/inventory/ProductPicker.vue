<script setup lang="ts">
import type { ComboOption } from '~/types/api'
import type { PickedProduct } from '~/types/inventory'

/**
 * Chooses one product by searching on the server, so the number of products does not matter.
 * The model is the whole product (not only its id): the form needs its unit and price,
 * and the product may no longer be among the results of a later search.
 */
const model = defineModel<PickedProduct | null>({ default: null })
const props = withDefaults(defineProps<{
  endpoint?: string
  includeInactive?: boolean
  invalid?: boolean
  ariaLabel?: string
  placeholder?: string
}>(), { endpoint: '/inventory/products' })
const emit = defineEmits<{ pick: [product: PickedProduct | null] }>()

const api = useApi()
const errorText = useErrorText()
const found = ref<PickedProduct[]>([])
const loading = ref(false)
const failed = ref<string | null>(null)
let started = false
let timer: ReturnType<typeof setTimeout> | undefined
let seq = 0

const options = computed<ComboOption[]>(() => found.value.map((p) => ({ value: p.id, label: p.name, sub: p.code })))

function search(q: string) {
  started = true
  clearTimeout(timer)
  const mine = ++seq
  // the old results go away at once: Enter must not choose from the previous search
  found.value = []
  failed.value = null
  loading.value = true
  timer = setTimeout(async () => {
    try {
      const res = await api.get<{ data: PickedProduct[] }>(props.endpoint, {
        search: normalizeDigits(q) || undefined,
        limit: 50,
        includeInactive: props.includeInactive ? 1 : undefined,
      })
      if (mine === seq) found.value = res.data
    } catch (e) {
      if (mine === seq) failed.value = errorText.of(e)
    } finally {
      if (mine === seq) loading.value = false
    }
  }, q ? 250 : 0)
}

// the first list is asked for when the field is first used, not once for every line of the form
function start() {
  if (!started) search('')
}

const id = computed({
  get: () => model.value?.id ?? null,
  set: (v: number | string | null) => {
    model.value = v === null ? null : found.value.find((p) => p.id === v) ?? null
    emit('pick', model.value)
  },
})
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div @focusin="start">
    <ComboBox v-model="id" :options="options" remote :loading="loading" :initial-label="model?.name" :empty-text="failed ?? undefined"
              :invalid="invalid" :aria-label="ariaLabel" :placeholder="placeholder" @search="search" />
  </div>
</template>
