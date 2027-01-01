// Notes from a GURU server (Web Push). The server holds the sending key;
// this file only asks the browser for permission, subscribes this device and
// hands the result to the live server through the adapter.
import type { GuruApi, PushDevices, PushSubscriptionPayload, Envelope } from './apiAdapter'

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/** The server's public key arrives as URL-safe base64; the browser wants raw bytes. */
export function urlBase64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

/** Keeps only the three pieces the server needs; throws if the browser left one out. */
export function toPayload(json: { endpoint?: string; keys?: Record<string, string> }): PushSubscriptionPayload {
  const { endpoint, keys } = json
  if (!endpoint || !keys?.p256dh || !keys?.auth) throw new Error('This browser did not give GURU a complete address for its notes.')
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }
}

/** A short name for this device, kept by the server next to its address. */
export function deviceLabel(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): string {
  const os = /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Device'
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser'
  return `${browser} on ${os}`
}

export async function thisDeviceSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

type Result = { ok: true; data: PushDevices } | { ok: false; message: string }

/** Turns the server's notes on for this device. Every failure comes back as a plain sentence. */
export async function enablePush(api: GuruApi): Promise<Result> {
  if (!pushSupported()) return { ok: false, message: 'This browser cannot show notes from a server.' }
  const status = await api.pushStatus()
  if (!status.ok) return { ok: false, message: status.error.message }
  if (!status.data.vapid_public_key) return { ok: false, message: 'Your server is not set up to send notes yet.' }
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return { ok: false, message: 'Your browser blocks notes from GURU. Allow them in its settings, then try again.' }
  let sub: PushSubscription
  try {
    const reg = await navigator.serviceWorker.ready
    sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToBytes(status.data.vapid_public_key) }))
  } catch {
    return { ok: false, message: 'Your browser could not turn on notes from GURU. Open GURU from your home screen and try again.' }
  }
  let payload: PushSubscriptionPayload
  try {
    payload = toPayload(sub.toJSON())
  } catch (e) {
    await sub.unsubscribe().catch(() => false)
    return { ok: false, message: (e as Error).message }
  }
  const r: Envelope<PushDevices> = await api.pushSubscribe(payload, deviceLabel())
  if (!r.ok) {
    // Do not leave a device the server does not know about.
    await sub.unsubscribe().catch(() => false)
    return { ok: false, message: r.error.message }
  }
  return { ok: true, data: r.data }
}

/** Turns the server's notes off for this device only. The device ends them first, so none arrives any more even when the server cannot be
 *  reached: it drops an address that has ended the next time it sends. */
export async function disablePush(api: GuruApi): Promise<Result> {
  const sub = await thisDeviceSubscription()
  if (!sub) return { ok: true, data: { subscribed: false, devices: 0 } }
  const endpoint = sub.endpoint
  await sub.unsubscribe().catch(() => false)
  const r = await api.pushUnsubscribe(endpoint)
  return r.ok ? { ok: true, data: r.data } : { ok: false, message: r.error.message }
}
