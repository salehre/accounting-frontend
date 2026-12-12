export type QuickKind = 'income' | 'expense'
export type QuickStatus = 'posted' | 'cancelled'

export interface QuickAccount { id: number; code: string; name: string; requiresDetail: boolean }

export interface QuickOptions {
    moneyAccounts: QuickAccount[]
    incomeAccounts: QuickAccount[]
    expenseAccounts: QuickAccount[]
    /** true: the company limited the cash and bank accounts in the treasury settings */
    moneyListIsSet: boolean
}

export interface QuickEntry {
    id: number
    kind: QuickKind
    number: number
    date: string
    amount: number
    status: QuickStatus
    moneyAccountId: number
    moneyAccount: string
    moneyDetailId: number | null
    moneyDetailName: string | null
    categoryAccountId: number
    categoryAccount: string
    categoryAccountName: string
    categoryDetailId: number | null
    categoryDetailName: string | null
    description: string | null
    entryId: number
    entryNumber: number | null
    reversalEntryId: number | null
    reversalNumber: number | null
    cancelReason: string | null
    createdAt: string
}

export interface QuickList {
    items: QuickEntry[]
    page: number
    pageSize: number
    total: number
    incomeTotal: number
    expenseTotal: number
}