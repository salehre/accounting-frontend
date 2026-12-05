/** Persian and Arabic digits to 0-9, so searching "۱۱۰" finds code "110" */
export function normalizeDigits(s: string): string {
  return s
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
}

/**
 * An e-mail address typed in a form: trimmed and lower-cased, or null when it is not a valid address
 * (a name, one @, a domain with a dot and a letters-only ending, no empty parts, at most 150 characters).
 */
export function cleanEmail(v: string): string | null {
  const e = v.trim().toLowerCase()
  if (e.length > 150) return null
  const ok = /^[a-z0-9]+(?:[._%+-][a-z0-9]+)*@[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*\.[a-z]{2,}$/.test(e)
  return ok ? e : null
}

/**
 * A mobile number typed in a form, in the form the server stores, or null when it is not valid.
 * Persian/Arabic digits, spaces, dashes and brackets are accepted. An Iranian number (9123456789, 09123456789,
 * 989123456789, +989123456789, 00989123456789) becomes 09123456789; any other number must start with + and the
 * country code (8 to 15 digits in all), like +491701234567.
 */
export function cleanMobile(v: string): string | null {
  const m = normalizeDigits(v.trim()).replace(/[\s()-]/g, '')
  const ir = /^(?:\+98|0098|98|0)?(9\d{9})$/.exec(m)
  if (ir) return `0${ir[1]}`
  return /^\+[1-9]\d{7,14}$/.test(m) ? m : null
}
