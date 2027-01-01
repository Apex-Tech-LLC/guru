// The invite code travels to GURU on the home screen in one cookie: cookies are the one thing iOS copies, once, when an app is added.
// Nothing else ever goes into a cookie, because cookies travel to the web server.
import { normaliseCode } from '../engine/betaGate'

const NAME = 'guru-invite'
const SEVEN_DAYS = 7 * 24 * 60 * 60
const attributes = (age: number) => `; path=${import.meta.env.BASE_URL}; Secure; SameSite=Lax; max-age=${age}`

/** Leaves the code, only the normalised code, for the GURU that the person puts on the home screen next. */
export function leaveCode(code: string): void {
  const value = normaliseCode(code)
  if (!value) return
  try { document.cookie = `${NAME}=${encodeURIComponent(value)}${attributes(SEVEN_DAYS)}` } catch { /* Cookies are blocked: the code stands on the page as well. */ }
}

/** Reads the code and deletes it in one go. */
export function takeCode(): string | null {
  try {
    const found = document.cookie.split('; ').find(part => part.startsWith(NAME + '='))
    if (!found) return null
    document.cookie = `${NAME}=${attributes(0)}`
    return normaliseCode(decodeURIComponent(found.slice(NAME.length + 1))) || null
  } catch { return null }
}
