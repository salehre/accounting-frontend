<script setup lang="ts">
const model = defineModel<string>({ default: '' })
// a password field has an eye button; `reveal` lets a parent read or set the "shown" state too
const reveal = defineModel<boolean>('reveal', { default: false })
const props = defineProps<{
  label: string
  type?: string
  error?: string | null
  autocomplete?: string
  ltr?: boolean      // codes, user names, e-mail, passwords: always typed left to right
  alignStart?: boolean // with ltr: still start the text at the reading side of the page (right in a right-to-left page)
  autofocus?: boolean
  disabled?: boolean
  hint?: string
  noEye?: boolean    // a password field without the show/hide button (the sign-in forms)
}>()
const id = useId()
const isPassword = computed(() => props.type === 'password' && !props.noEye)
const inputType = computed(() => (isPassword.value && reveal.value ? 'text' : (props.type ?? 'text')))
</script>

<template>
  <div>
    <label :for="id" class="mb-1.5 block text-sm font-medium text-slate-700">{{ label }}</label>
    <div class="relative">
      <input
          :id="id"
          v-model="model"
          :type="inputType"
          :autocomplete="autocomplete"
          :autofocus="autofocus"
          :disabled="disabled"
          :dir="ltr ? 'ltr' : undefined"
          :aria-invalid="error ? 'true' : undefined"
          class="block w-full rounded-lg border bg-surface px-3 py-2.5 text-sm shadow-sm outline-none transition
               focus:ring-2 focus:ring-indigo-500/40 disabled:bg-slate-100 disabled:text-slate-500"
          :class="[error ? 'border-red-400 focus:border-red-500' : 'border-slate-300 focus:border-indigo-500', alignStart ? 'rtl:text-right' : '', isPassword ? 'rtl:pl-10 ltr:pr-10' : '']"
      >
      <button
          v-if="isPassword"
          type="button"
          class="absolute inset-y-0 inset-e-1.5 my-auto flex size-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:pointer-events-none"
          :disabled="disabled"
          :aria-label="reveal ? $t('password.hide') : $t('password.show')"
          :aria-pressed="reveal"
          :title="reveal ? $t('password.hide') : $t('password.show')"
          @click="reveal = !reveal"
      >
        <AppIcon :name="reveal ? 'eye-off' : 'eye'" />
      </button>
    </div>
    <p v-if="hint && !error" class="mt-1 text-xs text-slate-500">{{ hint }}</p>
    <p v-if="error" class="mt-1 text-xs text-red-600">{{ error }}</p>
  </div>
</template>