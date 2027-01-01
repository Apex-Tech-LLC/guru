// The ways a message leaves GURU. Links are plain text made here, and nothing is awaited before one opens: iPhones refuse that.

/** Digits with a leading plus. Spaces, brackets, dots and dashes go; fewer than five digits is not a number. */
export function dialable(phone: string | undefined): string | null {
  const text = (phone?.trim() ?? '').replace(/\s*(?:x|ext\.?)\s*\d+$/i, '')
  const digits = text.replace(/\D/g, '')
  return digits.length < 5 ? null : (text.startsWith('+') ? '+' : '') + digits
}
/** `sms:<number>?&body=` is read by iPhones and by Android phones alike. */
export function smsLink(phone: string | undefined, text: string): string | null {
  const number = dialable(phone)
  return number ? `sms:${number}?&body=${encodeURIComponent(text.replace(/\r\n?/g, '\n'))}` : null
}
/** A plus in an address is a plus, not a space: it is sent as %2B. Line breaks in a body are CRLF (RFC 6068). */
export function mailLink(address: string | undefined, text: string): string | null {
  const to = address?.trim() ?? ''
  if (!/^[^\s@]+@[^\s@]+$/.test(to)) return null
  return `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}?body=${encodeURIComponent(text.replace(/\r\n?|\n/g, '\r\n'))}`
}
export function telLink(phone: string | undefined): string | null {
  const number = dialable(phone)
  return number ? `tel:${number}` : null
}
export function mailtoLink(address: string | undefined): string | null {
  const to = address?.trim() ?? ''
  return /^[^\s@]+@[^\s@]+$/.test(to) ? `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}` : null
}

export const canShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function'
/** Called straight from the tap. Closing the sheet of the phone is not an error. */
export function shareText(text: string): void {
  try { void navigator.share({ text }).catch(() => {}) } catch { /* A browser that refuses says nothing more. */ }
}
/** Starts copying at once; false when the browser forbids it. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch { return false }
}
/** Where the browser forbids copying the text is selected, and this says how to copy it. */
export function copyAdvice(device: 'phone' | 'tablet' | 'computer', mac: boolean): string {
  return device === 'computer' ? `The text is selected. Press ${mac ? 'Command' : 'Ctrl'} and C to copy it.` : 'The text is selected. Touch and hold it, then choose Copy.'
}

/** Try another: three messages in turn. Text the person changed is kept first, and going round brings it back. */
export interface Round { at: number; kept: string | null; text: string }
export const startRound = (messages: readonly string[]): Round => ({ at: 0, kept: null, text: messages[0] })
export function nextRound(round: Round, messages: readonly string[]): Round {
  const slot = (at: number) => at < messages.length ? messages[at] : round.kept ?? messages[0]
  const changed = round.text !== slot(round.at)
  const kept = changed ? round.text : round.kept
  const size = messages.length + (kept === null ? 0 : 1)
  const at = changed ? (round.at < messages.length ? round.at + 1 : 0) % messages.length : (round.at + 1) % size
  return { at, kept, text: at < messages.length ? messages[at] : kept! }
}
