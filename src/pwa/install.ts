// The browser's own question "install this?" and whether GURU already stands on a home screen.
import { useSyncExternalStore } from 'react'
import { isStandalone } from '../lib/device'
import { readNow } from '../lib/now'
import { commit, getData, keepStorage } from '../state/store'

interface InstallEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
export type InstallState = 'installed' | 'available' | 'manual'

let deferred: InstallEvent | null = null, installedHere = false, asking = false, started = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

/** The browser sends its question once and early, so somebody has to be listening before the first render. */
export function startInstall(): void {
  if (started || typeof window === 'undefined') return
  started = true
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferred = event as InstallEvent; emit() })
  window.addEventListener('appinstalled', () => { deferred = null; installedHere = true; emit() })
  void keepWhatIsHere()
}

/** An installed GURU that holds data asks once to keep it. Firefox would show a question out of nowhere. */
async function keepWhatIsHere(): Promise<void> {
  if (!isStandalone() || /Firefox|FxiOS/.test(navigator.userAgent) || !navigator.storage?.persisted) return
  const data = getData()
  if (!data.rev && !data.profile.name) return
  try { if (!await navigator.storage.persisted()) await keepStorage() } catch { /* The browser made no promise. */ }
}

function current(): InstallState { return installedHere || isStandalone() ? 'installed' : deferred ? 'available' : 'manual' }
export function useInstall(): InstallState { return useSyncExternalStore(subscribe, current, () => 'manual') }
/** True when GURU was put on the home screen during this visit, from the sheet or from the card. */
export function useInstalledNow(): boolean { return useSyncExternalStore(subscribe, () => installedHere, () => false) }

/** Opens the browser's question. It is used up after one answer, and "no" is for good. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'none'> {
  const event = deferred
  if (!event || asking) return 'none'
  asking = true
  try {
    await event.prompt()
    const { outcome } = await event.userChoice
    if (outcome === 'accepted') installedHere = true
    else commit(data => { data.settings.seen['home-note'] = readNow().toISOString() }, { undo: false })
    return outcome
  } catch { return 'none' } finally { deferred = null; asking = false; emit() }
}
