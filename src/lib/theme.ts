import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import type { DayKey } from '../engine/sky'
export type ThemeChoice = 'light' | 'dark' | 'system'
const listeners = new Set<() => void>()
const media = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-color-scheme: dark)') : undefined
function saved(): ThemeChoice {
  try {
    const raw = localStorage.getItem('guru.theme')
    let value: unknown
    try { value = JSON.parse(raw ?? 'null') } catch { value = raw }
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch { return 'system' }
}
let choice = saved()
const ink: { token: symbol; day: DayKey | 'blank'; top: 'ink' | 'paper' }[] = []
export function refreshInk(): void {
  if (typeof document === 'undefined') return
  const html = document.documentElement, last = ink.at(-1)
  html.dataset.theme = choice === 'system' ? media?.matches ? 'dark' : 'light' : choice
  if (last) html.dataset.day = last.day
  const style = getComputedStyle(html), inked = window.matchMedia('(max-width: 699.98px)').matches && last?.top === 'ink'
  // Android and computers read the meta tag. Newer iPhones take the colour of the body behind the status bar.
  html.dataset.top = inked ? 'ink' : 'paper'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', style.getPropertyValue(inked ? '--ink-deep' : '--canvas').trim())
}
export function setTheme(value: ThemeChoice): void {
  choice = value
  try { localStorage.setItem('guru.theme', JSON.stringify(value)) } catch { /* Keep the choice for this visit. */ }
  refreshInk(); listeners.forEach(l => l())
}
export function useTheme(): ThemeChoice {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, () => choice, () => choice)
}
export function useInk(day: DayKey | 'blank', options: { top?: 'ink' | 'paper' } = {}): void {
  const token = useRef(Symbol('ink')), top = options.top ?? 'paper'
  useLayoutEffect(() => {
    const entry = { token: token.current, day, top }
    ink.push(entry); refreshInk()
    return () => { const i = ink.indexOf(entry); if (i >= 0) ink.splice(i, 1); refreshInk() }
  }, [])
  useLayoutEffect(() => {
    const entry = ink.find(x => x.token === token.current)
    if (entry) { entry.day = day; entry.top = top; refreshInk() }
  }, [day, top])
}
if (typeof window !== 'undefined') {
  media?.addEventListener('change', refreshInk)
  window.addEventListener('resize', refreshInk)
  window.addEventListener('storage', event => { if (event.key === 'guru.theme' || event.key === null) { choice = saved(); refreshInk(); listeners.forEach(l => l()) } })
}
