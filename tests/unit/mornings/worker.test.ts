import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'
const code = readFileSync(new URL('../../../public/push-sw.js', import.meta.url), 'utf8')
const scope = 'https://example.test/guru/'
function worker() {
  const handlers: Record<string, (event: any) => void> = {}, entries = new Map<string, string>(), clients: any[] = []
  let clock = new Date('2027-01-07T06:00:00-08:00')
  class Clock extends Date { constructor() { super(+clock) } }
  const notification = vi.fn(async () => {}), openWindow = vi.fn(async () => {}), setAppBadge = vi.fn(async () => {}), clearAppBadge = vi.fn(async () => {})
  const cache = { match: async (key: string) => entries.has(key) ? new Response(entries.get(key)) : undefined, put: async (key: string, r: Response) => { entries.set(key, await r.text()) } }
  runInNewContext(code, { self: { addEventListener: (type: string, f: any) => { handlers[type] = f }, registration: { scope, showNotification: notification }, navigator: { setAppBadge, clearAppBadge }, clients: { matchAll: async () => clients, openWindow } }, caches: { has: async () => entries.size > 0, open: async () => cache }, Date: Clock, URL, Response })
  const days = [{ date: '2027-01-07', title: 'Strong day, best 3 to 4:20 pm', late: 'Strong day', until: +new Date('2027-01-07T16:20:00-08:00'), body: 'Finish the draft.', badge: 2 }]
  entries.set(scope + 'mornings', JSON.stringify({ wake: 7, days }))
  return { entries, clients, notification, openWindow, setAppBadge, days, clock: (time: string) => { clock = new Date(time) }, async send(type = 'periodicsync', more = {}) { const jobs: Promise<void>[] = []; handlers[type]({ tag: 'guru-mornings', waitUntil: (p: Promise<void>) => jobs.push(p), ...more }); await Promise.all(jobs) } }
}
it('delivers once by local date, silently before waking, then uses the late title after the best hour', async () => {
  const previous = process.env.TZ; process.env.TZ = 'America/Los_Angeles'
  try {
    const w = worker(); await Promise.all([w.send(), w.send()])
    expect(w.notification).toHaveBeenCalledTimes(1)
    expect(w.notification.mock.calls[0]).toMatchObject(['Strong day, best 3 to 4:20 pm', { silent: true, tag: 'guru-morning', body: 'Finish the draft.' }])
    w.entries.delete(scope + 'last-shown'); w.clock('2027-01-07T17:00:00-08:00'); await w.send()
    expect(w.notification.mock.calls[1]).toMatchObject(['Strong day', { silent: false }])
    w.entries.delete(scope + 'last-shown'); w.clock('2027-01-07T18:00:00-08:00'); await w.send()
    expect(w.notification).toHaveBeenCalledTimes(2); expect(w.setAppBadge).toHaveBeenCalledWith(2)
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})
it('counts foreground visits as shown and leaves empty, stale and damaged caches alone', async () => {
  const w = worker(); w.clients.push({ url: scope, visibilityState: 'visible' }); await w.send()
  expect(w.notification).not.toHaveBeenCalled(); expect(w.entries.get(scope + 'last-shown')).toBe('2027-01-07')
  w.clients.length = 0; await w.send(); expect(w.notification).not.toHaveBeenCalled()
  for (const contents of ['', '{broken', '{}', JSON.stringify({ wake: 7, days: [{ date: '2027-01-07', title: null }] })]) {
    w.entries.set(scope + 'mornings', contents); w.entries.delete(scope + 'last-shown'); await w.send()
  }
  w.entries.clear(); await w.send(); expect(w.notification).not.toHaveBeenCalled()
})
it('opens Today on a morning tap and keeps existing push delivery and click safety', async () => {
  const w = worker(), close = vi.fn()
  await w.send('notificationclick', { notification: { close, data: { url: scope + '#/today' } } })
  expect(w.openWindow).toHaveBeenCalledWith(scope + '#/today'); expect(close).toHaveBeenCalled()
  await w.send('push', { data: { json: () => ({ title: 'From the server', body: 'A short note', tag: 'server' }) } })
  expect(w.notification).toHaveBeenCalledWith('From the server', expect.objectContaining({ body: 'A short note', tag: 'server' }))
  await w.send('notificationclick', { notification: { close, data: { url: 'https://elsewhere.test' } } })
  expect(w.openWindow).toHaveBeenLastCalledWith(scope)
})
