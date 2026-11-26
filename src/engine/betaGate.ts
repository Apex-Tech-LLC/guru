// Closed-beta gate. The invite code itself is not stored in the app: only
// its SHA-256 hash, so reading the bundle does not reveal it. This is a
// light gate for a closed beta, not account security.

/** SHA-256 of the invite code, upper-cased and trimmed before hashing. */
export const INVITE_HASH = '5b926d6c35f2da8244314f9f31a808dcb68c89a23ec965a64fba2a6526746549'

export function normaliseCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, '')
}

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function checkInvite(code: string, hash = INVITE_HASH): Promise<boolean> {
  const n = normaliseCode(code)
  if (!n) return false
  return (await sha256Hex(n)) === hash
}

/**
 * Finds an invite code in the address: either ?invite=... before the hash
 * or #/signin?invite=... inside it.
 */
export function inviteFromUrl(search: string, hash: string): string | null {
  const fromSearch = new URLSearchParams(search).get('invite')
  if (fromSearch) return fromSearch
  const q = hash.indexOf('?')
  if (q >= 0) {
    const fromHash = new URLSearchParams(hash.slice(q + 1)).get('invite')
    if (fromHash) return fromHash
  }
  return null
}

/** The same address with the invite removed, so it is not kept in history. */
export function stripInvite(href: string): string {
  const u = new URL(href)
  u.searchParams.delete('invite')
  const q = u.hash.indexOf('?')
  if (q >= 0) {
    const params = new URLSearchParams(u.hash.slice(q + 1))
    params.delete('invite')
    const rest = params.toString()
    u.hash = u.hash.slice(0, q) + (rest ? `?${rest}` : '')
  }
  return u.toString()
}
