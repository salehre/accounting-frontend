<script setup lang="ts">
import type { StockDocument } from '~/types/inventory'
import {formatQty} from "~/utils/qty.ts";

const { t, locale } = useI18n()
const api = useApi()
const route = useRoute()
const errorText = useErrorText()
const fmt = useFormat()
useHead({ title: computed(() => t('inventory.doc.detailTitle')) })

const doc = ref<StockDocument | null>(null)
const error = ref<string | null>(null)
const qty = (v: string | number) => formatQty(v, locale.value)

onMounted(async () => {
  try { doc.value = await api.get<StockDocument>(`/inventory/documents/${route.params.id}`) } catch (e) { error.value = errorText.of(e) }
})
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-4">
    <div>
      <NuxtLink to="/inventory/documents" class="text-sm text-indigo-700 hover:underline">{{ $t('inventory.doc.back') }}</NuxtLink>
      <h1 class="mt-1 text-2xl font-bold text-slate-900">
        <template v-if="doc">{{ $t(`inventory.doc.kind.${doc.kind}`) }} — {{ $t('inventory.doc.number', { n: fmt.money(doc.number) }) }}</template>
        <template v-else>{{ $t('inventory.doc.detailTitle') }}</template>
      </h1>
    </div>

    <ErrorToast v-if="error" :message="error" />
    <div v-if="!doc && !error" role="status" class="space-y-2 rounded-xl bg-surface p-5">
      <div v-for="i in 4" :key="i" class="h-8 animate-pulse rounded bg-slate-100" />
    </div>

    <template v-if="doc">
      <div class="grid gap-3 rounded-xl bg-surface p-4 text-sm sm:grid-cols-4">
        <div><div class="text-xs text-slate-500">{{ $t('inventory.doc.date') }}</div><b dir="ltr">{{ fmt.date(doc.date) }}</b></div>
        <div>
          <div class="text-xs text-slate-500">{{ doc.kind === 'transfer' ? $t('inventory.doc.fromWarehouse') : $t('inventory.warehouse.one') }}</div>
          <b>{{ doc.warehouseName }}</b>
        </div>
        <div v-if="doc.toWarehouseName"><div class="text-xs text-slate-500">{{ $t('inventory.doc.toWarehouse') }}</div><b>{{ doc.toWarehouseName }}</b></div>
        <div v-if="doc.kind !== 'transfer'"><div class="text-xs text-slate-500">{{ $t('inventory.stock.value') }}</div><b dir="ltr">{{ fmt.money(doc.totalValue) }}</b></div>
        <div v-if="doc.entryId">
          <div class="text-xs text-slate-500">{{ $t('inventory.doc.entry') }}</div>
          <NuxtLink :to="`/entries/${doc.entryId}`" class="text-indigo-700 hover:underline">{{ $t('inventory.doc.entryNo', { n: fmt.money(doc.entryNumber) }) }}</NuxtLink>
        </div>
        <div v-if="doc.description" class="sm:col-span-4"><div class="text-xs text-slate-500">{{ $t('inventory.doc.description') }}</div>{{ doc.description }}</div>
      </div>

      <div class="overflow-x-auto rounded-xl bg-surface">
        <table class="w-full min-w-125 text-sm">
          <thead class="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th class="px-4 py-3 text-start font-medium">{{ $t('inventory.product.one') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.qty') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.unitCost') }}</th>
            <th class="px-4 py-3 font-medium">{{ $t('inventory.stock.value') }}</th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="(l, i) in doc.lines" :key="i" class="border-t border-slate-100">
            <td class="px-4 py-2.5">{{ l.name }} <span class="text-slate-400" dir="ltr">{{ l.code }}</span></td>
            <td class="px-4 py-2.5 tabular-nums"><span dir="ltr">{{ qty(l.qty) }}</span> <span class="text-xs text-slate-500">{{ l.unit }}</span></td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ l.unitCost ? fmt.money(l.unitCost) : '—' }}</td>
            <td class="px-4 py-2.5 tabular-nums" dir="ltr">{{ fmt.money(l.value) }}</td>
          </tr>
          </tbody>
        </table>
      </div>
      <p class="text-xs text-slate-500">{{ $t('inventory.doc.noEditNote') }}</p>
    </template>
  </div>
</template>