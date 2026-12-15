export type InvoiceKind = 'sale' | 'purchase'

export interface Invoice {
    id: number; kind: InvoiceKind; number: number; date: string; dueDate: string | null
    partyId: number; partyName: string; partyCode: string; warehouseId: number; warehouseName: string
    vatRate: number; grossTotal: number; discountTotal: number; netTotal: number; vatAmount: number; total: number
    paidAmount: number; remaining: number; moneyAccountId: number | null; costTotal: number
    description: string | null; status: 'posted' | 'cancelled'
    entryId: number | null; entryNumber: number | null; reversalEntryId: number | null; cancelReason: string | null
    lineCount: number
    returns?: Array<{ id: number; number: number; date: string; total: number; refundedAmount: number; entryId: number | null; entryNumber: number | null }>
    lines?: Array<{ id: number; returnedQty: string; productId: number; code: string; name: string; unit: string; qty: string; unitPrice: number; discount: number; net: number; cost: number }>
}

export interface InvoiceList { items: Invoice[]; page: number; pageSize: number; total: number; salesTotal: number; purchasesTotal: number; openRemaining: number; lateCount: number; lateTotal: number }

export interface InvoiceOptions {
    defaultVatRate: number
    missingSale: string[]
    missingPurchase: string[]
    warehouses: Array<{ id: number; code: string; name: string }>
    products: Array<{ id: number; code: string; name: string; unit: string; salePrice: number }>
    moneyAccounts: Array<{ id: number; code: string; name: string; requiresDetail: boolean }>
    inventoryAccountSet: boolean
}

export interface InvoiceSettings {
    receivableAccountId: number | null; payableAccountId: number | null; salesAccountId: number | null
    cogsAccountId: number | null; vatOutputAccountId: number | null; vatInputAccountId: number | null
    inventoryAccountId: number | null; defaultVatRate: number
    companyName: string | null; companyAddress: string | null; companyPhone: string | null; companyTaxId: string | null
    accounts: Array<{ id: number; code: string; name: string; requiresDetail: boolean }>
}

export interface InvoiceReturnRow {
    id: number; kind: InvoiceKind; number: number; date: string; invoiceId: number; invoiceNumber: number; partyName: string
    total: number; refundedAmount: number; entryId: number | null; entryNumber: number | null
}

export interface InvoiceReturnList { items: InvoiceReturnRow[]; page: number; pageSize: number; total: number; salesReturnsTotal: number; purchaseReturnsTotal: number }

export interface ProfitRow { id: number; code: string; name: string; unit: string | null; qtySold: string; qtyReturned: string; sales: number; cost: number; profit: number; margin: number | null }

export interface ProfitReport {
    groupBy: 'product' | 'party'; from: string | null; to: string | null; page: number; pageSize: number; total: number
    totals: { sales: number; cost: number; profit: number; margin: number | null }
    items: ProfitRow[]
}

export interface VatPart {
    invoices: { count: number; base: number; vat: number }
    returns: { count: number; base: number; vat: number }
    net: { base: number; vat: number }
    byRate: Array<{ rate: number; base: number; vat: number }>
}
export interface VatReport { from: string | null; to: string | null; sales: VatPart; purchases: VatPart; payable: number }

export interface Quote {
    id: number; number: number; date: string; validUntil: string | null
    partyId: number; partyName: string; partyCode: string
    vatRate: number; grossTotal: number; discountTotal: number; netTotal: number; vatAmount: number; total: number
    description: string | null; status: 'open' | 'converted' | 'cancelled'; expired: boolean
    invoiceId: number | null; invoiceNumber: number | null; cancelReason: string | null; lineCount: number
    lines?: Array<{ productId: number; code: string; name: string; unit: string; qty: string; unitPrice: number; discount: number; net: number }>
}
export interface QuoteList { items: Quote[]; page: number; pageSize: number; total: number }