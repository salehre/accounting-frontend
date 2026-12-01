// Replaces the "loading..." texts of the pages with grey skeletons.
// Run it once from the frontend folder:   node apply-skeletons.mjs
// It only changes lines it recognises, never twice, and prints what it did. Add --dry to only look.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const DRY = process.argv.includes('--dry')
const ROOT = 'app'

// what each page looks like while it loads (default: a few lines)
const TYPE = {
  'pages/users/index.vue': 'table', 'pages/roles/index.vue': 'cards', 'pages/locks/index.vue': 'form',
  'pages/bank/index.vue': 'table', 'pages/bank/[id].vue': 'detail',
  'pages/entries/[id].vue': 'detail', 'pages/entries/new.vue': 'form',
  'pages/settings/accounting.vue': 'form', 'pages/fiscal-years/[id]/year-end.vue': 'detail',
  'pages/reports/trial-balance.vue': 'form',
  'pages/treasury/index.vue': 'table', 'pages/treasury/[id].vue': 'detail', 'pages/treasury/settings.vue': 'form',
  'pages/treasury/vouchers/index.vue': 'table', 'pages/treasury/vouchers/[id].vue': 'detail', 'pages/treasury/vouchers/accounts.vue': 'form',
  'pages/treasury/petty/index.vue': 'cards', 'pages/treasury/petty/[id].vue': 'detail',
  'pages/treasury/books/index.vue': 'cards', 'pages/treasury/books/[id].vue': 'detail',
  'pages/platform/index.vue': 'table', 'pages/platform/plans.vue': 'cards', 'pages/platform/audit.vue': 'table',
  'pages/platform/companies/[code].vue': 'detail', 'pages/platform/tickets/index.vue': 'table',
  'pages/activity/index.vue': 'table', 'pages/support/index.vue': 'table', 'components/support/TicketView.vue': 'detail',
  'components/fiscal/CloseYearModal.vue': 'lines',
}

const LOADING = String.raw`\{\{ \$t\('common\.loading'\) \}\}`
// 1) a loading ROW inside a table body
const ROW = new RegExp(String.raw`<tr (v-if|v-else-if)="([^"]+)"><td colspan="(\d+)"[^>]*>${LOADING}</td></tr>`, 'g')
// 2) a loading PARAGRAPH (the condition is kept as it is)
const PARA = new RegExp(String.raw`<p (v-if|v-else-if)="([^"]+)"([^>]*)>${LOADING}</p>`, 'g')
const files = []
;(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (p.endsWith('.vue')) files.push(p)
  }
})(ROOT)

let changed = 0
for (const file of files) {
  const rel = relative(ROOT, file).split(sep).join('/')
  if (rel === 'components/ui/ComboBox.vue' || rel.startsWith('components/ui/')) continue
  const src = readFileSync(file, 'utf8')
  if (!src.includes("$t('common.loading')")) continue
  const type = TYPE[rel] ?? 'lines'
  let rows = 0
  let paras = 0
  let out = src.replace(ROW, (_m, dir, cond, cols) => { rows++; return `<SkeletonRows ${dir}="${cond}" :cols="${cols}" />` })
  // a paragraph with a top margin (mt-3, mt-4) sits inside a card: a few lines are enough there
  out = out.replace(PARA, (_m, dir, cond, attrs) => { paras++; return `<AppSkeleton ${dir}="${cond}" type="${/\bmt-\d/.test(attrs) ? 'lines' : type}" />` })
  if (out === src) { console.log('NOT RECOGNISED  ', rel, ' (look at its loading text by hand)'); continue }
  const left = out.includes("$t('common.loading')") ? '  (another loading text is left: check it)' : ''
  console.log(DRY ? 'would change   ' : 'changed        ', rel, `→ ${[rows && `${rows} table row skeleton`, paras && `${paras} ${type}/lines skeleton`].filter(Boolean).join(', ')}${left}`)
  if (!DRY) writeFileSync(file, out)
  changed++
}
console.log(`\n${changed} file(s) ${DRY ? 'would be ' : ''}changed.`)
