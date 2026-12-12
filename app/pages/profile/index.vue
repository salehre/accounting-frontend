<script setup lang="ts">
import { permKey } from '~/composables/useRoleLabel'
import type { SessionUser } from '~/types/api'

const { t } = useI18n()
const api = useApi()
const notify = useNotify()
const session = useSessionStore()
const errorText = useErrorText()
const logoutOpen = ref(false)
const passwordOpen = ref(false)
const roleLabel = useRoleLabel()
useHead({ title: computed(() => t('profile.title')) })

// ---- my details (the job title is shown but only an administrator can change it)
interface Details { username: string; fullName: string; email: string | null; mobile: string | null; jobTitle: string | null; note: string | null }
const detailsLoading = ref(true)
const detailsError = ref<string | null>(null)
const saving = ref(false)
const form = reactive({ username: '', fullName: '', email: '', mobile: '', jobTitle: '', note: '' })
const original = ref<Details | null>(null)
const derrs = ref<Record<string, string | null>>({})

function fill(d: Details) {
  original.value = d
  form.username = d.username
  form.fullName = d.fullName
  form.email = d.email ?? ''
  form.mobile = d.mobile ?? ''
  form.jobTitle = d.jobTitle ?? ''
  form.note = d.note ?? ''
}

onMounted(async () => {
  try { fill(await api.get<Details>('/auth/profile')) } catch (e) { detailsError.value = errorText.of(e) } finally { detailsLoading.value = false }
})

// the e-mail and the mobile number are checked while typing too (half a second after the last key)
function checkEmail() {
  derrs.value.email = form.email.trim() && !cleanEmail(form.email) ? t('users.errors.email') : null
}
function checkMobile() {
  derrs.value.mobile = form.mobile.trim() && !cleanMobile(form.mobile) ? t('users.errors.mobile') : null
}
const later = (fn: () => void) => { let id: ReturnType<typeof setTimeout>; return () => { clearTimeout(id); id = setTimeout(fn, 500) } }
watch(() => form.email, later(checkEmail))
watch(() => form.mobile, later(checkMobile))

function validateDetails(): boolean {
  derrs.value = {}
  const u = form.username.trim().toLowerCase()
  form.username = u
  if (!/^[a-z0-9][a-z0-9._-]{2,49}$/.test(u)) derrs.value.username = t('users.errors.username')
  if (!form.fullName.trim()) derrs.value.fullName = t('users.errors.nameRequired')
  else if (form.fullName.length > 150) derrs.value.fullName = t('users.errors.nameLong')
  checkEmail()
  checkMobile()
  if (form.note.length > 500) derrs.value.note = t('users.errors.noteLong')
  return !Object.values(derrs.value).some(Boolean)
}

async function saveDetails() {
  detailsError.value = null
  if (!original.value || !validateDetails()) return
  const next = {
    username: form.username, fullName: form.fullName.trim(),
    email: cleanEmail(form.email), mobile: cleanMobile(form.mobile), note: form.note.trim() || null,
  }
  const body: Record<string, unknown> = {}
  for (const k of Object.keys(next) as Array<keyof typeof next>) if (next[k] !== original.value[k]) body[k] = next[k]
  if (Object.keys(body).length === 0) return

  saving.value = true
  try {
    fill(await api.patch<Details>('/auth/profile', body))
    session.user = await api.get<SessionUser>('/auth/me') // the name in the header and above follows
    notify.success(t('toast.profileSaved'))
  } catch (e) {
    const err = toApiError(e)
    if (err.status === 422 && Object.keys(err.errors).length > 0) {
      for (const [field, msgs] of Object.entries(err.errors)) derrs.value[field] = errorText.text(msgs[0] ?? '')
    } else detailsError.value = errorText.of(e)
  } finally {
    saving.value = false
  }
}

const all = computed(() => session.user?.permissions.includes('*') ?? false)
const perms = computed(() => (session.user?.permissions ?? []).filter((p) => p !== '*'))
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-6">
    <h1 class="text-2xl font-bold text-slate-900">{{ $t('profile.title') }}</h1>

    <section class="rounded-xl bg-surface p-5">
      <dl class="grid gap-4 text-sm sm:grid-cols-3">
        <div><dt class="text-xs text-slate-500">{{ $t('profile.fullName') }}</dt><dd class="mt-1 font-medium">{{ session.user?.fullName }}</dd></div>
        <div><dt class="text-xs text-slate-500">{{ $t('profile.username') }}</dt><dd class="rtl:text-right mt-1 font-medium" dir="ltr">{{ session.user?.username }}</dd></div>
        <div><dt class="text-xs text-slate-500">{{ $t('profile.role') }}</dt><dd class="mt-1 font-medium">{{ roleLabel(session.user?.role ?? '') }}</dd></div>
      </dl>
      <div class="mt-4 border-t border-slate-100 pt-4">
        <div class="text-xs text-slate-500">{{ $t('profile.permissions') }}</div>
        <p v-if="all" class="mt-1 text-sm text-slate-700">{{ $t('profile.allPermissions') }}</p>
        <div v-else class="mt-2 flex flex-wrap gap-1.5">
          <span v-for="p in perms" :key="p" class="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700">{{ $t(`perm.${permKey(p)}.name`) }}</span>
        </div>
      </div>
    </section>

    <section class="rounded-xl bg-surface p-5">
      <h2 class="text-base font-semibold text-slate-900">{{ $t('profile.details') }}</h2>
      <p class="mt-1 text-sm text-slate-600">{{ $t('profile.detailsHint') }}</p>
      <ErrorToast v-if="detailsError" :message="detailsError" class="mt-3" />
      <div v-if="detailsLoading" role="status" aria-busy="true" :aria-label="$t('common.loading')" class="mt-4 animate-pulse space-y-4">
        <div class="grid gap-4 sm:grid-cols-2">
          <div><div class="mb-2 h-4 rounded bg-slate-200" style="width: 30%" /><div class="h-10.5 rounded-lg bg-slate-200" /></div>
          <div><div class="mb-2 h-4 rounded bg-slate-200" style="width: 30%" /><div class="h-10.5 rounded-lg bg-slate-200" /></div>
          <div><div class="mb-2 h-4 rounded bg-slate-200" style="width: 30%" /><div class="h-10.5 rounded-lg bg-slate-200" /></div>
          <div><div class="mb-2 h-4 rounded bg-slate-200" style="width: 30%" /><div class="h-10.5 rounded-lg bg-slate-200" /></div>
        </div>
        <div><div class="mb-2 h-4 rounded bg-slate-200" style="width: 30%" /><div class="h-10.5 rounded-lg bg-slate-200" /></div>
        <div><div class="mb-2 h-4 rounded bg-slate-200" style="width: 20%" /><div class="h-20 rounded-lg bg-slate-200" /></div>
        <div class="flex justify-end gap-2"><div class="h-10 rounded-lg bg-slate-200" style="width: 9rem" /><div class="h-10 rounded-lg bg-slate-200" style="width: 5rem" /></div>
      </div>
      <form v-else-if="original" class="mt-4 space-y-4" novalidate @submit.prevent="saveDetails">
        <div class="grid gap-4 sm:grid-cols-2">
          <AppInput v-model="form.fullName" :label="$t('users.fullName')" :error="derrs.fullName" />
          <AppInput v-model="form.username" ltr autocomplete="off" :label="$t('users.username')" :error="derrs.username" :hint="$t('profile.usernameChange')" />
          <AppInput v-model="form.email" ltr alignStart autocomplete="email" :label="$t('users.email')" :error="derrs.email" />
          <AppInput v-model="form.mobile" ltr alignStart autocomplete="tel" :label="$t('users.mobile')" :error="derrs.mobile" />
        </div>
        <AppInput v-model="form.jobTitle" disabled :label="$t('users.jobTitle')" :hint="$t('profile.jobTitleLocked')" />
        <div>
          <label class="mb-1.5 block text-sm font-medium text-slate-700" for="profile-note">{{ $t('users.note') }}</label>
          <textarea id="profile-note" v-model="form.note" rows="3" maxlength="500"
                    class="block w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/40" />
          <p v-if="derrs.note" class="mt-1 text-xs text-red-600">{{ derrs.note }}</p>
        </div>
        <div class="flex flex-wrap justify-end gap-2">
          <AppButton variant="secondary" type="button" @click="passwordOpen = true"><AppIcon name="lock" />{{ $t('profile.changePassword') }}</AppButton>
          <AppButton type="submit" :loading="saving">{{ $t('common.save') }}</AppButton>
        </div>
      </form>
    </section>

    <div class="flex justify-end"><AppButton variant="secondary" @click="logoutOpen = true"><AppIcon name="logout" />{{ $t('auth.logout') }}</AppButton></div>
    <LogoutConfirm v-model:open="logoutOpen" />
    <ChangePasswordDialog v-model:open="passwordOpen" />
  </div>
</template>