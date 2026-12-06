import {currentSite, isPlatformPath} from "~/utils/site.ts";

const PUBLIC = ['/login']

export default defineNuxtRouteMiddleware(async (to) => {
  // Which site is this? (see utils/site.ts) Each address has its own pages.
  const site = currentSite()
  if (site.kind === 'admin') return isPlatformPath(to.path) ? undefined : navigateTo('/platform')
  if (site.kind === 'main') return to.path === '/welcome' ? undefined : navigateTo('/welcome')
  if (to.path === '/welcome' || (site.kind === 'company' && isPlatformPath(to.path))) return navigateTo('/')

  // The platform panel (the people who run the software) has its own sign-in: see middleware/platform-auth.ts
  if (isPlatformPath(to.path)) return

  const session = useSessionStore()
  if (!session.checked) await session.restore()

  const isPublic = PUBLIC.includes(to.path)

  if (!session.loggedIn) {
    return isPublic ? undefined : navigateTo('/login')
  }
  if (session.choicePending) {
    return to.path === '/choose-password' ? undefined : navigateTo('/choose-password')
  }
  if (isPublic || to.path === '/choose-password') return navigateTo('/')
})