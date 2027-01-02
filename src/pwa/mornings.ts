import { useSyncExternalStore } from 'react'
import type { AppData } from '../types'
import { getData, getStorage, subscribeData, subscribeStorage, useApp } from '../state/store'
import { isStandalone } from '../lib/device'
import { addDays, isoDate, startOfDay } from '../engine/dates'
import { readNow } from '../lib/now'
import { signedInRemote } from '../services/apiAdapter'
import { disablePush, enablePush, pushSupported, thisDeviceSubscription } from '../services/push'

export type MorningWay = 'push' | 'browser' | 'calendar'
interface PeriodicSync { getTags(): Promise<string[]>; register(tag: string, options: { minInterval: number }): Promise<void>; unregister(tag: string): Promise<void> }
type Registration = ServiceWorkerRegistration & { periodicSync?: PeriodicSync }
export interface CachedMorning { date: string; title: string; late: string; until: number | null; body: string; badge: number }
const tag = 'guru-mornings'
let state = { periodic: 'prompt' as PermissionState, notification: 'default' as NotificationPermission, subscribed: false }
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
const snapshot = () => state
let refreshing: Promise<void> | undefined, running: Promise<void> | undefined, scheduled = false, started = false, epoch = 0, requested = false, switching = false
let dirty = true, lastData: AppData | undefined
/** What the saved mornings were made from: the same data on the same day gives the same fourteen */
let written: { data: AppData; day: string } | null = null
/** What decides whether and how mornings come. Only a change of these has to reach the browser at once; any other change waits until GURU is left */
let wanted = ''
const wantedOf = ({ settings }: AppData) => JSON.stringify([settings.morning.on, settings.serverUrl, settings.serverToken])
const watched = new Map<string, PermissionStatus>()
const permission = (): NotificationPermission => typeof Notification === 'undefined' ? 'default' : Notification.permission
const periodicAvailable = () => typeof window !== 'undefined' && typeof Notification !== 'undefined' && isStandalone() && typeof ServiceWorkerRegistration !== 'undefined' && 'periodicSync' in ServiceWorkerRegistration.prototype
function wayOf(data: AppData): MorningWay {
  if (signedInRemote(data.settings) && pushSupported()) return 'push'
  return periodicAvailable() && state.periodic === 'granted' ? 'browser' : 'calendar'
}
export function useMorningWay(): MorningWay { const data = useApp(); useSyncExternalStore(subscribe, snapshot, snapshot); return wayOf(data) }
export function useMorningsOn(): boolean {
  const data = useApp(), status = useSyncExternalStore(subscribe, snapshot, snapshot), way = wayOf(data)
  return data.settings.morning.on && (way === 'push' ? status.subscribed : way === 'browser' && status.notification === 'granted')
}
export function morningsBlocked(): boolean {
  const way = useMorningWay(), status = useSyncExternalStore(subscribe, snapshot, snapshot)
  return way !== 'calendar' && status.notification === 'denied'
}
export function refreshMornings(): Promise<void> {
  if (refreshing) return refreshing
  refreshing = (async () => {
    let periodic: PermissionState = 'prompt', subscribed = false
    if (typeof navigator !== 'undefined' && navigator.permissions) {
      for (const name of ['periodic-background-sync', 'notifications']) {
        if (name === 'periodic-background-sync' && !periodicAvailable()) continue
        try {
          const status = await navigator.permissions.query({ name: name as PermissionName })
          if (name === 'periodic-background-sync') periodic = status.state
          if (watched.get(name) !== status) {
            watched.set(name, status)
            status.onchange = () => { void refreshMornings().then(schedule) }
          }
        } catch { /* This browser does not know this permission. */ }
      }
    }
    try { subscribed = !!await thisDeviceSubscription() } catch { /* No subscription on this device. */ }
    const next = { periodic, notification: permission(), subscribed }
    if (JSON.stringify(next) !== JSON.stringify(state)) { state = next; listeners.forEach(listener => listener()) }
  })().finally(() => { refreshing = undefined })
  return refreshing
}
async function registration(): Promise<Registration | undefined> {
  if (typeof navigator === 'undefined' || !navigator.serviceWorker) return
  return navigator.serviceWorker.getRegistration()
}
function cacheKey(reg: Registration, name: string): string { return new URL(name, reg.scope).href }
export function dueToday(data: AppData, now: Date): number {
  const day = isoDate(now)
  const due = (list: { doneAt?: string; due?: string }[]) => list.filter(f => !f.doneAt && f.due === day).length
  return data.people.filter(p => !p.sample).reduce((n, p) => n + due(p.followUps), due(data.reminders))
}
async function badge(count: number): Promise<void> {
  if (typeof navigator === 'undefined') return
  const nav = navigator as Navigator & { setAppBadge?(count: number): Promise<void>; clearAppBadge?(): Promise<void> }
  try { if (nav.setAppBadge) { if (count) await nav.setAppBadge(count); else if (nav.clearAppBadge) await nav.clearAppBadge(); else await nav.setAppBadge(0) } } catch { /* Badges are optional. */ }
}
async function dropSaved(): Promise<void> { written = null; await caches.delete(tag) }
async function markShown(now: Date): Promise<void> {
  const generation = epoch
  if (typeof caches === 'undefined') return
  try {
    const reg = await registration()
    if (!reg || !await caches.has(tag) || generation !== epoch) return
    const cache = await caches.open(tag)
    await cache.put(cacheKey(reg, 'last-shown'), new Response(isoDate(now)))
    if (generation !== epoch) await dropSaved()
  } catch { /* An unavailable cache never prevents opening GURU. */ }
}
export async function saveMornings(data: AppData, now: Date): Promise<void> {
  const generation = epoch
  if (typeof caches === 'undefined') return
  if (!data.profile.birth?.date || data.profile.sampleBirth) { await dropSaved(); return }
  if (written?.data === data && written.day === isoDate(now)) return
  const reg = await registration()
  if (!reg) return
  const [{ dayReading }, { morningTitle }] = await Promise.all([import('../reading/day'), import('../services/thirtyDays')])
  const first = startOfDay(now), days: CachedMorning[] = []
  for (let i = 0; i < 14; i++) {
    const at = addDays(first, i), day = dayReading(data, at, now), best = day.windows.find(w => w.kind === 'best')
    days.push({ date: day.date, title: morningTitle(day), late: morningTitle(day, true), until: best ? +best.end : null, body: day.say, badge: dueToday(data, at) })
  }
  if (generation !== epoch) return
  const cache = await caches.open(tag)
  await cache.put(cacheKey(reg, 'mornings'), new Response(JSON.stringify({ wake: data.settings.waking[0], days })))
  written = { data, day: isoDate(now) }
  if (generation !== epoch) await dropSaved()
}
async function clearLocal(allNotes = false): Promise<void> {
  try { const reg = await registration(); await reg?.periodicSync?.unregister(tag).catch(() => {}); for (const note of await reg?.getNotifications(allNotes ? undefined : { tag: 'guru-morning' }) ?? []) note.close() } catch { /* Also works before a worker is installed. */ }
  try { if (typeof caches !== 'undefined') await dropSaved() } catch { /* Nothing saved here. */ }
}
async function endSubscription(): Promise<void> {
  try {
    const api = signedInRemote(getData().settings)
    if (api) await disablePush(api)
    else await (await thisDeviceSubscription())?.unsubscribe()
  } catch { /* The local subscription can end while the server is offline. */ }
}
export async function turnOnMornings(): Promise<{ ok: true } | { ok: false; why: 'denied' | 'failed'; message?: string }> {
  try {
    if (typeof Notification === 'undefined') return { ok: false, why: 'failed' }
    // Safari needs this call in the original tap, before any asynchronous work.
    const asked = Notification.requestPermission()
    switching = true
    const allowed = await asked
    if (allowed !== 'granted') { await refreshMornings(); return { ok: false, why: allowed === 'denied' ? 'denied' : 'failed' } }
    await refreshMornings()
    if (running) await running
    const data = getData(), way = wayOf(data)
    if (way === 'push') {
      await clearLocal()
      const result = await enablePush(signedInRemote(data.settings)!)
      await refreshMornings()
      return result.ok ? { ok: true } : { ok: false, why: 'failed', message: result.message }
    }
    if (way !== 'browser') return { ok: false, why: 'failed' }
    const reg = await registration()
    if (!reg?.periodicSync) return { ok: false, why: 'failed' }
    await reg.periodicSync.register(tag, { minInterval: 12 * 60 * 60 * 1000 })
    await saveMornings(data, readNow()); await markShown(readNow())
    return { ok: true }
  } catch { return { ok: false, why: 'failed' } } finally { switching = false }
}
export async function turnOffMornings(): Promise<void> {
  epoch++; switching = true
  try { if (running) await running; await clearLocal(true); await endSubscription(); await refreshMornings() } finally { switching = false }
}
const settled = (data: AppData) => { lastData = data; dirty = getData() !== data }
/** One idempotent reconciliation for start, changed settings, return and Undo. */
export function reconcileMornings(): Promise<void> {
  if (switching) return Promise.resolve()
  if (running) { requested = true; return running }
  running = (async () => {
    if (getStorage().read !== 'ok') return
    await refreshMornings()
    const data = getData(), now = readNow(), way = wayOf(data)
    await badge(dueToday(data, now))
    if (!data.settings.morning.on || permission() !== 'granted' || way === 'calendar') { await clearLocal(true); await endSubscription(); settled(data); return }
    if (way === 'push') {
      await clearLocal()
      if (!state.subscribed) { await enablePush(signedInRemote(data.settings)!); await refreshMornings() }
    } else {
      if (state.subscribed) { await endSubscription(); await refreshMornings() }
      const reg = await registration()
      if (!reg?.periodicSync) return
      if (!(await reg.periodicSync.getTags()).includes(tag)) await reg.periodicSync.register(tag, { minInterval: 12 * 60 * 60 * 1000 })
      await saveMornings(data, now)
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') await markShown(now)
    }
    settled(data)
  })().catch(() => { /* A background capability never blocks the page. */ }).finally(() => { running = undefined; if (requested) { requested = false; schedule() } })
  return running
}
function schedule(): void {
  if (scheduled || typeof window === 'undefined') return
  scheduled = true
  const run = () => { scheduled = false; void reconcileMornings() }
  // A hidden page may never get an idle moment
  if (document.visibilityState !== 'hidden' && 'requestIdleCallback' in window) window.requestIdleCallback(run)
  else setTimeout(run, 0)
}
export function startMornings(): void {
  if (started || typeof window === 'undefined') return
  started = true; wanted = wantedOf(getData())
  const foreground = () => { if (getStorage().read !== 'ok') return; void markShown(readNow()); void refreshMornings().then(schedule) }
  window.addEventListener('pageshow', foreground)
  window.addEventListener('focus', foreground)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') foreground()
    else if (dirty) void reconcileMornings()
  })
  subscribeData(() => {
    const data = getData(), next = wantedOf(data)
    dirty = data !== lastData
    void badge(dueToday(data, readNow()))
    if (next !== wanted) { wanted = next; schedule() }
  })
  // This one speaks after every save; only saved data that can be read again matters here
  let read = getStorage().read
  subscribeStorage(() => { const before = read; read = getStorage().read; if (read === 'ok' && before !== 'ok') schedule() })
  foreground()
}
export async function forgetMornings(): Promise<void> {
  epoch++; switching = true
  try { if (running) await running; await clearLocal(true); await endSubscription(); await badge(0) } finally { switching = false }
}
