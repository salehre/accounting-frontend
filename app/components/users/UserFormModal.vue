<script setup lang="ts">
import type { Role, UserItem } from '~/types/api'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ user: UserItem | null; roles: Role[] }>()
const emit = defineEmits<{ saved: [] }>()

const { t } = useI18n()
const api = useApi()
const notify = useNotify()
const session = useSessionStore()
const errorText = useErrorText()
const roleLabel = useRoleLabel()

const username = ref('')
const fullName = ref('')
const email = ref('')
const mobile = ref('')
const jobTitle = ref('')
const note = ref('')
const password = ref('')
const roleId = ref('')
const saving = ref(false)
const error = ref<string | null>(null)
const errs = ref<Record<string, string | null>>({})

// ---- reset the password of the user being edited
const resetPassword = ref('')
const resetVisible = ref(false)
const resetting = ref(false)
const resetError = ref<string | null>(null)

const editing = computed(() => props.user !== null)
const isSelf = computed(() => props.user?.id === session.user?.id)
const canReset = computed(() => editing.value && !isSelf.value)
const roleOptions = computed(() => props.roles.map((r) => ({ value: String(r.id), label: roleLabel(r.name) })))

watch(open, (v) => {
  if (!v) return
  error.value = null
  errs.value = {}
  password.value = ''
  resetPassword.value = ''
  resetVisible.value = false
  resetError.value = null
  username.value = props.user?.username ?? ''
  fullName.value = props.user?.fullName ?? ''
  email.value = props.user?.email ?? ''
  mobile.value = props.user?.mobile ?? ''
  jobTitle.value = props.user?.jobTitle ?? ''
  note.value = props.user?.note ?? ''
  roleId.value = String(props.user?.roleId ?? props.roles.find((r) => r.name === 'viewer')?.id ?? props.roles[0]?.id ?? '')
})

/** Persian/Arabic digits become Latin; spaces, dashes and brackets are dropped. */
const cleanMobile = (v: string) => normalizeDigits(v.trim()).replace(/[\s()-]/g, '')

function validate(): boolean {
  errs.value = {}
  const u = username.value.trim().toLowerCase()
  username.value = u
  if (!/^[a-z0-9][a-z0-9._-]{2,49}$/.test(u)) errs.value.username = t('users.errors.username')
  if (!editing.value) {
    if (password.value.length < 10) errs.value.password = t('users.errors.passwordShort')
    else if (byteLength(password.value) > 72) errs.value.password = t('users.errors.passwordLong')
  }
  if (!fullName.value.trim()) errs.value.fullName = t('users.errors.nameRequired')
  else if (fullName.value.length > 150) errs.value.fullName = t('users.errors.nameLong')
  if (email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) errs.value.email = t('users.errors.email')
  if (mobile.value.trim() && !/^\+?[0-9]{6,15}$/.test(cleanMobile(mobile.value))) errs.value.mobile = t('users.errors.mobile')
  if (jobTitle.value.length > 100) errs.value.jobTitle = t('users.errors.jobTitleLong')
  if (note.value.length > 500) errs.value.note = t('users.errors.noteLong')
  if (!roleId.value) errs.value.roleId = t('users.errors.roleRequired')
  return !Object.values(errs.value).some(Boolean)
}

async function save() {
  error.value = null
  if (!validate()) return
  saving.value = true
  let message: string | null = null
  const details = {
    email: email.value.trim() || null,
    mobile: cleanMobile(mobile.value) || null,
    jobTitle: jobTitle.value.trim() || null,
    note: note.value.trim() || null,
  }
  try {
    if (!props.user) {
      await api.post('/users', { username: username.value, fullName: fullName.value.trim(), password: password.value, roleId: Number(roleId.value), ...details })
      message = t('toast.userCreated', { name: fullName.value.trim() })
    } else {
      const body: Record<string, unknown> = {}
      if (username.value !== props.user.username) body.username = username.value
      if (fullName.value.trim() !== props.user.fullName) body.fullName = fullName.value.trim()
      if (Number(roleId.value) !== props.user.roleId) body.roleId = Number(roleId.value)
      for (const [k, v] of Object.entries(details)) {
        if (v !== ((props.user as unknown as Record<string, string | null>)[k] ?? null)) body[k] = v
      }
      if (Object.keys(body).length > 0) {
        await api.patch(`/users/${props.user.id}`, body)
        message = t('toast.userUpdated', { name: fullName.value.trim() })
      }
    }
    open.value = false
    emit('saved')
    if (message) notify.success(message)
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

function generateReset() {
  resetPassword.value = generatePassword()
  resetVisible.value = true // the administrator has to see it to pass it on
}

async function doReset() {
  if (!props.user || resetting.value) return
  resetError.value = null
  if (resetPassword.value.length < 10) { resetError.value = t('users.errors.passwordShort'); return }
  if (byteLength(resetPassword.value) > 72) { resetError.value = t('users.errors.passwordLong'); return }
  resetting.value = true
  try {
    await api.post(`/users/${props.user.id}/reset-password`, { newPassword: resetPassword.value })
    notify.success(t('toast.passwordReset', { name: props.user.fullName }))
    resetPassword.value = ''
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422 && err.field('newPassword')) resetError.value = errorText.text(err.field('newPassword') ?? '')
    else resetError.value = errorText.of(e)
  } finally {
    resetting.value = false
  }
}
</script>

<template>
  <AppModal v-model:open="open" :title="editing ? $t('users.editTitle') : $t('users.newTitle')">
    <form id="user-form" class="space-y-4" novalidate @submit.prevent="save">
      <ErrorToast v-if="error" :message="error" />
      <AppInput v-model="username" ltr autocomplete="off" :label="$t('users.username')" :error="errs.username" :hint="editing ? $t('users.usernameChangeHint') : $t('users.usernameHint')" />
      <AppInput v-model="fullName" :label="$t('users.fullName')" :error="errs.fullName" />
      <div class="grid gap-4 sm:grid-cols-2">
        <AppInput v-model="email" ltr alignStart autocomplete="off" :label="$t('users.email')" :error="errs.email" />
        <AppInput v-model="mobile" ltr alignStart autocomplete="off" :label="$t('users.mobile')" :error="errs.mobile" />
      </div>
      <PasswordField v-if="!editing" v-model="password" :label="$t('users.password')" :error="errs.password" :hint="$t('users.passwordHint')" />
      <div class="grid gap-4 sm:grid-cols-2">
        <AppInput v-model="jobTitle" :label="$t('users.jobTitle')" :error="errs.jobTitle" />
        <AppSelect v-model="roleId" :label="$t('users.role')" :options="roleOptions" :disabled="isSelf" :error="errs.roleId" :hint="isSelf ? $t('users.selfRole') : undefined" />
      </div>
      <div>
        <label class="mb-1.5 block text-sm font-medium text-slate-700" for="user-note">{{ $t('users.note') }}</label>
        <textarea id="user-note" v-model="note" rows="3" maxlength="500"
                  class="block w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/40" />
        <p v-if="errs.note" class="mt-1 text-xs text-red-600">{{ errs.note }}</p>
      </div>
    </form>

    <!-- outside the form: its own button, so Enter here resets the password and does not save the user -->
    <div v-if="canReset" class="mt-5 space-y-2 border-t border-slate-200 pt-5" @keydown.enter.prevent="doReset">
      <div>
        <h3 class="text-sm font-semibold text-slate-900">{{ $t('users.resetSection') }}</h3>
        <p class="mt-1 text-xs text-slate-500">{{ $t('users.resetIntro') }}</p>
      </div>
      <div class="flex items-start gap-2">
        <div class="min-w-0 flex-1">
          <AppInput v-model="resetPassword" v-model:reveal="resetVisible" type="password" ltr autocomplete="new-password" :label="$t('users.newPassword')" :error="resetError" />
        </div>
        <AppButton variant="secondary" type="button" class="mt-6.5 h-10.5 shrink-0" :loading="resetting" :disabled="!resetPassword" @click="doReset">{{ $t('users.resetBtn') }}</AppButton>
      </div>
      <!-- the subtitle row of the field: the rule on one side, the random password on the other (under the reset button) -->
      <div class="flex items-center justify-between gap-3 text-xs">
        <span class="text-slate-500">{{ $t('users.passwordHint') }}</span>
        <button type="button" class="shrink-0 font-medium text-indigo-700 hover:underline" @click="generateReset">{{ $t('users.generate') }}</button>
      </div>
    </div>

    <template #footer>
      <AppButton variant="secondary" @click="open = false">{{ $t('common.cancel') }}</AppButton>
      <AppButton type="submit" form="user-form" :loading="saving">{{ $t('common.save') }}</AppButton>
    </template>
  </AppModal>
</template>