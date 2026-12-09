/** Starts the sounds of the app and turns every change of page into the sound of a paper being turned. */
export default defineNuxtPlugin(() => {
    initSound()

    const router = useRouter()
    router.afterEach((to, from) => {
        // not for the first page that loads, and not when only the query or the hash changed (filters, tabs)
        if (!from.matched.length || to.path === from.path) return
        paperFlip()
    })

    // a page that was opened with sound on needs one gesture before the browser lets it play
    const start = () => {
        startAudio()
        window.removeEventListener('pointerdown', start)
        window.removeEventListener('keydown', start)
    }
    window.addEventListener('pointerdown', start)
    window.addEventListener('keydown', start)
})