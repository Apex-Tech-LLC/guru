import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { flushDrafts } from '../state/drafts'
const listeners = new Set<() => void>()
let snapshot = { ready: false, offline: false, registered: false }, started = false
let update: ((reload?: boolean) => Promise<void>) | undefined
const change = (patch: Partial<typeof snapshot>) => { snapshot = { ...snapshot, ...patch }; listeners.forEach(l => l()) }
export function startUpdates(): void {
  if (started) return
  started = true
  update = registerSW({
    immediate: true,
    onNeedRefresh: () => change({ ready: true }),
    onOfflineReady: () => change({ offline: true }),
    onRegisteredSW: (_url, registration) => {
      change({ registered: !!registration })
      if (registration) {
        const timer = setInterval(() => { if (navigator.onLine) void registration.update().catch(() => {}) }, 60 * 60 * 1000)
        window.addEventListener('pagehide', () => clearInterval(timer), { once: true })
      }
    },
  })
}
export function useUpdates(): typeof snapshot {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, () => snapshot, () => snapshot)
}
export function reloadToUpdate(): void { flushDrafts(); void update?.(true) }
function subscribeOnline(listener: () => void): () => void {
  window.addEventListener('online', listener); window.addEventListener('offline', listener)
  return () => { window.removeEventListener('online', listener); window.removeEventListener('offline', listener) }
}
export function useOnline(): boolean { return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true) }
