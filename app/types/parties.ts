import type { DetailKind } from '~/types/api'

export interface PartyRow {
    detailId: number
    code: string
    name: string
    kind: DetailKind
    debit: number
    credit: number
    /** debit - credit: positive = they owe us, negative = we owe them */
    balance: number
}

export interface PartiesReport {
    fiscalYear: { id: number; title: string }
    to: string
    includeClosing: boolean
    totals: { debtors: number; creditors: number; net: number; debtorCount: number; creditorCount: number }
    page: number
    pageSize: number
    total: number
    items: PartyRow[]
}

export interface PartyStatementItem {
    lineId: number
    entryId: number
    number: number
    date: string
    entryDescription: string | null
    lineDescription: string | null
    accountCode: string
    accountName: string
    debit: number
    credit: number
    balance: number
}

export interface PartyStatement {
    fiscalYear: { id: number; title: string }
    party: { id: number; code: string; name: string; kind: DetailKind }
    from: string
    to: string
    includeClosing: boolean
    openingBalance: number
    totals: { periodDebit: number; periodCredit: number; closingBalance: number }
    items: PartyStatementItem[]
    nextCursor: string | null
}