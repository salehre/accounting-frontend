<script setup lang="ts">
const session = useSessionStore()
const route = useRoute()
const open = ref(false)
const logoutOpen = ref(false)

watch(() => route.path, () => { open.value = false })

const sub = computed(() => session.features?.subscription ?? null)

// On a small screen the menu is a drawer: while it is closed it must not be reachable with the Tab key
const wide = ref(true)
const menuButton = ref<HTMLButtonElement | null>(null)
const drawer = ref<HTMLElement | null>(null)
// no slide animation during the first moments: the page direction (rtl/ltr) is put on <html> just after the
// first paint, and without this the closed drawer would slide out once on every reload
const animate = ref(false)
onMounted(() => { setTimeout(() => { animate.value = true }, 300) })

onMounted(() => {
  const mq = window.matchMedia('(min-width: 1024px)')
  const sync = () => { wide.value = mq.matches }
  sync()
  mq.addEventListener('change', sync)
  onBeforeUnmount(() => mq.removeEventListener('change', sync))
})
const drawerHidden = computed(() => !wide.value && !open.value)

async function openMenu() {
  open.value = true
  await nextTick()
  drawer.value?.querySelector<HTMLElement>('a[href],button')?.focus()
}
function closeMenu() {
  if (!open.value) return
  open.value = false
  menuButton.value?.focus()
}

const main = ref<HTMLElement | null>(null)
const skipToContent = () => main.value?.focus()
</script>

<template>
  <div class="min-h-dvh lg:flex lg:gap-3 lg:p-3" @keydown.esc="closeMenu">
    <a href="#main" class="sr-only rounded-lg bg-surface px-4 py-2 text-sm font-medium text-indigo-700 shadow focus:not-sr-only focus:fixed focus:inset-s-4 focus:top-4 focus:z-50" @click.prevent="skipToContent">{{ $t('common.skipToContent') }}</a>
    <!-- dark overlay on small screens -->
    <div v-if="open" class="fixed inset-0 z-30 bg-black/60 lg:hidden" aria-hidden="true" @click="closeMenu" />

    <aside
        id="app-menu"
        ref="drawer"
        :inert="drawerHidden"
        class="fixed inset-y-0 inset-s-0 z-40 flex w-72 shrink-0 flex-col overflow-hidden border-e border-slate-200 bg-surface lg:sticky lg:top-3 lg:h-[calc(100dvh-1.5rem)] lg:translate-x-0 lg:self-start lg:rounded-2xl lg:border-0 lg:shadow-sm rtl:lg:translate-x-0"
        :class="[animate ? 'transition-transform' : '', open ? 'translate-x-0' : 'max-lg:-translate-x-full max-lg:rtl:translate-x-full']"
    >
      <div class="flex h-20 items-center gap-3 border-b border-slate-200 px-5">
        <div class="flex size-9 items-center justify-center rounded-lg bg-indigo-600 text-white"><AppIcon name="book" /></div>
        <span class="font-bold text-slate-900">{{ $t('app.name') }}</span>
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto scrollbar-gutter-stable"><SidebarMenu /></div>
      <div class="border-t border-slate-200 p-3">
        <button type="button" class="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-surface px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50" @click="logoutOpen = true">
          <AppIcon name="logout" />{{ $t('auth.logout') }}
        </button>
      </div>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col lg:gap-3">
      <header class="sticky top-0 z-20 flex h-20 shrink-0 items-center justify-between border-b border-slate-200 bg-surface/90 px-4 backdrop-blur sm:px-6 lg:top-3 lg:rounded-2xl lg:border-0 lg:shadow-sm">
        <button ref="menuButton" type="button" class="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" :aria-label="$t('common.menu')" aria-controls="app-menu" :aria-expanded="open" @click="openMenu">
          <AppIcon name="menu" />
        </button>
        <div class="hidden lg:block" />
        <div class="flex items-center gap-4">
          <NuxtLink to="/support" class="rounded-lg p-2 text-slate-600 hover:bg-slate-100" :title="$t('support.title')" :aria-label="$t('support.title')">
            <AppIcon name="support" />
          </NuxtLink>
          <SoundToggle />
          <LanguageSwitcher />
          <NuxtLink to="/profile" class="hidden rounded-lg px-2 py-1 text-end leading-tight hover:bg-slate-100 sm:block" :title="$t('profile.title')">
            <div class="text-sm font-medium text-slate-900">{{ session.user?.fullName }}</div>
            <div class="text-xs text-slate-500">{{ session.user?.role }}</div>
          </NuxtLink>
        </div>
      </header>

      <div v-if="sub && sub.state !== 'active'" class="px-4 pt-4 sm:px-6 lg:px-2 lg:pt-0">
        <AppAlert :kind="sub.state === 'grace' ? 'warning' : 'error'">
          <template v-if="sub.state === 'grace'">{{ $t('subscription.grace', { date: sub.graceEndsAt }) }}</template>
          <template v-else-if="sub.state === 'expired'">{{ $t('subscription.expired') }}</template>
          <template v-else>{{ $t('subscription.suspended') }}</template>
        </AppAlert>
      </div>

      <main id="main" ref="main" tabindex="-1" class="flex-1 p-4 outline-none sm:p-6 lg:px-2 lg:py-1"><slot /></main>
    </div>
    <LogoutConfirm v-model:open="logoutOpen" />
  </div>
</template>