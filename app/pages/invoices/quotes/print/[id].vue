<script setup lang="ts">
import type { InvoiceSettings, Quote } from '~/types/invoices'

definePageMeta({ layout: 'print' })

const { t, locale } = useI18n()
const api = useApi()
const route = useRoute()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('invoices.quotes.one')) })

const quote = ref<Quote | null>(null)
const company = ref<InvoiceSettings | null>(null)
const error = ref<string | null>(null)
const qty = (v: string | number) => formatQty(v, locale.value)

function printNow() { window.print() }

onMounted(async () => {
  try { quote.value = await api.get<Quote>(`/quotes/${route.params.id}`) } catch (e) { error.value = errorText.of(e) }
  try { company.value = await api.get<InvoiceSettings>('/invoices/settings') } catch { company.value = null }
})
</script>

<template>
  <div class="mx-auto max-w-3xl bg-white p-6 text-[#0f172a] print:max-w-none print:p-0">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
      <NuxtLink :to="`/invoices/quotes/${route.params.id}`" class="text-sm text-[#4338ca] hover:underline">{{ $t('invoices.print.back') }}</NuxtLink>
      <AppButton type="button" @click="printNow"><AppIcon name="download" />{{ $t('invoices.print.button') }}</AppButton>
    </div>

    <ErrorToast v-if="error" :message="error" />
    <div v-if="!quote && !error" role="status" class="space-y-3 print:hidden">
      <div v-for="i in 6" :key="i" class="h-8 animate-pulse rounded bg-slate-100" />
    </div>

    <article v-if="quote" class="space-y-5 rounded-lg border border-[#94a3b8] bg-white p-6 text-sm text-[#0f172a] print:rounded-none">
      <div v-if="company && (company.companyName || company.companyAddress || company.companyPhone || company.companyTaxId)" class="text-center">
        <div v-if="company.companyName" class="text-lg font-bold">{{ company.companyName }}</div>
        <div v-if="company.companyAddress" class="text-[#334155]">{{ company.companyAddress }}</div>
        <div class="text-xs text-[#475569]">
          <span v-if="company.companyPhone">{{ $t('invoices.settings.companyPhone') }}: <bdi>{{ company.companyPhone }}</bdi></span>
          <span v-if="company.companyPhone && company.companyTaxId"> · </span>
          <span v-if="company.companyTaxId">{{ $t('invoices.settings.companyTaxId') }}: <bdi>{{ company.companyTaxId }}</bdi></span>
        </div>
      </div>
      <header class="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#1e293b] pb-3">
        <div>
          <h1 class="text-xl font-bold">{{ $t('invoices.quotes.one') }}</h1>
          <p v-if="quote.status === 'cancelled'" class="mt-1 text-sm font-bold text-[#b91c1c]">{{ $t('invoices.quotes.status.cancelled') }}</p>
        </div>
        <dl class="grid grid-cols-[auto_auto] gap-x-4 gap-y-1">
          <dt class="text-[#64748b]">{{ $t('invoices.print.number') }}</dt><dd class="font-bold tabular-nums" dir="ltr">{{ fmt.money(quote.number) }}</dd>
          <dt class="text-[#64748b]">{{ $t('invoices.date') }}</dt><dd dir="ltr">{{ fmt.date(quote.date) }}</dd>
          <template v-if="quote.validUntil"><dt class="text-[#64748b]">{{ $t('invoices.quotes.validUntil') }}</dt><dd dir="ltr">{{ fmt.date(quote.validUntil) }}</dd></template>
        </dl>
      </header>

      <section class="rounded border border-[#cbd5e1] p-3">
        <div class="text-xs text-[#64748b]">{{ $t('invoices.partyLabel.sale') }}</div>
        <div class="mt-1 font-bold">{{ quote.partyName }}</div>
        <div class="text-xs text-[#64748b]" dir="ltr">{{ quote.partyCode }}</div>
      </section>

      <table class="w-full border-collapse">
        <thead>
        <tr class="bg-[#f1f5f9] text-xs print:bg-[#f1f5f9]">
          <th class="border border-[#cbd5e1] px-2 py-1.5 text-center font-medium">{{ $t('invoices.print.row') }}</th>
          <th class="border border-[#cbd5e1] px-2 py-1.5 text-start font-medium">{{ $t('inventory.product.one') }}</th>
          <th class="border border-[#cbd5e1] px-2 py-1.5 font-medium">{{ $t('inventory.stock.qty') }}</th>
          <th class="border border-[#cbd5e1] px-2 py-1.5 font-medium">{{ $t('invoices.unitPrice') }}</th>
          <th class="border border-[#cbd5e1] px-2 py-1.5 font-medium">{{ $t('invoices.discount') }}</th>
          <th class="border border-[#cbd5e1] px-2 py-1.5 font-medium">{{ $t('invoices.lineTotal') }}</th>
        </tr>
        </thead>
        <tbody>
        <tr v-for="(l, i) in quote.lines" :key="i">
          <td class="border border-[#cbd5e1] px-2 py-1.5 text-center tabular-nums">{{ fmt.money(i + 1) }}</td>
          <td class="border border-[#cbd5e1] px-2 py-1.5">{{ l.name }} <span class="text-xs text-[#64748b]" dir="ltr">{{ l.code }}</span></td>
          <td class="border border-[#cbd5e1] px-2 py-1.5 text-center tabular-nums"><span dir="ltr">{{ qty(l.qty) }}</span> {{ l.unit }}</td>
          <td class="border border-[#cbd5e1] px-2 py-1.5 text-center tabular-nums" dir="ltr">{{ fmt.money(l.unitPrice) }}</td>
          <td class="border border-[#cbd5e1] px-2 py-1.5 text-center tabular-nums" dir="ltr">{{ l.discount ? fmt.money(l.discount) : '—' }}</td>
          <td class="border border-[#cbd5e1] px-2 py-1.5 text-center tabular-nums" dir="ltr">{{ fmt.money(l.net) }}</td>
        </tr>
        </tbody>
      </table>

      <dl class="ms-auto w-full max-w-xs space-y-1">
        <div class="flex justify-between"><dt class="text-[#475569]">{{ $t('invoices.gross') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(quote.grossTotal) }}</dd></div>
        <div class="flex justify-between"><dt class="text-[#475569]">{{ $t('invoices.discountTotal') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(quote.discountTotal) }}</dd></div>
        <div class="flex justify-between"><dt class="text-[#475569]">{{ $t('invoices.net') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(quote.netTotal) }}</dd></div>
        <div class="flex justify-between"><dt class="text-[#475569]">{{ $t('invoices.vat') }} (<span dir="ltr">{{ qty(quote.vatRate) }}%</span>)</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(quote.vatAmount) }}</dd></div>
        <div class="flex justify-between border-t-2 border-[#1e293b] pt-1 text-base font-bold"><dt>{{ $t('invoices.total') }}</dt><dd class="tabular-nums" dir="ltr">{{ fmt.money(quote.total) }}</dd></div>
      </dl>

      <p v-if="quote.description" class="text-[#334155]"><span class="text-[#64748b]">{{ $t('inventory.doc.description') }}:</span> {{ quote.description }}</p>
      <p class="text-xs text-[#64748b]">{{ $t('invoices.quotes.printNote') }}</p>

      <footer class="grid grid-cols-2 gap-6 pt-6 text-center text-xs text-[#64748b]">
        <div class="flex h-36 flex-col justify-between rounded border border-[#94a3b8] p-3">
          <span>{{ $t('invoices.print.sellerSign') }}</span>
        </div>
        <div class="flex h-36 flex-col justify-between rounded border border-[#94a3b8] p-3">
          <span>{{ $t('invoices.print.buyerSign') }}</span>
        </div>
      </footer>
    </article>
  </div>
</template>