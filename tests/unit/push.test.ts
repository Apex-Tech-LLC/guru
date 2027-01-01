import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GuruApi } from '../../src/services/apiAdapter'
import { cleanCode } from '../../src/services/signInCode'
import { deviceLabel, disablePush, toPayload, urlBase64ToBytes } from '../../src/services/push'

describe('notes from a server', () => {
  it('turns URL-safe base64 into bytes', () => {
    // "-_" are the URL-safe forms of "+/"; no padding is given.
    expect(Array.from(urlBase64ToBytes('-_8'))).toEqual([251, 255])
    expect(Array.from(urlBase64ToBytes('AQID'))).toEqual([1, 2, 3])
  })

  it('keeps just the endpoint and keys, and refuses an incomplete subscription', () => {
    expect(toPayload({ endpoint: 'https://push.test/e', keys: { p256dh: 'p', auth: 'a', extra: 'x' } })).toEqual({
      endpoint: 'https://push.test/e',
      keys: { p256dh: 'p', auth: 'a' },
    })
    expect(() => toPayload({ endpoint: 'https://push.test/e', keys: { p256dh: 'p' } })).toThrow(/complete/)
    expect(() => toPayload({})).toThrow()
  })

  it('names the device in a few words', () => {
    expect(deviceLabel('Mozilla/5.0 (Linux; Android 14) AppleWebKit Chrome/120 Mobile Safari/537')).toBe('Chrome on Android')
    expect(deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit Version/17 Mobile Safari/604')).toBe('Safari on iPhone')
    expect(deviceLabel('')).toBe('Browser on Device')
  })
})

describe('turning the notes of a server off', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('ends them on this device first, also when the server cannot be reached', async () => {
    const order: string[] = []
    const sub = { endpoint: 'https://push.test/e', unsubscribe: async () => order.push('this device') > 0 }
    vi.stubGlobal('window', { PushManager: class {}, Notification: class {} })
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => ({ pushManager: { getSubscription: async () => sub } }) } })
    const api = {
      pushUnsubscribe: async (endpoint: string) => {
        order.push(endpoint)
        return { ok: false, error: { code: 'unreachable', message: 'No answer.' } }
      },
    } as unknown as GuruApi
    expect(await disablePush(api)).toEqual({ ok: false, message: 'No answer.' })
    expect(order).toEqual(['this device', 'https://push.test/e'])
  })
})

describe('one-time code entry', () => {
  it('keeps digits only and at most eight of them', () => {
    expect(cleanCode('123 456')).toBe('123456')
    expect(cleanCode('12-34-56-78-90')).toBe('12345678')
    expect(cleanCode('abc')).toBe('')
  })
})
