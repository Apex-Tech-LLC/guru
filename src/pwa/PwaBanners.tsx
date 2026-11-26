// Offline notice and the "new version" prompt. A new version never reloads
// by itself; the tester taps Reload when they are ready.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Icon } from '../components/Icons'

function subscribeOnline(l: () => void) {
  window.addEventListener('online', l)
  window.addEventListener('offline', l)
  return () => {
    window.removeEventListener('online', l)
    window.removeEventListener('offline', l)
  }
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true)
}

/** Shared state so Me can show "up to date" or offer the update too. */
export const pwaState: { needRefresh: boolean; offlineReady: boolean; update?: () => void; registered: boolean } = {
  needRefresh: false,
  offlineReady: false,
  registered: false,
}

export function PwaBanners() {
  const online = useOnline()
  const [dismissed, setDismissed] = useState(false)
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      pwaState.registered = Boolean(reg)
      // Look for a new version once an hour while the app is open.
      if (reg) setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000)
    },
  })
  useEffect(() => {
    pwaState.needRefresh = needRefresh
    pwaState.offlineReady = offlineReady
    pwaState.update = () => updateServiceWorker(true)
  }, [needRefresh, offlineReady, updateServiceWorker])

  return (
    <div>
      {!online && (
        <div className="banner" role="status">
          <Icon.offline />
          <span>
            <strong>You are offline.</strong> Everything still works from what is saved on this device.
          </span>
        </div>
      )}
      {needRefresh && !dismissed && (
        <div className="banner info" role="status">
          <Icon.refresh />
          <span className="grow">A new version of GURU is ready.</span>
          <button type="button" className="btn btn-sm" onClick={() => updateServiceWorker(true)}>
            Reload
          </button>
          <button type="button" className="iconbtn" aria-label="Later" onClick={() => setDismissed(true)}>
            <Icon.close />
          </button>
        </div>
      )}
    </div>
  )
}
