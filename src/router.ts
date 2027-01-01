import { useSyncExternalStore } from 'react'

export type Route =
  | { name: 'today'; date: string | null }
  | { name: 'plan'; span: 'week' | 'month' | 'year' | 'life'; at: string | null }
  | { name: 'people'; id: string | null }
  | { name: 'ask'; about: string | null }
  | { name: 'me' }
  | { name: 'welcome'; step: 1 | 2 | 3 | 4 | 5 | 6 | 'find'; edit: boolean }
export type ScreenProps<N extends Route['name']> = { route: Extract<Route, { name: N }> }
export type Tab = Exclude<Route['name'], 'welcome'>

function realDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number), date = new Date(0)
  date.setFullYear(y, m - 1, d)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
}
export function parseHash(hash: string): Route {
  const today: Route = { name: 'today', date: null }
  try {
    const [path, search = ''] = hash.replace(/^#/, '').split('?')
    const p = path.replace(/^\//, '').split('/').map(decodeURIComponent), q = new URLSearchParams(search)
    if (p[0] === 'today' && p.length <= 2) return !p[1] ? today : realDay(p[1]) ? { name: 'today', date: p[1] } : today
    if (p[0] === 'plan' && p.length <= 3) {
      const span = p[1] || 'week', at = p[2] || null
      if (!['week', 'month', 'year', 'life'].includes(span)) return today
      if (at && !(span === 'week' ? realDay(at) : span === 'month' ? /^\d{4}-(0[1-9]|1[0-2])$/.test(at) : span === 'year' && /^\d{4}$/.test(at))) return today
      return { name: 'plan', span: span as Extract<Route, { name: 'plan' }>['span'], at }
    }
    if (p[0] === 'people' && p.length <= 2) return { name: 'people', id: p[1] || null }
    if (['ask', 'chat'].includes(p[0]) && p.length === 1) return { name: 'ask', about: q.get('about') || null }
    if (p[0] === 'me' && p.length === 1) return { name: 'me' }
    if (p[0] === 'signin' && p.length === 1) return { name: 'welcome', step: 1, edit: q.has('edit') }
    if (p[0] === 'welcome' && p.length <= 2 && /^(?:[1-6]|find)$/.test(p[1] || '1')) return { name: 'welcome', step: p[1] === 'find' ? 'find' : Number(p[1] || 1) as 1, edit: q.has('edit') }
  } catch { /* Damaged links have the same safe destination as unknown ones. */ }
  return today
}
export function hrefOf(route: Route): string {
  switch (route.name) {
    case 'today': return `#/today${route.date ? `/${route.date}` : ''}`
    case 'plan': return `#/plan/${route.span}${route.at ? `/${route.at}` : ''}`
    case 'people': return `#/people${route.id ? `/${encodeURIComponent(route.id)}` : ''}`
    case 'ask': return `#/ask${route.about ? `?${new URLSearchParams({ about: route.about })}` : ''}`
    case 'me': return '#/me'
    case 'welcome': return `#/welcome/${route.step}${route.edit ? '?edit' : ''}`
  }
}
export type MoveKind = 'new' | 'replace' | 'restore'
export interface Movement { kind: MoveKind; from: string; to: string; serial: number }
const listeners = new Set<() => void>()
const routeListeners = new Set<(before: Route, after: Route, movement: Movement) => void>()
export function subscribeRouteChange(listener: (before: Route, after: Route, movement: Movement) => void): () => void {
  routeListeners.add(listener)
  return () => { routeListeners.delete(listener) }
}
const session = Math.random().toString(36).slice(2)
let entrySerial = 0
const newEntry = () => `${session}-${++entrySerial}`
function markEntry(): { id: string; seen: boolean } {
  const id = history.state?.guruPage
  if (typeof id === 'string') return { id, seen: true }
  const next = newEntry()
  history.replaceState({ ...history.state, guruPage: next }, '', location.hash)
  return { id: next, seen: false }
}
let address = typeof location === 'undefined' ? '#/today' : location.hash
let route = parseHash(address), key = hrefOf(route)
let page = typeof window === 'undefined' ? 'initial' : markEntry().id
let movement: Movement = { kind: 'new', from: page, to: page, serial: 0 }
type Destination = { hash: string; sheet: boolean; replace: boolean; page: string; move: MoveKind }
let closing: { next: Destination | null } | null = null
export const readAddress = () => address
export const readRoute = () => route
export const readMovement = () => movement
export function subscribeAddress(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function publish(move?: MoveKind): void {
  const entry = markEntry(), next = parseHash(location.hash), nextKey = hrefOf(next)
  const incoming = new URLSearchParams(location.hash.split('?')[1]), query = new URLSearchParams()
  for (const [name, value] of incoming) if (!['about', 'edit'].includes(name)) query.append(name, value)
  const canonical = nextKey + (query.size ? (nextKey.includes('?') ? '&' : '?') + query : '')
  if (location.hash !== canonical) history.replaceState(history.state, '', canonical)
  address = canonical
  if (nextKey !== key || entry.id !== page) {
    movement = { kind: move ?? (entry.seen ? 'restore' : 'new'), from: page, to: entry.id, serial: movement.serial + 1 }
    routeListeners.forEach(listener => listener(route, next, movement))
    page = entry.id
    // A different entry at the same address can restore scroll without replacing the route prop.
    if (nextKey !== key) { route = next; key = nextKey }
  }
  listeners.forEach(listener => listener())
}
function state(sheet: boolean, id = page): Record<string, unknown> {
  const next = { ...history.state, guruPage: id }
  delete next.guruSheet
  if (sheet) next.guruSheet = true
  return next
}
export function writeAddress(hash: string, options: { replace?: boolean; sheet?: boolean; move?: MoveKind } = {}): void {
  const move = options.move ?? (options.replace ? 'replace' : 'new')
  const changesPage = options.move !== undefined || hrefOf(parseHash(hash)) !== key
  const destination: Destination = { hash, sheet: !!options.sheet, replace: !!options.replace, move, page: changesPage && move !== 'replace' ? newEntry() : page }
  if (closing) {
    closing.next = destination
    history.replaceState(state(destination.sheet, destination.page), '', hash)
  } else {
    history[options.replace ? 'replaceState' : 'pushState'](state(destination.sheet, destination.page), '', hash)
  }
  publish(move)
}
export function goTo(next: Route, options: { replace?: boolean; restore?: boolean } = {}): void {
  const hash = hrefOf(next)
  if (hash === address && !closing) return
  writeAddress(hash, {
    replace: options.replace || new URLSearchParams(address.split('?')[1]).has('sheet'),
    move: options.replace ? 'replace' : options.restore ? 'restore' : 'new',
  })
}
export function closeAddress(hash: string): void {
  if (closing) return
  if (history.state?.guruSheet) {
    closing = { next: null }
    // Close now; navigation can take over while Back is still in flight.
    history.replaceState(state(false), '', hash)
    publish()
    history.back()
  } else writeAddress(hash, { replace: true })
}
if (typeof window !== 'undefined') {
  history.scrollRestoration = 'manual'
  window.addEventListener('popstate', () => {
    const next = closing?.next
    closing = null
    if (next) history[next.replace ? 'replaceState' : 'pushState'](state(next.sheet, next.page), '', next.hash)
    publish(next?.move)
  })
  window.addEventListener('hashchange', () => publish())
}
export function useRoute(): Route { return useSyncExternalStore(subscribeAddress, readRoute, readRoute) }
export function useMovement(): Movement { return useSyncExternalStore(subscribeAddress, readMovement, readMovement) }
