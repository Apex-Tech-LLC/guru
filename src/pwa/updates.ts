import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { flushDrafts } from '../state/drafts'

const listeners = new Set<() => void>()
let snapshot = { ready: false, offline: false, registered: false }, started = false
let registration: ServiceWorkerRegistration | undefined, lastLook = 0
let takenOver = false, requested = false, reloading = false
let fallback: ReturnType<typeof setTimeout> | undefined
const change = (patch: Partial<typeof snapshot>) => { snapshot = { ...snapshot, ...patch }; listeners.forEach(l => l()) }
const reload = () => {
  if (reloading) return
  reloading = true; clearTimeout(fallback); flushDrafts(); location.reload()
}

export function startUpdates(): void {
  if (started) return
  started = true
  if ('serviceWorker' in navigator) {
    let controlled = !!navigator.serviceWorker.controller
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      const wasControlled = controlled
      controlled = !!navigator.serviceWorker.controller
      if (!controlled) return
      // First installation claims this page too. It is not an update.
      if (!wasControlled && !requested) return
      flushDrafts(); takenOver = true
      if (requested) reload()
      else change({ready:true})
    })
  }
  registerSW({
    immediate: true,
    // Workbox also calls this in other tabs; only our controllerchange handler may reload.
    onNeedReload: () => {},
    onNeedRefresh: () => change({ ready: true }),
    onOfflineReady: () => change({ offline: true }),
    onRegisteredSW: (_url, value) => {
      registration = value; lastLook = Date.now()
      change({ registered: !!value })
    },
  })
}

export function useUpdates(): typeof snapshot {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l) } }, () => snapshot, () => snapshot)
}

/** The shared clock calls this; there is no second timer looking for updates. */
export function lookAgain(): void {
  if (!registration || !navigator.onLine || Date.now() - lastLook <= 3600000) return
  lastLook = Date.now()
  void registration.update().catch(() => {})
}

export function reloadToUpdate(): void {
  if (requested) return
  flushDrafts(); requested = true
  if (takenOver || !registration?.waiting) { reload(); return }
  fallback = setTimeout(reload, 3000)
  registration.waiting.postMessage({type:'SKIP_WAITING'})
}

/** A too-new file may belong to an updated neighbour tab. Look once before reloading. */
export async function findNewerAndReload(): Promise<void> {
  if (requested) return
  flushDrafts()
  try { sessionStorage.setItem('guru.newer-looked', __BUILD_ID__) } catch { /* A blocked session still permits a plain reload. */ }
  if (!('serviceWorker' in navigator)) { reload(); return }
  let timeout: ReturnType<typeof setTimeout> | undefined
  const cleanups: (() => void)[] = []
  try {
    await Promise.race([
      (async () => {
        registration ??= await navigator.serviceWorker.getRegistration()
        if (!registration) return
        await new Promise<void>(resolve => {
          const watch = () => {
            const worker = registration?.installing
            if (!worker || worker.state === 'installed' || worker.state === 'redundant') { resolve(); return }
            const changed = () => { if (worker.state === 'installed' || worker.state === 'redundant') resolve() }
            worker.addEventListener('statechange', changed)
            cleanups.push(() => worker.removeEventListener('statechange', changed))
          }
          registration!.addEventListener('updatefound', watch, {once:true})
          cleanups.push(() => registration?.removeEventListener('updatefound', watch))
          void registration!.update().then(watch, () => resolve())
        })
      })(),
      new Promise<void>(resolve => { timeout = setTimeout(resolve, 5000) }),
    ])
  } catch { /* A failed check still ends in the requested reload. */ }
  finally { clearTimeout(timeout); cleanups.forEach(clean => clean()) }
  reloadToUpdate()
}

function subscribeOnline(listener: () => void): () => void {
  window.addEventListener('online', listener); window.addEventListener('offline', listener)
  return () => { window.removeEventListener('online', listener); window.removeEventListener('offline', listener) }
}
export function useOnline(): boolean { return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true) }
