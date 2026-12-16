import { isoToJalali, jalaliToIso } from '~/utils/date'

const pad = (n: number) => String(n).padStart(2, '0')

/** The same day of the month, `n` months later (Jalali months for Persian; a short month gives its last day). */
export function addMonthsIso(iso: string, n: number, jalali: boolean): string {
    if (jalali) {
        const j = isoToJalali(iso)
        if (j) {
            const total = j.jy * 12 + (j.jm - 1) + n
            const jy = Math.floor(total / 12)
            const jm = (total % 12) + 1
            for (let d = j.jd; d >= 1; d--) {
                const r = jalaliToIso(jy, jm, d)
                if (r) return r
            }
        }
    }
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
    if (!m) return iso
    const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + n
    const y = Math.floor(total / 12)
    const mo = (total % 12) + 1
    const last = new Date(Date.UTC(y, mo, 0)).getUTCDate()
    return `${y}-${pad(mo)}-${pad(Math.min(Number(m[3]), last))}`
}