<script setup lang="ts">
const model = defineModel<string>({ default: '' })
defineProps<{ label: string; error?: string | null; hint?: string }>()

const visible = ref(false)
function generate() {
  model.value = generatePassword()
  visible.value = true // the administrator has to see it to pass it on
}
</script>

<template>
  <div>
    <AppInput v-model="model" v-model:reveal="visible" type="password" ltr autocomplete="new-password" :label="label" :error="error" :hint="hint" />
    <div class="mt-1.5 flex justify-end text-xs">
      <button type="button" class="font-medium text-indigo-700 hover:underline" @click="generate">{{ $t('users.generate') }}</button>
    </div>
  </div>
</template>