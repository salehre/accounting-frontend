<script setup lang="ts">
withDefaults(defineProps<{
  variant?: 'primary' | 'secondary' | 'danger'
  loading?: boolean
  disabled?: boolean
  type?: 'button' | 'submit'
}>(), { variant: 'primary', type: 'button' })
</script>

<template>
  <button
      :type="type"
      :disabled="loading || disabled"
      :data-cuelume-tap="variant === 'danger' ? 'close' : ''"
      :data-cuelume-emphasis="variant === 'secondary' ? 'subtle' : undefined"
      class="inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition
           focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 disabled:cursor-not-allowed disabled:opacity-60"
      :class="{
      'bg-indigo-600 text-white hover:bg-primary-hover': variant === 'primary',
      'border border-slate-300 bg-surface text-slate-700 hover:bg-slate-50': variant === 'secondary',
      'bg-danger text-white hover:bg-danger-hover': variant === 'danger',
    }"
  >
    <span v-if="loading" class="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
    <slot />
  </button>
</template>