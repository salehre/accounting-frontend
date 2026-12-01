import type { Account, ComboOption } from '~/types/api'

/** The accounts a treasury form chooses from (loaded once per page). Detail accounts are searched on the server by DetailPicker. */
export function useTreasuryLookups() {
    const api = useApi()
    const errorText = useErrorText()

    const accounts = ref<Account[]>([])
    const error = ref<string | null>(null)
    const ready = ref(false)

    async function load() {
        try {
            const a = await api.get<Account[]>('/accounts', { activeOnly: 1 })
            accounts.value = a.filter((x) => x.level === 3 && x.isPostable)
        } catch (e) {
            error.value = errorText.of(e)
        } finally {
            ready.value = true
        }
    }

    const accountOptions = computed<ComboOption[]>(() => accounts.value.map((a) => ({ value: a.id, label: `${a.code} ${a.name}` })))
    const bankOptions = computed<ComboOption[]>(() => [...accounts.value]
        .map((a) => ({ value: a.id, label: `${a.code} ${a.name}` })))

    const accountById = (id: number | string | null) => accounts.value.find((a) => a.id === Number(id)) ?? null

    return { load, ready, error, accountOptions, bankOptions, accountById }
}