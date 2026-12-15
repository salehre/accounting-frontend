export interface DashboardSnapshot {
    fiscalYear: { id: number; title: string } | null
    moneyListIsSet: boolean
    cash: { balance: number; accounts: number } | null
    parties: { receivable: number; payable: number } | null
    month: { from: string; to: string; income: number; expense: number; profit: number } | null
}