/** Quantities have up to 3 decimals ("2.5" kg). They come from the server as strings like "10.000". */
export function formatQty(v: number | string | null | undefined, locale: string): string {
    if (v === null || v === undefined || v === '') return ''
    return Number(v).toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-US', { maximumFractionDigits: 3 })
}

/** What a person types in a quantity field → a plain number, or null when it is not a valid quantity (max 3 decimals, more than 0). */
export function parseQty(text: string): number | null {
    const t = normalizeDigits(text.trim()).replace(/[٬,\s]/g, '').replace(/[٫/]/g, '.')
    if (!/^\d+(\.\d{1,3})?$/.test(t)) return null
    const n = Number(t)
    return n > 0 ? n : null
}