// What the server sheet asks of the person, checked before anything is sent.
import { isValidServerUrl } from '../../services/apiAdapter'

export const BAD_ADDRESS = 'The address must start with https://'
/** People copy an address with a path behind it and leave the scheme off. Only the origin counts. */
export function originOf(typed: string): string | null {
  const text = typed.trim()
  if (!text) return null
  try {
    const { origin } = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`)
    return isValidServerUrl(origin) ? origin : null
  } catch { return null }
}
export const validEmail = (text: string) => /^\S+@\S+\.\S+$/.test(text.trim())
/** Digits only, so a pasted "123 456" or an autofilled code works. */
export const cleanCode = (text: string) => text.replace(/\D/g, '').slice(0, 8)
export const validCode = (text: string) => /^\d{6,8}$/.test(text)
export function hostOf(address: string): string {
  try { return new URL(address).host } catch { return address }
}
