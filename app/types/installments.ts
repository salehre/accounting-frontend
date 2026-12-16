export type InstallmentKind = 'loan' | 'sale'

export interface InstallmentRow {
    no: number; dueDate: string; amount: number; principalPart: number; interestPart: number
    paidDate: string | null; moneyAccountId: number | null; moneyAccountName: string | null; entryId: number | null
    paid: boolean; overdue: boolean
}

export interface InstallmentPlan {
    id: number; number: number; kind: InstallmentKind; title: string
    partyId: number | null; partyName: string | null; partyCode: string | null
    principal: number; startDate: string; moneyAccountId: number | null
    invoiceId: number | null; invoiceNumber: number | null
    note: string | null; status: 'active' | 'cancelled'; cancelReason: string | null; entryId: number | null
    count: number; paidCount: number; allAmount: number; remaining: number; interestTotal: number
    overdueCount: number; nextDue: string | null; nextAmount: number | null; settled: boolean
    installments?: InstallmentRow[]
}

export interface InstallmentSummaryKind { overdueAmount: number; overdueCount: number; soonAmount: number; soonCount: number }

export interface InstallmentList {
    items: InstallmentPlan[]; page: number; pageSize: number; total: number
    summary: Record<InstallmentKind, InstallmentSummaryKind>
}

export interface InstallmentOptions {
    moneyAccounts: Array<{ id: number; code: string; name: string; requiresDetail: boolean }>
    ready: { loan: boolean; sale: boolean; interestExpense: boolean; interestIncome: boolean }
    loanPayableNeedsParty: boolean
}

export interface InstallmentSettings {
    loanPayableAccountId: number | null; interestExpenseAccountId: number | null; interestIncomeAccountId: number | null
    receivableAccountId: number | null
    accounts: Array<{ id: number; code: string; name: string; requiresDetail: boolean }>
}