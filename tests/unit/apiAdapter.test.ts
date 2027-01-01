import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LocalAdapter, RemoteAdapter, passportHeaders, resolveServerUrl, signedInRemote } from '../../src/services/apiAdapter'
import { emptyData } from '../../src/state/store'

const BASE = 'https://guru.test'
const TOKEN = 'test-token'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown }
let calls: Call[]
let reply: () => Response | Promise<Response>

beforeEach(() => {
  calls = []
  reply = () => json({ ok: true, data: {} })
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({
        url,
        method: init.method ?? 'GET',
        headers: Object.fromEntries(Object.entries((init.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v])),
        body: init.body ? JSON.parse(init.body as string) : undefined,
      })
      return reply()
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

describe('email-code sign-in (PocketBase)', () => {
  it('requests a code and wraps the PocketBase answer', async () => {
    reply = () => json({ otpId: 'otp123' })
    const r = await new RemoteAdapter(BASE).requestCode('a@b.co')
    expect(r).toMatchObject({ ok: true, data: { otpId: 'otp123', sent: true } })
    expect(calls[0]).toMatchObject({ url: `${BASE}/pb/api/collections/users/request-otp`, method: 'POST', body: { email: 'a@b.co' } })
    expect(calls[0].headers.authorization).toBeUndefined()
  })

  it('tolerates a trailing slash on the server address', async () => {
    reply = () => json({ otpId: 'x' })
    await new RemoteAdapter(`${BASE}/`).requestCode('a@b.co')
    expect(calls[0].url).toBe(`${BASE}/pb/api/collections/users/request-otp`)
  })

  it('explains a failed code request in plain English', async () => {
    reply = () => json({ status: 400, message: 'x' }, 400)
    const bad = await new RemoteAdapter(BASE).requestCode('nope')
    expect(bad).toMatchObject({ ok: false, error: { code: 'bad_email' } })
    reply = () => json({}, 429)
    const limited = await new RemoteAdapter(BASE).requestCode('a@b.co')
    expect(limited).toMatchObject({ ok: false, error: { code: 'rate_limited', retry: true } })
    reply = () => json({}, 404)
    expect(await new RemoteAdapter(BASE).requestCode('a@b.co')).toMatchObject({ ok: false, error: { code: 'no_email_codes' } })
  })

  it('rejects a 2xx answer with no otpId', async () => {
    reply = () => json({})
    expect(await new RemoteAdapter(BASE).requestCode('a@b.co')).toMatchObject({ ok: false, error: { code: 'bad_response' } })
  })

  it('verifies a code with otpId and password, and returns token and email', async () => {
    reply = () => json({ token: 'jwt.abc', record: { email: 'a@b.co', id: 'r1' } })
    const r = await new RemoteAdapter(BASE).verifyCode('otp123', '12345678')
    expect(r).toMatchObject({ ok: true, data: { token: 'jwt.abc', email: 'a@b.co' } })
    expect(calls[0]).toMatchObject({ url: `${BASE}/pb/api/collections/users/auth-with-otp`, method: 'POST', body: { otpId: 'otp123', password: '12345678' } })
  })

  it('works when PocketBase leaves the record out', async () => {
    reply = () => json({ token: 'jwt.abc' })
    const r = await new RemoteAdapter(BASE).verifyCode('otp123', '123456')
    expect(r).toMatchObject({ ok: true, data: { token: 'jwt.abc' } })
    if (r.ok) expect(r.data.email).toBeUndefined()
  })

  it('says a wrong or expired code did not match', async () => {
    reply = () => json({ status: 400, message: 'Failed to authenticate.' }, 400)
    const r = await new RemoteAdapter(BASE).verifyCode('otp123', '000000')
    expect(r).toMatchObject({ ok: false, error: { code: 'bad_code' } })
    if (!r.ok) expect(r.error.message).toMatch(/did not match/)
  })

  it('reports an unreachable server', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('network'))))
    expect(await new RemoteAdapter(BASE).requestCode('a@b.co')).toMatchObject({ ok: false, error: { code: 'unreachable', retry: true } })
    expect(await new RemoteAdapter(BASE).verifyCode('o', '123456')).toMatchObject({ ok: false, error: { code: 'unreachable' } })
  })
})

describe('Authorization header', () => {
  it('sends the Bearer token on every /app/ call', async () => {
    const api = new RemoteAdapter(BASE, TOKEN)
    await api.today()
    await api.plan('week')
    await api.people()
    await api.me()
    await api.goals()
    await api.addToCalendar('goal', 'g1')
    await api.setCalendarFeed(true)
    await api.pushStatus()
    await api.pushSubscribe({ endpoint: 'https://push.test/e', keys: { p256dh: 'p', auth: 'a' } })
    await api.pushUnsubscribe('https://push.test/e')
    await api.pushTest()
    await api.chatPassport()
    expect(calls).toHaveLength(12)
    for (const c of calls) {
      expect(c.url).toContain(`${BASE}/app/`)
      expect(c.headers.authorization).toBe(`Bearer ${TOKEN}`)
    }
  })

  it('sends no Authorization header when signed out', async () => {
    await new RemoteAdapter(BASE).today()
    expect(calls[0].headers.authorization).toBeUndefined()
  })

  it('turns an expired sign-in into a plain message', async () => {
    reply = () => json({ message: 'nope' }, 401)
    expect(await new RemoteAdapter(BASE, TOKEN).today()).toMatchObject({ ok: false, error: { code: 'unauthorized' } })
  })
})

describe('calendar', () => {
  it('adds an item to the calendar through /app/today', async () => {
    const added = { added: true, event_id: 'ev1', calendar: 'Guru Cosmic Timing', ics_event_url: '/app/ics/ev1' }
    reply = () => json({ ok: true, data: added })
    const r = await new RemoteAdapter(BASE, TOKEN).addToCalendar('good_time', '2026-11-29T09:00:00Z')
    expect(r).toEqual({ ok: true, data: added })
    expect(calls[0]).toMatchObject({ url: `${BASE}/app/today`, method: 'POST', body: { action: 'add_to_calendar', source: 'good_time', ref: '2026-11-29T09:00:00Z' } })
  })

  it('passes a server error through untouched', async () => {
    reply = () => json({ ok: false, error: { code: 'not_found', message: 'No such goal.' } }, 404)
    expect(await new RemoteAdapter(BASE, TOKEN).addToCalendar('goal', 'nope')).toMatchObject({ ok: false, error: { code: 'not_found', message: 'No such goal.' } })
  })

  it('turns the private feed on, without rotate', async () => {
    reply = () => json({ ok: true, data: { enabled: true, shown_once: true, feed_url: 'https://guru.test/feed/abc.ics' } })
    const r = await new RemoteAdapter(BASE, TOKEN).setCalendarFeed(true)
    expect(r).toMatchObject({ ok: true, data: { enabled: true, feed_url: 'https://guru.test/feed/abc.ics' } })
    expect(calls[0]).toMatchObject({ url: `${BASE}/app/me`, method: 'POST', body: { action: 'calendar_feed', enable: true } })
    expect(calls[0].body).not.toHaveProperty('rotate')
  })

  it('rotates and turns off the feed', async () => {
    const api = new RemoteAdapter(BASE, TOKEN)
    await api.setCalendarFeed(true, true)
    await api.setCalendarFeed(false)
    expect(calls[0].body).toEqual({ action: 'calendar_feed', enable: true, rotate: true })
    expect(calls[1].body).toEqual({ action: 'calendar_feed', enable: false })
  })
})

describe('phone alerts', () => {
  const sub = { endpoint: 'https://push.test/e', keys: { p256dh: 'pk', auth: 'ak' } }

  it('reads the push status with GET', async () => {
    reply = () => json({ ok: true, data: { vapid_public_key: 'BKEY', subscribed: false, devices: 0 } })
    const r = await new RemoteAdapter(BASE, TOKEN).pushStatus()
    expect(r).toMatchObject({ ok: true, data: { vapid_public_key: 'BKEY', devices: 0 } })
    expect(calls[0]).toMatchObject({ url: `${BASE}/app/push`, method: 'GET' })
  })

  it('subscribes, unsubscribes and tests', async () => {
    const api = new RemoteAdapter(BASE, TOKEN)
    await api.pushSubscribe(sub, 'Chrome on Android')
    await api.pushUnsubscribe(sub.endpoint)
    await api.pushTest()
    expect(calls.map((c) => [c.url, c.method])).toEqual([
      [`${BASE}/app/push`, 'POST'],
      [`${BASE}/app/push`, 'POST'],
      [`${BASE}/app/push`, 'POST'],
    ])
    expect(calls[0].body).toEqual({ action: 'subscribe', subscription: sub, label: 'Chrome on Android' })
    expect(calls[1].body).toEqual({ action: 'unsubscribe', endpoint: sub.endpoint })
    expect(calls[2].body).toEqual({ action: 'test' })
  })
})

describe('chat passport', () => {
  it('fetches the passport with GET and builds the header', async () => {
    reply = () => json({ ok: true, data: { access_token: 'pass' } })
    const r = await new RemoteAdapter(BASE, TOKEN).chatPassport()
    expect(r).toMatchObject({ ok: true, data: { access_token: 'pass' } })
    expect(calls[0]).toMatchObject({ url: `${BASE}/app/chat/passport`, method: 'GET' })
    expect(passportHeaders('pass')).toEqual({ 'X-App-Passport': 'pass' })
  })
})

describe('local mode stays offline', () => {
  it('never calls the network for the server-only features', async () => {
    const api = new LocalAdapter(() => emptyData())
    const results = await Promise.all([
      api.requestCode(),
      api.verifyCode(),
      api.addToCalendar(),
      api.setCalendarFeed(),
      api.pushStatus(),
      api.pushSubscribe(),
      api.pushUnsubscribe(),
      api.pushTest(),
      api.chatPassport(),
    ])
    for (const r of results) expect(r).toMatchObject({ ok: false, error: { code: 'no_server' } })
    expect(calls).toHaveLength(0)
  })

  it('only gives a live adapter when there is an address and a token', () => {
    expect(signedInRemote({})).toBeNull()
    expect(signedInRemote({ serverUrl: BASE })).toBeNull()
    expect(signedInRemote({ serverToken: TOKEN })).toBeNull()
    expect(signedInRemote({ serverUrl: 'http://example.com', serverToken: TOKEN })).toBeNull()
    expect(signedInRemote({ serverUrl: BASE, serverToken: TOKEN })).toBeInstanceOf(RemoteAdapter)
  })
})

describe('a server that does not answer', () => {
  it('is given up after a while instead of waiting for minutes', async () => {
    const limit = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort())
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      init.signal?.throwIfAborted()
      return json({ ok: true, data: {} })
    })
    expect(await new RemoteAdapter(BASE, TOKEN).me()).toMatchObject({ ok: false, error: { code: 'unreachable' } })
    expect(await new RemoteAdapter(BASE).requestCode('a@b.co')).toMatchObject({ ok: false, error: { code: 'unreachable' } })
    expect(limit).toHaveBeenCalledTimes(2)
    limit.mockRestore()
  })
})

describe('resolveServerUrl', () => {
  it('joins a path onto the server and keeps a full link', () => {
    expect(resolveServerUrl(BASE, '/app/ics/ev1')).toBe(`${BASE}/app/ics/ev1`)
    expect(resolveServerUrl(BASE, 'https://other.test/x.ics')).toBe('https://other.test/x.ics')
  })
})
