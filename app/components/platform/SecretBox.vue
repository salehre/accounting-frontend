<script setup lang="ts">
/** A value that is shown only once (a license key, a first password), with a button to copy it. */
const props = defineProps<{ value: string }>()
const { t } = useI18n()
const notify = useNotify()
const root = ref<HTMLElement | null>(null)

/**
 * navigator.clipboard exists only on a secure page (https or localhost). On a plain http address
 * (a test server opened by its IP) it is missing, so fall back to the old select-and-copy way.
 * The helper field is put inside this component, because a modal dialog blocks focus outside itself.
 */
function legacyCopy(text: string): boolean {
  const host = root.value
  if (!host) return false
  const field = document.createElement('textarea')
  field.value = text
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.top = '0'
  field.style.opacity = '0'
  host.appendChild(field)
  try {
    field.focus()
    field.select()
    field.setSelectionRange(0, text.length)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    host.removeChild(field)
  }
}

async function copy() {
  let done = false
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(props.value)
      done = true
    } catch { /* fall back below */ }
  }
  if (!done) done = legacyCopy(props.value)
  if (done) notify.success(t('platform.copied'))
  else notify.warning(t('platform.copyFailed'))
}
</script>

<template>
  <div ref="root" class="flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 p-2">
    <code class="min-w-0 flex-1 select-all break-all px-1 font-mono text-sm text-slate-900" dir="ltr">{{ value }}</code>
    <AppButton variant="secondary" @click="copy">{{ $t('platform.copy') }}</AppButton>
  </div>
</template>