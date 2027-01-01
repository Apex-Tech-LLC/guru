// Notes from a GURU server (Web Push). Workbox loads this file into the app's service
// worker with importScripts, so it ships with the app under /guru/.
// A push arrives as JSON: { title, body, url, tag }.

let morningWork = Promise.resolve()
self.addEventListener('periodicsync', event => {
  if (event.tag !== 'guru-mornings') return
  morningWork = morningWork.then(async () => {
    try {
      if (!await caches.has('guru-mornings')) return
      const scope = self.registration.scope, key = name => new URL(name, scope).href
      const cache = await caches.open('guru-mornings')
      const saved = await (await cache.match(key('mornings')))?.json()
      if (!saved || !Array.isArray(saved.days) || !Number.isFinite(saved.wake) || saved.wake < 0 || saved.wake >= 24) return
      const now = new Date(), date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
      const day = saved.days.find(d => d.date === date)
      if (!day || !['title', 'late', 'body'].every(k => typeof day[k] === 'string' && day[k]) || !(day.until === null || Number.isFinite(day.until)) || !Number.isInteger(day.badge) || day.badge < 0) return
      try {
        if (self.navigator?.setAppBadge) {
          if (day.badge) await self.navigator.setAppBadge(day.badge)
          else if (self.navigator.clearAppBadge) await self.navigator.clearAppBadge()
          else await self.navigator.setAppBadge(0)
        }
      } catch { /* A badge is optional. */ }
      if (now.getHours() >= 18 || await (await cache.match(key('last-shown')))?.text() === date) return
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      if (!windows.some(c => c.url.startsWith(scope) && c.visibilityState === 'visible')) {
        await self.registration.showNotification(day.until !== null && +now >= day.until ? day.late : day.title, {
          body: day.body, tag: 'guru-morning', silent: now.getHours() + now.getMinutes() / 60 < saved.wake,
          icon: key('pwa-192x192.png'), badge: key('badge-96x96.png'), data: { url: key('#/today') },
        })
      }
      await cache.put(key('last-shown'), new Response(date))
    } catch { /* An absent or damaged cache means no note. */ }
  })
  event.waitUntil(morningWork)
})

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
