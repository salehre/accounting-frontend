/** Dates and amounts the way the current language wants to see them. */
export function useFormat() {
    const { locale } = useI18n()
    return {
        date: (iso: string | null | undefined) => formatDate(iso, locale.value),
        time: (v: string | null | undefined) => formatTime(v, locale.value),
        dateTime: (v: string | null | undefined) => formatDateTime(v, locale.value),
        moment: (v: string) => formatMoment(v, locale.value),
        money: (n: number | string | null | undefined) => formatMoney(n, locale.value),
    }
}