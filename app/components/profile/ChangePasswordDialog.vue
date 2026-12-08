<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })

const { t } = useI18n()
const api = useApi()
const notify = useNotify()
const errorText = useErrorText()

const MIN = 10
const MAX_BYTES = 72

const step = ref(1)
const current = ref('')
const next = ref('')
const again = ref('')
const saving = ref(false)
// the current password that the server has already confirmed (the next step opens only after that)
const verified = ref<string | null>(null)
const error = ref<string | null>(null)
const currentError = ref<string | null>(null)

const labels = computed(() => [t('profile.pw.step1'), t('profile.pw.step2'), t('profile.pw.step3')])

// the rules of the new password, shown as a checklist
const rules = computed(() => [
  { ok: next.value.length >= MIN, label: t('password.rule', { n: MIN }) },
  { ok: next.value.length > 0 && byteLength(next.value) <= MAX_BYTES, label: t('password.ruleMax', { n: MAX_BYTES }) },
  { ok: next.value.length > 0 && next.value !== current.value, label: t('password.ruleDifferent') },
])
const newOk = computed(() => rules.value.every((r) => r.ok))

// each step is done (its part of the bar is full) in this order
const done = computed(() => [
  current.value.length > 0,
  newOk.value,
  newOk.value && again.value !== '' && again.value === next.value,
])
const filled = computed(() => done.value.filter(Boolean).length)

watch(open, (v) => {
  if (!v) return
  step.value = 1
  current.value = next.value = again.value = ''
  verified.value = null
  error.value = null
  currentError.value = null
})

// the cursor goes to the field of the new step
watch(step, async () => {
  await nextTick()
  document.querySelector<HTMLInputElement>('#pw-step input')?.focus()
})

function back() {
  if (step.value > 1) step.value--
  else open.value = false
}

async function advance() {
  if (!done.value[step.value - 1]) return
  if (step.value === 1 && verified.value !== current.value) {
    if (!(await checkCurrent())) return
  }
  if (step.value < 3) { step.value++; return }
  await submit()
}

/** Step 1: the server says whether the current password is right; a wrong one keeps the person on this step */
async function checkCurrent(): Promise<boolean> {
  saving.value = true
  error.value = null
  try {
    await api.post('/auth/check-password', { currentPassword: current.value })
    verified.value = current.value
    return true
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422 && err.field('currentPassword')) currentError.value = t('password.wrongCurrent')
    else if (err.status === 429) currentError.value = t('errors.tooManyAttempts')
    else error.value = errorText.of(e)
    return false
  } finally {
    saving.value = false
  }
}

async function submit() {
  saving.value = true
  error.value = null
  try {
    await api.post('/auth/change-password', { currentPassword: current.value, newPassword: next.value })
    notify.success(t('toast.passwordChanged'))
    open.value = false
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422 && err.field('currentPassword')) {
      currentError.value = t('password.wrongCurrent')
      verified.value = null
      step.value = 1
    } else if (err.status === 422 && err.field('newPassword')) {
      error.value = err.field('newPassword')
      step.value = 2
    } else if (err.status === 429) {
      notify.error(t('errors.tooManyAttempts'))
    } else {
      error.value = errorText.of(e)
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <AppModal v-model:open="open" :title="$t('profile.changePassword')">
    <div class="mb-5" role="progressbar" :aria-valuenow="filled" aria-valuemin="0" aria-valuemax="3">
      <div class="flex gap-2">
        <div v-for="i in 3" :key="i" class="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div class="h-full rounded-full bg-indigo-600 transition-all duration-500" :style="{ width: done[i - 1] ? '100%' : '0%' }" />
        </div>
      </div>
      <div class="mt-2 flex gap-2 text-xs">
        <span v-for="i in 3" :key="i" class="flex-1"
              :class="step === i ? 'font-semibold text-indigo-700' : done[i - 1] ? 'text-slate-700' : 'text-slate-400'">{{ i }}. {{ labels[i - 1] }}</span>
      </div>
    </div>

    <ErrorToast v-if="error" :message="error" class="mb-3" />

    <form id="pw-form" novalidate @submit.prevent="advance">
      <div id="pw-step" class="space-y-3">
        <template v-if="step === 1">
          <p class="text-sm text-slate-600">{{ $t('profile.pw.intro1') }}</p>
          <AppInput v-model="current" type="password" ltr autocomplete="current-password" :label="$t('password.current')" :error="currentError" @update:model-value="currentError = null" />
        </template>

        <template v-else-if="step === 2">
          <p class="text-sm text-slate-600">{{ $t('profile.pw.intro2') }}</p>
          <AppInput v-model="next" type="password" ltr autocomplete="new-password" :label="$t('password.new')" />
          <ul class="space-y-1.5 text-sm">
            <li v-for="r in rules" :key="r.label" class="flex items-center gap-2" :class="r.ok ? 'text-emerald-600' : 'text-slate-500'">
              <span class="flex size-4 items-center justify-center rounded-full" :class="r.ok ? 'bg-emerald-100' : 'bg-slate-200'">
                <AppIcon v-if="r.ok" name="check" class="size-3" />
              </span>
              {{ r.label }}
            </li>
          </ul>
        </template>

        <template v-else>
          <p class="text-sm text-slate-600">{{ $t('profile.pw.intro3') }}</p>
          <AppInput v-model="again" type="password" ltr autocomplete="new-password" :label="$t('password.repeat')"
                    :error="again !== '' && again !== next ? $t('password.mismatch') : null" />
        </template>
      </div>
    </form>

    <template #footer>
      <AppButton variant="secondary" :disabled="saving" @click="back">{{ step > 1 ? $t('profile.pw.back') : $t('common.cancel') }}</AppButton>
      <AppButton type="submit" form="pw-form" :loading="saving" :disabled="!done[step - 1]">
        {{ step < 3 ? $t('profile.pw.next') : $t('profile.pw.submit') }}
      </AppButton>
    </template>
  </AppModal>
</template>