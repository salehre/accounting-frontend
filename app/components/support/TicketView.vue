<script setup lang="ts">
interface Msg { id: number; author: 'customer' | 'platform'; authorName: string; body: string; createdAt: string }
interface Ticket {
  id: number; subject: string; category: string; status: string; tenantCode: string; tenantName: string | null
  userName: string; createdAt: string; lastMessageAt: string; messages: Msg[]
}

const props = defineProps<{ ticketId: number; platform?: boolean }>()
const { t, locale } = useI18n()
const notify = useNotify()
const errorText = useErrorText()
const perr = usePlatformError()
const http = props.platform ? usePlatformApi() : useApi()
const base = props.platform ? '/platform/tickets' : '/support/tickets'
const errOf = (e: unknown) => (props.platform ? perr.of(e) : errorText.of(e))
const listLink = props.platform ? '/platform/tickets' : '/support'

const ticket = ref<Ticket | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)
const body = ref('')
const sending = ref(false)
const isClosed = computed(() => ticket.value?.status === 'closed')

const when = (iso: string) => new Date(iso).toLocaleString(locale.value, { dateStyle: 'medium', timeStyle: 'short' })

async function load() {
  loadError.value = null
  try {
    ticket.value = await http.get<Ticket>(`${base}/${props.ticketId}`)
  } catch (e) {
    loadError.value = errOf(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)

async function send() {
  const text = body.value.trim()
  if (!text || isClosed.value) return
  sending.value = true
  try {
    ticket.value = await http.post<Ticket>(`${base}/${props.ticketId}/messages`, { body: text })
    body.value = ''
    notify.success(t('support.sent'))
  } catch (e) {
    notify.error(errOf(e))
    await load() // e.g. the ticket was closed meanwhile: show its real state
  } finally {
    sending.value = false
  }
}

async function setClosed(closed: boolean) {
  try {
    ticket.value = props.platform
        ? await http.patch<Ticket>(`${base}/${props.ticketId}/status`, { status: closed ? 'closed' : 'open' })
        : await http.post<Ticket>(`${base}/${props.ticketId}/close`)
  } catch (e) {
    notify.error(errOf(e))
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-4">
    <NuxtLink :to="listLink" class="inline-flex items-center gap-1 text-sm text-indigo-700 hover:underline">
      <AppIcon name="chevron" class="ltr:rotate-180" />{{ $t(platform ? 'support.platformTitle' : 'support.title') }}
    </NuxtLink>

    <ErrorToast v-if="loadError" :message="loadError" @retry="load" />
    <div v-else-if="loading" role="status" aria-busy="true" :aria-label="$t('common.loading')" class="animate-pulse space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-surface p-5">
        <div class="min-w-0 flex-1">
          <div class="bg-slate-200 h-6 rounded my-0.5" style="width: 55%" />
          <div class="bg-slate-200 h-4 rounded mt-1.5 mb-0.5" style="width: 40%" />
        </div>
        <div class="flex items-center gap-2">
          <div class="bg-slate-200 h-5 rounded-full" style="width: 4rem" />
          <div class="bg-slate-200 h-10 rounded-lg" style="width: 5.5rem" />
        </div>
      </div>

      <div class="space-y-3">
        <div v-for="(b, i) in [ { end: false, w: '70%', lines: 2 }, { end: true, w: '60%', lines: 3 }, { end: false, w: '50%', lines: 1 }, ]" :key="i" class="flex" :class="b.end ? 'justify-end' : 'justify-start'">
          <div class="w-[85%] rounded-2xl px-4 py-3" :class="b.end ? 'bg-indigo-100' : 'bg-surface'">
            <div class="bg-slate-200 h-3 rounded mt-0.5 mb-1.5" style="width: 45%" />
            <div class="space-y-1"><div v-for="n in b.lines" :key="n" class="bg-slate-200 h-4 rounded my-0.5" :style="{ width: n === b.lines ? b.w : '100%' }" /></div>
          </div>
        </div>
      </div>

      <div class="space-y-3 rounded-xl bg-surface p-5">
        <div class="bg-slate-200 h-24.5 rounded-lg" style="width: 100%" />
        <div class="flex justify-end"><div class="bg-slate-200 h-10 rounded-lg" style="width: 6rem" /></div>
      </div>
    </div>

    <template v-else-if="ticket">
      <div class="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-surface p-5">
        <div class="min-w-0">
          <h1 class="text-xl font-bold text-slate-900">{{ ticket.subject }}</h1>
          <p class="mt-1 text-sm text-slate-500">
            {{ $t(`support.category.${ticket.category}`) }} · {{ when(ticket.createdAt) }}
            <template v-if="platform"> · {{ ticket.tenantName || ticket.tenantCode }} ({{ ticket.tenantCode }}) · {{ ticket.userName }}</template>
          </p>
        </div>
        <div class="flex items-center gap-2">
          <TicketStatus :status="ticket.status" />
          <AppButton v-if="!isClosed" variant="secondary" @click="setClosed(true)">{{ $t('support.close') }}</AppButton>
          <AppButton v-else-if="platform" variant="secondary" @click="setClosed(false)">{{ $t('support.reopen') }}</AppButton>
        </div>
      </div>

      <div class="space-y-3">
        <div v-for="m in ticket.messages" :key="m.id" class="flex" :class="(m.author === 'platform') === !!platform ? 'justify-end' : 'justify-start'">
          <div class="max-w-[85%] rounded-2xl px-4 py-3 text-sm"
               :class="(m.author === 'platform') === !!platform ? 'bg-indigo-600 text-white' : 'bg-surface text-slate-800'">
            <div class="mb-1 text-xs opacity-70">{{ m.author === 'platform' && !platform ? $t('support.team') : m.authorName }} · {{ when(m.createdAt) }}</div>
            <p class="whitespace-pre-wrap wrap-break-word">{{ m.body }}</p>
          </div>
        </div>
      </div>

      <p v-if="isClosed" class="rounded-xl bg-surface px-5 py-4 text-center text-sm text-slate-600">
        {{ $t(platform ? 'support.closedNotePlatform' : 'support.closedNote') }}
      </p>

      <form v-else class="space-y-3 rounded-xl bg-surface p-5" @submit.prevent="send">
        <textarea v-model="body" rows="4" maxlength="5000" :placeholder="$t('support.replyPlaceholder')" :aria-label="$t('support.replyPlaceholder')"
                  class="block w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/40" />
        <div class="flex justify-end">
          <AppButton type="submit" :loading="sending" :disabled="!body.trim()"><AppIcon name="send" />{{ $t('support.send') }}</AppButton>
        </div>
      </form>
    </template>
  </div>
</template>