import { toast } from 'vue-sonner'

/**
 * The one place that shows toasts: "saved", "deleted"... Use it like
 *   const notify = useNotify()
 *   notify.success(t('toast.accountCreated', { name }))
 * A toast has the message as its id, so the same message is never shown twice at once
 * (an error toast from <ErrorToast> and one from here share the "err:" id for that reason).
 */
export function useNotify() {
    return {
        success: (message: string) => toast.success(message, { id: message }),
        error: (message: string) => toast.error(message, { id: `err:${message}`, duration: 6000 }),
        warning: (message: string) => toast.warning(message, { id: message, duration: 6000 }),
        info: (message: string) => toast.info(message, { id: message }),
    }
}