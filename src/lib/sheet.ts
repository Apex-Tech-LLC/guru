import { useSyncExternalStore } from 'react'
import { closeAddress, readAddress, subscribeAddress, writeAddress } from '../router'
import { SHEET_NAMES, type SheetName } from '../shell/sheets'

export interface SheetRef { name: SheetName; id: string | null; values: Record<string, string> }
export type SheetProps = { id: string | null; values: Record<string, string>; close(): void }
let last = '', current: SheetRef | null = null
export function readSheet(): SheetRef | null {
  const hash = readAddress()
  if (hash === last) return current
  last = hash
  const q = new URLSearchParams(hash.split('?')[1]), spec = q.get('sheet')
  current = null
  if (spec) {
    const colon = spec.indexOf(':'), name = (colon < 0 ? spec : spec.slice(0, colon)) as SheetName
    if (SHEET_NAMES.includes(name)) {
      q.delete('sheet'); q.delete('about'); q.delete('edit'); q.delete('invite')
      current = { name, id: colon < 0 ? null : spec.slice(colon + 1) || null, values: Object.fromEntries(q) }
    }
  }
  return current
}
export function withoutSheet(hash = readAddress()): string {
  const [path, query] = hash.split('?'), q = new URLSearchParams(query)
  for (const key of [...q.keys()]) if (!['about', 'edit'].includes(key)) q.delete(key)
  return path + (q.size ? `?${q}` : '')
}
export function openSheet(name: SheetName, id: string | null = null, values: Record<string, string> = {}): void {
  const [path, query] = withoutSheet().split('?'), q = new URLSearchParams(query)
  for (const [key, value] of Object.entries(values)) if (!['sheet', 'about', 'edit', 'invite'].includes(key)) q.set(key, value)
  q.set('sheet', name + (id ? `:${id}` : ''))
  const existing = readSheet()
  writeAddress(`${path}?${q}`, { replace: !!existing, sheet: existing ? !!history.state?.guruSheet : true })
}
export function closeSheet(): void { if (readSheet()) closeAddress(withoutSheet()) }
export function useSheet(): SheetRef | null { return useSyncExternalStore(subscribeAddress, readSheet, () => null) }
