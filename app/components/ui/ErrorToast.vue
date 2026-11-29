<script setup lang="ts">
/**
 * Shows an error as a toast instead of a card in the page. It draws nothing itself:
 *   <ErrorToast v-if="error" :message="error" />                      the toast appears when the message is set
 *   <ErrorToast v-if="loadError" :message="loadError" @retry="load" />    adds a "try again" button to the toast
 * A page keeps its own `error` ref (cleared before every try), so this works for forms and for loading alike.
 */
import { toast } from 'vue-sonner'

const props = defineProps<{ message?: string | null }>()
const emit = defineEmits<{ (e: 'retry'): void }>()
const { t } = useI18n()
// a declared emit is not in $attrs, so ask the vnode whether the parent listens to @retry
const hasRetry = !!getCurrentInstance()?.vnode.props?.onRetry

function show(message?: string | null) {
  if (!message) return
  const canRetry = hasRetry
  toast.error(message, {
    id: `err:${message}`, // the same message never piles up twice
    duration: canRetry ? 10000 : 7000,
    ...(canRetry ? { action: { label: t('common.retry'), onClick: () => emit('retry') } } : {}),
  })
}

watch(() => props.message, show, { immediate: true })
</script>

<template><span v-if="false" /></template>