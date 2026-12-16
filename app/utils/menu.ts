export interface MenuChild {
  label: string        // full translation key, e.g. reports.trialBalance.name
  to: string
  icon: string         // key of an icon in AppIcon.vue, shown before the label
  permission?: string
  feature?: string
}

export interface MenuItem {
  key: string          // translation key: menu.<key>
  to: string           // for a group: the address prefix of its pages (used to open it when one of them is shown)
  icon: string         // key of an icon in app/components/ui/AppIcon.vue
  permission?: string
  feature?: string
  ready: boolean       // false = the screen is not built yet (shown dimmed)
  children?: MenuChild[] // a group: it opens in the sidebar and shows these pages
}

/**
 * The whole menu in one place. An item is shown when the USER has the permission
 * and the COMPANY plan has the feature, the same two checks the backend makes.
 * A group is shown when at least one of its pages is allowed (so the treasury group can hold only the parts the plan has).
 */
export const MENU: MenuItem[] = [
  { key: 'dashboard', to: '/', icon: 'home', ready: true },
  { key: 'quick', to: '/quick', icon: 'bolt', permission: 'entries.read', feature: 'quick-entry', ready: true },
  {
    key: 'inventory', to: '/inventory', icon: 'stack', permission: 'inventory.read', feature: 'inventory', ready: true,
    children: [
      { label: 'inventory.stock.title', to: '/inventory', icon: 'columns' },
      { label: 'inventory.product.title', to: '/inventory/products', icon: 'list' },
      { label: 'inventory.warehouse.title', to: '/inventory/warehouses', icon: 'home' },
      { label: 'inventory.doc.title', to: '/inventory/documents', icon: 'receipt' },
      { label: 'inventory.card.title', to: '/inventory/card', icon: 'book' },
      { label: 'inventory.overview.title', to: '/inventory/overview', icon: 'trending' },
      { label: 'inventory.settings.title', to: '/inventory/settings', icon: 'sliders', permission: 'inventory.manage' },
    ],
  },
  {
    key: 'invoices', to: '/invoices', icon: 'receipt', permission: 'invoices.read', feature: 'invoices', ready: true,
    children: [
      { label: 'invoices.title', to: '/invoices', icon: 'list' },
      { label: 'invoices.quotes.title', to: '/invoices/quotes', icon: 'receipt' },
      { label: 'invoices.returns.title', to: '/invoices/returns', icon: 'history' },
      { label: 'invoices.profitReport.title', to: '/invoices/profit', icon: 'trending' },
      { label: 'invoices.vatReport.title', to: '/invoices/vat', icon: 'chart' },
      { label: 'invoices.settings.title', to: '/invoices/settings', icon: 'sliders', permission: 'invoices.manage' },
    ],
  },
  {
    key: 'installments', to: '/installments', icon: 'coins', permission: 'installments.read', feature: 'installments', ready: true,
    children: [
      { label: 'installments.title', to: '/installments', icon: 'list' },
      { label: 'installments.settings.title', to: '/installments/settings', icon: 'sliders', permission: 'installments.manage' },
    ],
  },
  { key: 'accounts', to: '/accounts', icon: 'tree', permission: 'accounts.read', ready: true },
  { key: 'detailAccounts', to: '/detail-accounts', icon: 'contacts', permission: 'accounts.read', ready: true },
  { key: 'entries', to: '/entries', icon: 'book', permission: 'entries.read', ready: true },
  {
    key: 'reports', to: '/reports', icon: 'chart', permission: 'reports.read', ready: true,
    children: [
      { label: 'reports.trialBalance.name', to: '/reports/trial-balance', icon: 'scale' },
      { label: 'reports.ledger.name', to: '/reports/ledger', icon: 'ledger' },
      { label: 'reports.journal.name', to: '/reports/journal', icon: 'journal' },
      { label: 'reports.parties.name', to: '/reports/parties', icon: 'users', feature: 'reports.parties' },
      { label: 'reports.incomeStatement.name', to: '/reports/income-statement', icon: 'trending', feature: 'reports.statements' },
      { label: 'reports.balanceSheet.name', to: '/reports/balance-sheet', icon: 'columns', feature: 'reports.statements' },
    ],
  },
  { key: 'bank', to: '/bank', icon: 'bank', permission: 'bank.read', feature: 'bank-reconciliation', ready: true },
  {
    key: 'treasury', to: '/treasury', icon: 'coins', permission: 'treasury.read', ready: true,
    children: [
      { label: 'treasury.cheques', to: '/treasury', icon: 'cheque', feature: 'treasury' },
      { label: 'treasury.books.title', to: '/treasury/books', icon: 'stack', feature: 'treasury' },
      { label: 'treasury.vouchers.title', to: '/treasury/vouchers', icon: 'receipt', feature: 'treasury.vouchers' },
      { label: 'treasury.petty.title', to: '/treasury/petty', icon: 'wallet', feature: 'treasury.petty' },
      { label: 'treasury.settings.title', to: '/treasury/settings', icon: 'sliders', permission: 'treasury.manage', feature: 'treasury' },
    ],
  },
  { key: 'fiscalYears', to: '/fiscal-years', icon: 'calendar', permission: 'entries.read', ready: true },
  { key: 'openingBalance', to: '/opening-balance', icon: 'import', permission: 'entries.write', feature: 'opening-balance', ready: true },
  { key: 'accountingSettings', to: '/settings/accounting', icon: 'settings', permission: 'accounts.read', ready: true },
  { key: 'locks', to: '/locks', icon: 'lock', permission: 'entries.read', ready: true },
  { key: 'activity', to: '/activity', icon: 'activity', permission: 'users.manage', ready: true },
  {
    key: 'users', to: '/users', icon: 'user-cog', permission: 'users.manage', ready: true,
    children: [
      { label: 'users.title', to: '/users', icon: 'users' },
      { label: 'roles.title', to: '/roles', icon: 'shield' },
    ],
  },
]