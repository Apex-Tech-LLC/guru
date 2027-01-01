// Phone alerts (Web Push). Workbox loads this file into the app's service
// worker with importScripts, so it ships with the app under /guru/.
// A push arrives as JSON: { title, body, url, tag }.

self.addEventListener('push', (event) => {
  let p = {}
  if (event.data) {
    try {
      p = event.data.json()
    } catch {
      p = { body: event.data.text() }
    }
  }
  const scope = self.registration.scope
  event.waitUntil(
    self.registration.showNotification(p.title || 'GURU', {
      body: p.body || '',
      tag: p.tag || undefined,
      icon: new URL('pwa-192x192.png', scope).href,
      badge: new URL('badge-96x96.png', scope).href,
      data: { url: p.url || '' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const scope = self.registration.scope
  // Only open pages inside the app; anything else goes to the app's front door.
  let target = scope
  try {
    const u = new URL(event.notification.data?.url || '', scope)
    if (u.href.startsWith(scope)) target = u.href
  } catch {
    // keep the front door
  }
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
      const open = list.find((c) => c.url.startsWith(scope))
      if (open) {
        await open.focus()
        if (open.url !== target && 'navigate' in open) await open.navigate(target).catch(() => {})
        return
      }
      await self.clients.openWindow(target)
    }),
  )
})
