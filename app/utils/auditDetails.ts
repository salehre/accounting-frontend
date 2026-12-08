import type { PlatformAuditRow } from '~/types/platform'

/**
 * The details of one line of the platform log, written in the person's language: the names of the fields, dates,
 * yes/no, on/off, and the names of features and limits. Every part is returned on its own so the page can wrap
 * each value in <bdi>, and an English word inside Persian or Arabic text never reorders its neighbours.
 */
export function auditDetailParts(
    row: PlatformAuditRow,
    t: (key: string) => string,
    te: (key: string) => boolean,
    date: (day: string) => string,
): { k: string, v: string }[] {
    if (!row.details) return []
    const feature = (c: string) => (te(`platform.feature.${permKey(c)}`) ? t(`platform.feature.${permKey(c)}`) : c)
    const limit = (c: string) => (te(`platform.limit.${permKey(c)}`) ? t(`platform.limit.${permKey(c)}`) : c)
    const unlimited = () => t('platform.unlimited')

    const value = (key: string, v: unknown): string => {
        if (typeof v === 'boolean') return t(v ? 'platform.audit.v.yes' : 'platform.audit.v.no')
        if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return date(v.slice(0, 10))
        if (key === 'code' && typeof v === 'string') return te(`platform.feature.${permKey(v)}`) ? feature(v) : limit(v)
        if (key === 'value') {
            if (v === null) return unlimited()
            if (v === 'on') return t('platform.on')
            if (v === 'off') return t('platform.off')
            if (v === 'clear') return t('platform.audit.v.clear')
        }
        if (key === 'features' && Array.isArray(v)) return v.length ? v.map((f) => feature(String(f))).join('، ') : t('platform.audit.v.none')
        if (key === 'limits' && v && typeof v === 'object') {
            return Object.entries(v as Record<string, unknown>).map(([c, n]) => `${limit(c)}: ${n === null ? unlimited() : n}`).join('، ')
        }
        return typeof v === 'object' ? JSON.stringify(v) : String(v)
    }

    return Object.entries(row.details)
        .filter(([k, v]) => (v !== null || k === 'value') && v !== '')
        .map(([k, v]) => ({ k: te(`platform.audit.k.${k}`) ? t(`platform.audit.k.${k}`) : k, v: value(k, v) }))
}