/**
 * Which "site" of the system is this address?
 *   company: demo.example.com  -> the panel of the company with code "demo"
 *   admin:   admin.example.com -> the platform panel (the people who run the software)
 *   main:    example.com       -> the public site (for now a page that sends a company to its own address)
 *   local:   no root domain is set (development, or one address for everything): the old behaviour
 * The root domain comes from NUXT_PUBLIC_ROOT_DOMAIN when the frontend is built.
 */
export type Site = { kind: 'local' } | { kind: 'main' } | { kind: 'admin' } | { kind: 'company'; code: string }

const RESERVED = new Set(['www', 'api', 'admin'])

export const rootDomain = (): string => String(useRuntimeConfig().public.rootDomain || '').trim().toLowerCase()

export function currentSite(): Site {
  const root = rootDomain()
  if (!root || typeof location === 'undefined') return { kind: 'local' }
  const host = location.hostname.toLowerCase()
  if (host === root) return { kind: 'main' }
  if (!host.endsWith(`.${root}`)) return { kind: 'local' }
  const sub = host.slice(0, -(root.length + 1))
  if (sub === 'admin') return { kind: 'admin' }
  if (RESERVED.has(sub) || sub.includes('.')) return { kind: 'main' }
  return { kind: 'company', code: sub }
}

/** The address of a company's own panel, on the same protocol and port as this page. */
export function companyAddress(code: string): string {
  return `${location.protocol}//${code}.${rootDomain()}${location.port ? `:${location.port}` : ''}`
}

export const isPlatformPath = (p: string) => p === '/platform' || p.startsWith('/platform/')
