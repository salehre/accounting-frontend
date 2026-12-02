<script lang="ts">
let pickerFixes = false
function installPickerFixes() {
  if (pickerFixes || typeof document === 'undefined') return
  pickerFixes = true
  const SEL = '.vpd-wrapper .vpd-column-content'
  const columns = (w: Element) => Array.from(w.querySelectorAll<HTMLElement>('.vpd-column-content'))
  const items = (c: Element) => Array.from(c.querySelectorAll<HTMLElement>('.vpd-addon-list-item'))
  const usable = (e: HTMLElement) => e.getAttribute('disabled') !== 'true'

  function rememberDay(w: HTMLElement) {
    const day = columns(w)[2]?.querySelector('.vpd-selected')?.textContent?.trim()
    if (day) w.dataset.day = day
  }
  function restoreDay(w: HTMLElement) {
    setTimeout(() => {
      const day = columns(w)[2]
      if (!day || day.querySelector('.vpd-selected')) return
      const list = items(day).filter(usable)
      ;(list.find((e) => e.textContent?.trim() === w.dataset.day) ?? list[list.length - 1])?.click()
    }, 60)
  }

  // a click on a year or month item
  document.addEventListener('click', (ev) => {
    const el = ev.target instanceof Element ? ev.target.closest<HTMLElement>('.vpd-wrapper .vpd-addon-list-item') : null
    const w = el?.closest<HTMLElement>('.vpd-wrapper')
    const col = el?.closest('.vpd-column-content')
    if (!el || !w || !col) return
    if (columns(w).indexOf(col as HTMLElement) < 2) { rememberDay(w); restoreDay(w) }
  }, true)

  // scrolling a column selects the item that rests in its middle
  const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>()
  document.addEventListener('scroll', (ev) => {
    const col = ev.target instanceof Element ? ev.target.closest(SEL) : null
    if (!col) return
    clearTimeout(timers.get(col))
    timers.set(col, setTimeout(() => {
      const box = col.getBoundingClientRect()
      const mid = box.top + box.height / 2
      let best: HTMLElement | null = null
      let bestDist = Infinity
      for (const el of items(col)) {
        const r = el.getBoundingClientRect()
        const d = Math.abs(r.top + r.height / 2 - mid)
        if (d < bestDist) { bestDist = d; best = el }
      }
      const el = best as HTMLElement | null
      if (el && !el.classList.contains('vpd-selected') && usable(el)) el.click() // the click handler above restores the day
    }, 160))
  }, true)
}
</script>

<script setup lang="ts">
/**
 * A date field. Clicking it opens the "wheel" picker of vue3-persian-datetime-picker (day, month, year
 * with a confirm and a cancel button), in a dark theme that matches the app.
 * v-model is always an ISO (Gregorian) date "YYYY-MM-DD", or "" when empty: that is what the backend stores.
 * In Persian the wheels are the Jalali calendar and the field shows the Jalali date; in English and Arabic it is Gregorian.
 *   <DateInput v-model="date" :label="..." :error="..." :hint="..." />
 * min / max (ISO) are optional.
 */
import { defineAsyncComponent } from 'vue'

const model = defineModel<string>({ default: '' })
const props = defineProps<{ label: string; error?: string | null; disabled?: boolean; hint?: string; min?: string; max?: string; placeholder?: string }>()

const { locale, t } = useI18n()
const jalali = computed(() => locale.value === 'fa')
onMounted(installPickerFixes)

// the picker package needs `window`, so it is loaded on the client only (this app is a pure SPA anyway)
const PersianDatePicker = defineAsyncComponent(async () => {
  const mod: any = await import('vue3-persian-datetime-picker')
  return mod.default?.default ?? mod.default ?? mod
})

// a unique, selector-safe id: the picker attaches itself to the input with it
const rawId = useId()
const id = `date-${String(rawId).replace(/[^a-zA-Z0-9_-]/g, '')}`

const pad = (n: number) => String(n).padStart(2, '0')
const toIsoStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// the same range the old picker had: Jalali 1300 (or 1900) up to ten years ahead
const minDate = computed(() => props.min || (jalali.value ? '1921-03-21' : '1900-01-01'))
const maxDate = computed(() => {
  if (props.max) return props.max
  const d = new Date()
  d.setFullYear(d.getFullYear() + 10)
  return toIsoStr(d)
})

const shown = computed(() => {
  if (!model.value) return ''
  if (!jalali.value) return model.value.slice(0, 10)
  const j = isoToJalali(model.value)
  return j ? `${j.jy}/${pad(j.jm)}/${pad(j.jd)}` : model.value
})

function onPick(v: string | null | undefined) {
  model.value = v ? String(v).slice(0, 10) : ''
}

const box = 'block h-10.5 w-full cursor-pointer rounded-lg border bg-surface ps-10 pe-9 text-sm shadow-sm outline-none transition focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500'
</script>

<template>
  <div>
    <label :for="id" class="mb-1.5 block text-sm font-medium text-slate-700">{{ label }}</label>

    <div class="relative" :class="disabled ? 'pointer-events-none opacity-60' : ''">
      <span class="pointer-events-none absolute inset-y-0 inset-s-3 z-1 flex items-center text-slate-400"><AppIcon name="calendar" /></span>
      <input :id="id" type="text" readonly autocomplete="off" :disabled="disabled" :value="shown"
             :placeholder="placeholder ?? t('date.pick')" :aria-describedby="`${id}-msg`" :aria-invalid="error ? 'true' : undefined" aria-haspopup="dialog"
             :class="[box, 'text-start', error ? 'border-red-400 focus:border-red-500' : 'border-slate-300 focus:border-indigo-500']">
      <button v-if="model && !disabled" type="button" class="absolute inset-y-0 inset-e-1.5 z-1 my-auto flex size-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              :aria-label="t('date.clear')" :title="t('date.clear')" @click.stop="model = ''">
        <AppIcon name="x" />
      </button>

      <PersianDatePicker
          v-if="!disabled"
          :model-value="model"
          type="date"
          :locale="jalali ? 'fa' : 'en'"
          simple
          :show-now-btn="true"
          color="#8fd0ee"
          format="YYYY-MM-DD"
          :display-format="jalali ? 'jYYYY/jMM/jDD' : 'YYYY-MM-DD'"
          :min="minDate"
          :max="maxDate"
          :custom-input="`#${id}`"
          append-to="body"
          @update:model-value="onPick"
      />
    </div>

    <p :id="`${id}-msg`" class="mt-1 text-xs" :class="error ? 'text-red-600' : 'text-slate-500'">
      <template v-if="error">{{ error }}</template>
      <template v-else-if="hint && !model">{{ hint }}</template>
    </p>
  </div>
</template>

<style>
/* The picker (vue3-persian-datetime-picker) in the look of the app: dark surface (#001220), the blue
   scale of main.css, brand blue (#105e83) for the selection. The popup is rendered in <body>
   (append-to="body"), so these styles are global. */
.vpd-wrapper {
  z-index: 9999 !important; /* above the dialogs (z-50) */
}

.vpd-wrapper .vpd-content {
  background-color: var(--color-surface) !important;
  color: var(--color-slate-800);
  border: 1px solid var(--color-slate-200);
  border-radius: 0.75rem;
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6) !important;
  font-family: var(--font-sans),sans-serif;
}

.vpd-wrapper .vpd-header {
  background: var(--color-brand) !important;
  color: #fff;
}

.vpd-wrapper .vpd-simple-content .vpd-column .vpd-column-header,
.vpd-wrapper .vpd-month-label,
.vpd-wrapper .vpd-year-label {
  color: var(--color-slate-900);
  font-weight: 700;
}

.vpd-wrapper .vpd-addon-list {
  background-color: var(--color-surface) !important;
  border-bottom-color: var(--color-slate-200);
}

.vpd-wrapper .vpd-addon-list-item {
  color: var(--color-slate-500);
  border-color: transparent !important;
  border-radius: 0.5rem;
}

.vpd-wrapper .vpd-addon-list-item:hover {
  background-color: var(--color-slate-100) !important;
  color: var(--color-slate-900);
}

/* the selected item: the same band the app's dropdowns use; its text colour comes from the `color` prop */
.vpd-wrapper .vpd-addon-list-item.vpd-selected {
  background-color: var(--color-indigo-100) !important;
  color: var(--color-indigo-700) !important;
  font-weight: 700;
}

.vpd-wrapper .vpd-addon-list-item[disabled='true'] {
  color: var(--color-slate-300) !important;
  opacity: 0.6;
}

.vpd-wrapper .vpd-up-arrow-btn,
.vpd-wrapper .vpd-down-arrow-btn {
  background-color: var(--color-slate-100);
  color: var(--color-slate-500);
}

.vpd-wrapper .vpd-actions button {
  color: var(--color-slate-700) !important;
  border-radius: 0.5rem;
  font-weight: 500;
}

.vpd-wrapper .vpd-actions button:hover {
  background-color: var(--color-slate-100) !important;
  color: var(--color-slate-900) !important;
}

/* the confirm button is the primary action */
.vpd-wrapper .vpd-actions button.vpd-ok-btn,
.vpd-wrapper .vpd-actions button:first-child {
  color: var(--color-indigo-700) !important;
}

.vpd-wrapper .vpd-simple-content .vpd-column .vpd-column-content {
  scrollbar-width: thin;
  scrollbar-color: var(--color-slate-300) transparent;
}

.vpd-wrapper .vpd-simple-content .vpd-column .vpd-column-content::-webkit-scrollbar-thumb {
  background: var(--color-slate-300);
}

.vpd-wrapper .vpd-simple-content .vpd-column .vpd-column-content::-webkit-scrollbar-track {
  background: var(--color-slate-100);
}
</style>