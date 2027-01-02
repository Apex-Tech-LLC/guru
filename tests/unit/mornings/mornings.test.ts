import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import sam from '../../../docs/leaf/prototype/user.json'
import { MemoryStorage } from '../data/helpers'

let m: typeof import('../../../src/pwa/mornings'), s: typeof import('../../../src/state/store'), push: typeof import('../../../src/services/push')
let notification: { permission: NotificationPermission; requestPermission: ReturnType<typeof vi.fn> }, reg: any, entries: Map<string, string>, idle: (() => void)[]
const status = { state: 'granted', onchange: null as null | (() => void) }
const now = new Date('2027-01-07T14:08:00-08:00'), base = 'https://example.test/guru/'
beforeEach(async () => {
  vi.resetModules(); vi.useFakeTimers(); vi.setSystemTime(now); vi.stubEnv('TZ', 'America/Los_Angeles')
  entries = new Map(); idle = []
  const cache = { put: vi.fn(async (key: string, response: Response) => { entries.set(key, await response.text()) }), match: vi.fn(async (key: string) => entries.has(key) ? new Response(entries.get(key)) : undefined) }
  vi.stubGlobal('caches', { open: vi.fn(async () => cache), has: vi.fn(async () => entries.size > 0), delete: vi.fn(async () => { entries.clear(); return true }) })
  reg = { scope: base, periodicSync: { register: vi.fn(async () => {}), unregister: vi.fn(async () => {}), getTags: vi.fn(async () => []) }, getNotifications: vi.fn(async () => [{ close: vi.fn() }]) }
  class Registration {}
  Object.defineProperty(Registration.prototype, 'periodicSync', { value: {} })
  vi.stubGlobal('ServiceWorkerRegistration', Registration)
  notification = { permission: 'granted', requestPermission: vi.fn(async () => notification.permission) }
  vi.stubGlobal('Notification', notification)
  const win = new EventTarget() as EventTarget & Record<string, unknown>
  Object.assign(win, { Notification: notification, requestIdleCallback: (f: () => void) => { idle.push(f) }, matchMedia: () => ({ matches: true }) })
  vi.stubGlobal('window', win)
  const doc = new EventTarget(); Object.assign(doc, { visibilityState: 'visible' }); vi.stubGlobal('document', doc)
  status.state = 'granted'
  vi.stubGlobal('navigator', { standalone: true, userAgent: 'Chrome', platform: 'Linux', serviceWorker: { getRegistration: vi.fn(async () => reg) }, permissions: { query: vi.fn(async () => status) }, setAppBadge: vi.fn(async () => {}), clearAppBadge: vi.fn(async () => {}) })
  vi.stubGlobal('localStorage', new MemoryStorage())
  s = await import('../../../src/state/store'); s.replaceData(s.normalise(structuredClone(sam)))
  push = await import('../../../src/services/push')
  vi.spyOn(push, 'thisDeviceSubscription').mockResolvedValue(null)
  vi.spyOn(push, 'enablePush').mockResolvedValue({ ok: true, data: { subscribed: true, devices: 1 } })
  vi.spyOn(push, 'disablePush').mockResolvedValue()
  m = await import('../../../src/pwa/mornings')
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })
it('caches fourteen complete local mornings with a late title, best-hour end and only today’s real badge', async () => {
  const data = s.getData(), person = data.people.find(p => p.followUps.some(f => !f.doneAt))!
  person.followUps.push({ id: 'today', text: 'Do this', due: '2027-01-07', createdAt: now.toISOString() })
  data.people.push({ ...structuredClone(person), id: 'sample', sample: true })
  await m.saveMornings(data, now)
  const saved = JSON.parse(entries.get(base + 'mornings')!)
  expect(saved.wake).toBe(7); expect(saved.days).toHaveLength(14)
  expect(saved.days[0]).toMatchObject({ date: '2027-01-07', late: 'Strong day', badge: 1 })
  expect(saved.days[0].title).toContain(', best ')
  expect(saved.days[0].until).toBeGreaterThan(+new Date('2027-01-07T07:00:00-08:00'))
  expect(saved.days[0].body).toBeTruthy()
  expect(JSON.stringify(saved)).not.toContain(person.name)
  expect(m.dueToday(data, now)).toBe(1)
  data.reminders.push({ id: 'own', text: 'Call the bank', due: '2027-01-07', createdAt: now.toISOString() }, { id: 'own-done', text: 'Done', due: '2027-01-07', doneAt: now.toISOString(), createdAt: now.toISOString() }, { id: 'own-late', text: 'Late', due: '2027-01-06', createdAt: now.toISOString() })
  expect(m.dueToday(data, now)).toBe(2)
  data.profile.sampleBirth = true; await m.saveMornings(data, now); expect(entries.size).toBe(0)
  delete data.profile.birth; await m.saveMornings(data, now); expect(entries.size).toBe(0)
})
it('asks permission inside the tap and distinguishes denied, dismissed, registration and server failures', async () => {
  const asking = m.turnOnMornings(); expect(notification.requestPermission).toHaveBeenCalledTimes(1)
  expect(await asking).toEqual({ ok: true })
  expect(reg.periodicSync.register).toHaveBeenCalledWith('guru-mornings', { minInterval: 43200000 })
  for (const permission of ['denied', 'default'] as const) {
    notification.permission = permission
    expect(await m.turnOnMornings()).toEqual({ ok: false, why: permission === 'denied' ? 'denied' : 'failed' })
  }
  notification.permission = 'granted'; reg.periodicSync.register.mockRejectedValueOnce(new Error('unavailable'))
  expect(await m.turnOnMornings()).toEqual({ ok: false, why: 'failed' })
  Object.assign(window, { PushManager: {} })
  s.commit(d => { d.settings.serverUrl = 'https://example.test'; d.settings.serverToken = 'test-token' })
  vi.mocked(push.enablePush).mockResolvedValueOnce({ ok: false, message: 'The server could not subscribe this device.' })
  expect(await m.turnOnMornings()).toEqual({ ok: false, why: 'failed', message: 'The server could not subscribe this device.' })
})
it('reconciles both ways, serially, including restored settings after erase and a revoked permission', async () => {
  s.commit(d => { d.settings.morning.on = true })
  const a = m.reconcileMornings(), b = m.reconcileMornings(); expect(a).toBe(b); await a
  expect(entries.has(base + 'mornings')).toBe(true)
  expect(entries.get(base + 'last-shown')).toBe('2027-01-07')
  const saved = structuredClone(s.getData())
  await m.forgetMornings(); s.replaceData(s.emptyData()); await m.reconcileMornings()
  expect(entries.size).toBe(0)
  s.replaceData(saved); await m.reconcileMornings(); expect(entries.size).toBe(2)
  notification.permission = 'denied'; await m.reconcileMornings(); expect(entries.size).toBe(0)
  expect(reg.periodicSync.unregister).toHaveBeenCalledWith('guru-mornings')
  notification.permission = 'granted'; Object.assign(window, { PushManager: {} })
  s.commit(d => { d.settings.serverUrl = 'https://example.test'; d.settings.serverToken = 'test-token' })
  await m.reconcileMornings(); expect(push.enablePush).toHaveBeenCalled(); expect(entries.size).toBe(0)
  const sub = { unsubscribe: vi.fn(async () => true) } as unknown as PushSubscription
  vi.mocked(push.thisDeviceSubscription).mockResolvedValue(sub)
  s.commit(d => { delete d.settings.serverUrl; delete d.settings.serverToken })
  await m.reconcileMornings(); expect(sub.unsubscribe).toHaveBeenCalled(); expect(entries.size).toBe(2)
  await m.turnOffMornings(); expect(entries.size).toBe(0)
})
it('works the fourteen mornings out once for the same data and day', async () => {
  const { put } = await caches.open('guru-mornings'), times = () => vi.mocked(put).mock.calls.filter(([key]) => key === base + 'mornings').length
  await m.saveMornings(s.getData(), now); await m.saveMornings(s.getData(), now); expect(times()).toBe(1)
  await m.saveMornings(s.getData(), new Date('2027-01-08T08:00:00-08:00')); expect(times()).toBe(2)
  s.commit(d => { d.settings.waking = [6, 22] }); await m.saveMornings(s.getData(), now); expect(times()).toBe(3)
  await m.forgetMornings(); expect(entries.size).toBe(0)
  await m.saveMornings(s.getData(), now); expect(times()).toBe(4)
})
it('asks the browser again only for the switch or the server, and saves any other change when GURU is left', async () => {
  const leave = () => { Object.assign(document, { visibilityState: 'hidden' }); document.dispatchEvent(new Event('visibilitychange')) }
  const badgeToday = () => JSON.parse(entries.get(base + 'mornings')!).days[0].badge
  s.commit(d => { d.settings.morning.on = true }); m.startMornings()
  await vi.waitFor(() => expect(idle).toHaveLength(1)); idle.shift()!()
  await vi.waitFor(() => expect(entries.get(base + 'last-shown')).toBe('2027-01-07'))
  expect(badgeToday()).toBe(0)
  s.commit(d => { d.people.find(p => !p.sample)!.followUps.push({ id: 'due', text: 'Call back', due: '2027-01-07', createdAt: now.toISOString() }) })
  expect(idle).toHaveLength(0); expect(badgeToday()).toBe(0)
  leave(); await vi.waitFor(() => expect(badgeToday()).toBe(1))
  const registered = reg.periodicSync.getTags.mock.calls.length
  leave(); await Promise.resolve(); expect(reg.periodicSync.getTags.mock.calls.length).toBe(registered)
  Object.assign(document, { visibilityState: 'visible' })
  s.commit(d => { d.settings.morning.on = false }); expect(idle).toHaveLength(1)
})
it('refreshes capabilities at foreground and writes no cache while saved data is unreadable', async () => {
  status.state = 'prompt'; await m.refreshMornings()
  expect(navigator.permissions.query).toHaveBeenCalledWith({ name: 'periodic-background-sync' })
  m.startMornings(); await m.refreshMornings()
  status.state = 'granted'; window.dispatchEvent(new Event('focus')); await m.refreshMornings()
  expect(idle.length).toBe(1)
  s.commit(d => { d.settings.morning.on = true }); await m.reconcileMornings()
  const before = new Map(entries), registrations = reg.periodicSync.register.mock.calls.length
  localStorage.setItem(s.DATA_KEY, '{broken'); window.dispatchEvent(Object.assign(new Event('storage'), { key: s.DATA_KEY }))
  expect(s.getStorage().read).toBe('unreadable')
  await m.reconcileMornings()
  expect(entries).toEqual(before); expect(reg.periodicSync.register.mock.calls.length).toBe(registrations)
  expect(localStorage.getItem(s.DATA_KEY)).toBe('{broken')
})
it('forgets safely in Node where no worker, cache, notification or badge exists', async () => {
  vi.unstubAllGlobals()
  await expect(m.forgetMornings()).resolves.toBeUndefined()
})

it('reactively reports calendar until permission arrives, then browser or the subscribed server device', async () => {
  const { createElement } = await import('react'), { renderToString } = await import('react-dom/server')
  const view = () => renderToString(createElement(() => `${m.useMorningWay()}/${m.useMorningsOn()}/${m.morningsBlocked()}`))
  expect(view()).toBe('calendar/false/false')
  await m.refreshMornings(); expect(view()).toBe('browser/false/false')
  s.commit(d => { d.settings.morning.on = true }); expect(view()).toBe('browser/true/false')
  notification.permission = 'denied'; await m.refreshMornings(); expect(view()).toBe('browser/false/true')
  notification.permission = 'granted'; Object.assign(window, { PushManager: {} })
  s.commit(d => { d.settings.serverUrl = 'https://example.test'; d.settings.serverToken = 'test-token' })
  await m.refreshMornings(); expect(view()).toBe('push/false/false')
  vi.mocked(push.thisDeviceSubscription).mockResolvedValue({} as PushSubscription)
  await m.refreshMornings(); expect(view()).toBe('push/true/false')
  status.state = 'prompt'; delete (window as any).PushManager
  await m.refreshMornings(); expect(view()).toBe('calendar/false/false')
})
