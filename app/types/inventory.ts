export interface Product { id: number; code: string; name: string; unit: string; salePrice: number; minStock: string | null; isActive: boolean }
/** What the product field of a form keeps about the chosen product. */
export type PickedProduct = Pick<Product, 'id' | 'code' | 'name' | 'unit' | 'salePrice'>
export interface Warehouse { id: number; code: string; name: string; isActive: boolean }

export interface StockRow {
    productId: number; code: string; name: string; unit: string
    qty: string; value: number; unitCost: number
    warehouses: Array<{ warehouseId: number; name: string; qty: string; value: number }>
}
export interface StockReport { method: 'average' | 'fifo'; totalValue: number; total: number; page: number; pageSize: number; items: StockRow[] }

export interface StockCardItem {
    id: number; date: string; warehouse: string; docType: string; docId: number
    docKind: 'adjust_in' | 'adjust_out' | 'transfer' | null; docNumber: number | null
    qty: string; value: number; balanceQty: string; balanceValue: number
}
export interface StockCard {
    product: { id: number; code: string; name: string; unit: string }
    openingQty: string; openingValue: number; qtyIn: string; qtyOut: string
    total: number; page: number; pageSize: number; items: StockCardItem[]
}

export type StockDocKind = 'adjust_in' | 'adjust_out' | 'transfer'
export interface StockDocument {
    id: number; kind: StockDocKind; number: number; date: string
    warehouseId: number; warehouseName: string; toWarehouseId: number | null; toWarehouseName: string | null
    counterAccountId: number | null; description: string | null; entryId: number | null; entryNumber: number | null
    totalValue: number; lineCount: number
    lines?: Array<{ productId: number; code: string; name: string; unit: string; qty: string; unitCost: number | null; value: number }>
}

export interface InventorySettings {
    costingMethod: 'average' | 'fifo'
    inventoryAccountId: number | null
    adjustmentAccountId: number | null
    methodLocked: boolean
    accounts: Array<{ id: number; code: string; name: string }>
}

export interface StockOverview {
    idleDays: number
    totalValue: number
    warehouses: Array<{ id: number; code: string; name: string; items: number; value: number }>
    low: { total: number; items: Array<{ id: number; code: string; name: string; unit: string; qty: string; minStock: string }> }
    idle: {
        total: number; value: number
        items: Array<{ productId: number; code: string; name: string; unit: string; warehouseId: number; warehouseName: string; qty: string; value: number; lastOut: string | null; days: number }>
    }
}