import { useSyncExternalStore } from 'react'
let now = new Date(), timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
function visible(): boolean { return typeof document === 'undefined' || document.visibilityState !== 'hidden' }
export function readNow(): Date {
  const next = new Date()
  if (+next !== +now) { now = next; listeners.forEach(l => l()) }
  return now
}
function schedule(): void {
  clearTimeout(timer)
  if (listeners.size && visible()) timer = setTimeout(() => { readNow(); schedule() }, 60000 - Date.now() % 60000)
}
function wake(): void { readNow(); schedule() }
function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) {
    window.addEventListener('focus', wake); window.addEventListener('pageshow', wake)
    document.addEventListener('visibilitychange', wake); wake()
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size) {
      clearTimeout(timer)
      window.removeEventListener('focus', wake); window.removeEventListener('pageshow', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }
}
export function useNow(): Date { return useSyncExternalStore(subscribe, () => now, () => now) }
