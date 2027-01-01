// One data interface for the screens. Today everything comes from the
// LocalAdapter (the built-in engine and this browser's storage). When a
// tester enters a GURU server address in Me, the RemoteAdapter reads the
// same shapes from the server's app endpoints instead.
//
// Envelope from the server's /app/* endpoints:
//   { ok: true, data, meta }  or  { ok: false, error: { code, message, retry, field, details } }
// Email-code sign-in goes to the server's PocketBase (/pb/api/...), which
// answers in its own plain JSON. The RemoteAdapter wraps those answers into
// the same Envelope so the screens only ever see one shape.
import type { AppData, Fact, Goal, InboxItem, Person, Settings, Window } from '../types'
import { point, signOf } from '../engine/astro'
import { isoDate } from '../engine/dates'
import { addGoal } from '../engine/goals'
import { refreshInbox } from '../engine/inbox'
import { herePlace, myChart } from '../engine/profile'
import { personFacts } from '../engine/synastry'
import { dayWindows, lifeChapters, readDay, readWeek, readYear } from '../engine/timing'

export interface ApiError {
  code: string
  message: string
  retry?: boolean
  field?: string
  details?: unknown
}

export type Envelope<T> = { ok: true; data: T; meta?: Record<string, unknown> } | { ok: false; error: ApiError }

export interface TodayView {
  date: string
  score: number | null
  windows: Window[]
  inbox: InboxItem[]
}

export interface PlanView {
  horizon: 'week' | 'month' | 'year' | 'life'
  items: unknown[]
}

export interface MeView {
  name: string
  facts: Fact[]
}

export type CalendarSource = 'goal' | 'good_time' | 'prep'

export interface CalendarAdded {
  added: boolean
  event_id: string
  calendar: string
  ics_event_url: string
}

export interface CalendarFeed {
  enabled: boolean
  /** Only present the one time the link is made; the server never shows it again. */
  shown_once?: boolean
  feed_url: string | null
}

/** What the browser hands back from pushManager.subscribe(), as plain JSON. */
export interface PushSubscriptionPayload {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

export interface PushStatus {
  vapid_public_key: string
  subscribed: boolean
  devices: number
}

export interface PushDevices {
  subscribed: boolean
  devices: number
}

export interface PushTestResult {
  sent?: number
  failed?: number
}

export interface GuruApi {
  readonly kind: 'local' | 'remote'
  today(): Promise<Envelope<TodayView>>
  plan(horizon: PlanView['horizon']): Promise<Envelope<PlanView>>
  people(): Promise<Envelope<{ people: Person[]; facts: Record<string, Fact[]> }>>
  me(): Promise<Envelope<MeView>>
  goals(): Promise<Envelope<Goal[]>>
  addGoal(goal: Pick<Goal, 'horizon' | 'title' | 'target_date'>): Promise<Envelope<Goal[]>>
  requestCode(email: string): Promise<Envelope<{ otpId: string; sent: boolean }>>
  verifyCode(otpId: string, code: string): Promise<Envelope<{ token: string; email?: string }>>
  addToCalendar(source: CalendarSource, ref: string): Promise<Envelope<CalendarAdded>>
  setCalendarFeed(enable: boolean, rotate?: boolean): Promise<Envelope<CalendarFeed>>
  pushStatus(): Promise<Envelope<PushStatus>>
  pushSubscribe(subscription: PushSubscriptionPayload, label?: string): Promise<Envelope<PushDevices>>
  pushUnsubscribe(endpoint: string): Promise<Envelope<PushDevices>>
  pushTest(): Promise<Envelope<PushTestResult>>
  /** A short-lived pass for live server chat, sent as X-App-Passport. */
  chatPassport(): Promise<Envelope<{ access_token: string }>>
}

function ok<T>(data: T, meta?: Record<string, unknown>): Envelope<T> {
  return { ok: true, data, meta: { source: 'local', ...meta } }
}
function fail<T>(code: string, message: string, extra: Partial<ApiError> = {}): Envelope<T> {
  return { ok: false, error: { code, message, retry: false, ...extra } }
}

const NO_SERVER = 'This needs a live GURU server. Connect one in Me first.'
const UNREACHABLE = 'Could not reach the GURU server. Check the address and your connection.'
/** A computer that is switched off answers nothing at all, and a browser would wait minutes for it. */
const WAIT_MS = 20_000

export class LocalAdapter implements GuruApi {
  readonly kind = 'local' as const
  constructor(private read: () => AppData) {}

  async today(): Promise<Envelope<TodayView>> {
    const data = this.read()
    const chart = myChart(data.profile)
    const now = new Date()
    const inbox = [...refreshInbox(data, now), ...data.inbox]
    if (!chart) return ok({ date: isoDate(now), score: null, windows: [], inbox })
    const w = dayWindows(chart, now, herePlace(data.profile), data.settings.readingStyle)
    return ok({
      date: isoDate(now),
      score: readDay(chart, now).score,
      windows: [w.best, w.careful].filter((x): x is Window => Boolean(x)),
      inbox,
    })
  }

  async plan(horizon: PlanView['horizon']): Promise<Envelope<PlanView>> {
    const data = this.read()
    const chart = myChart(data.profile)
    const b = data.profile.birth
    if (!chart || !b) return fail('needs_birthday', 'Add your birthday in Me to see your plan.', { field: 'birth.date' })
    const now = new Date()
    const items =
      horizon === 'week'
        ? readWeek(chart, now, herePlace(data.profile), data.settings.readingStyle)
        : horizon === 'year'
          ? readYear(chart, b.date, now).months
          : horizon === 'life'
            ? lifeChapters(b.date, now)
            : []
    return ok({ horizon, items })
  }

  async people() {
    const data = this.read()
    const facts: Record<string, Fact[]> = {}
    for (const p of data.people) facts[p.id] = personFacts(p)
    return ok({ people: data.people, facts })
  }

  async me(): Promise<Envelope<MeView>> {
    const data = this.read()
    const chart = myChart(data.profile)
    const facts: Fact[] = []
    if (chart) {
      const sun = point(chart, 'Sun')!
      const moon = point(chart, 'Moon')!
      const asc = point(chart, 'Ascendant')
      facts.push({ label: 'Sun sign', value: signOf(sun.lon).name, tier: sun.tier })
      facts.push({ label: 'Moon sign', value: signOf(moon.lon).name, tier: moon.tier })
      facts.push(
        asc
          ? { label: 'Rising sign', value: signOf(asc.lon).name, tier: asc.tier }
          : { label: 'Rising sign', value: 'Needs your birth time', tier: 'not_public' },
      )
    }
    return ok({ name: data.profile.name, facts })
  }

  async goals() {
    return ok(this.read().goals)
  }

  async addGoal(goal: Pick<Goal, 'horizon' | 'title' | 'target_date'>) {
    try {
      return ok(addGoal(this.read().goals, goal.horizon, goal.title, goal.target_date))
    } catch (e) {
      return fail<Goal[]>('goal_limit', (e as Error).message, { field: 'horizon' })
    }
  }

  async requestCode() {
    return fail<{ otpId: string; sent: boolean }>('no_server', 'Email sign-in needs a GURU server. Add its address first.')
  }

  async verifyCode() {
    return fail<{ token: string; email?: string }>('no_server', 'Email sign-in needs a GURU server. Add its address first.')
  }

  // Calendar feed, phone alerts and server chat only exist on a live server.
  async addToCalendar() {
    return fail<CalendarAdded>('no_server', NO_SERVER)
  }
  async setCalendarFeed() {
    return fail<CalendarFeed>('no_server', NO_SERVER)
  }
  async pushStatus() {
    return fail<PushStatus>('no_server', NO_SERVER)
  }
  async pushSubscribe() {
    return fail<PushDevices>('no_server', NO_SERVER)
  }
  async pushUnsubscribe() {
    return fail<PushDevices>('no_server', NO_SERVER)
  }
  async pushTest() {
    return fail<PushTestResult>('no_server', NO_SERVER)
  }
  async chatPassport() {
    return fail<{ access_token: string }>('no_server', NO_SERVER)
  }
}

/** Plain-English wording for a PocketBase error, by step and HTTP status. */
function pbFail<T>(step: 'request' | 'verify', status: number): Envelope<T> {
  const retry = status === 429 || status >= 500
  if (status === 429) return fail('rate_limited', 'Too many tries. Wait a few minutes, then try again.', { retry })
  if (status === 404) return fail('no_email_codes', 'This server does not offer email codes.')
  if (step === 'verify' && status === 400) return fail('bad_code', 'That code did not match, or it has run out (codes last 5 minutes). Ask for a new one.')
  if (step === 'request' && status === 400) return fail('bad_email', 'The server could not send a code to that email. Check the address.', { field: 'email' })
  if (status >= 500) return fail('server_error', 'The GURU server had a problem. Try again in a moment.', { retry })
  return fail('bad_response', `The server answered in a way GURU does not understand (${status}).`)
}

/** Talks to a live GURU server. Only used once the tester enters its address. */
export class RemoteAdapter implements GuruApi {
  readonly kind = 'remote' as const
  constructor(
    private baseUrl: string,
    private token?: string,
  ) {}

  private url(path: string): string {
    return `${this.baseUrl.replace(/\/+$/, '')}${path}`
  }

  /** An /app/* call. Sends the sign-in token as a Bearer header. */
  private async call<T>(path: string, init: RequestInit = {}): Promise<Envelope<T>> {
    try {
      const res = await fetch(this.url(path), {
        signal: AbortSignal.timeout(WAIT_MS),
        ...init,
        headers: {
          accept: 'application/json',
          ...(init.body ? { 'content-type': 'application/json' } : {}),
          ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
          ...(init.headers ?? {}),
        },
      })
      const body = (await res.json().catch(() => null)) as Envelope<T> | null
      if (body && typeof body === 'object' && 'ok' in body) return body
      if (res.status === 401) return fail('unauthorized', 'Your sign-in to the GURU server has run out. Sign in again in Me.')
      return fail('bad_response', `The server answered in a way GURU does not understand (${res.status}).`, { retry: res.status >= 500 })
    } catch {
      return fail('unreachable', UNREACHABLE, { retry: true })
    }
  }

  private post<T>(path: string, body: unknown) {
    return this.call<T>(path, { method: 'POST', body: JSON.stringify(body) })
  }

  /** A PocketBase call: raw JSON in and out, no token. The body is kept only on a 2xx answer. */
  private async pb(path: string, body: unknown): Promise<{ status: number; json: Record<string, unknown> | null } | null> {
    try {
      const res = await fetch(this.url(path), {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(WAIT_MS),
      })
      const json = res.ok ? ((await res.json().catch(() => null)) as Record<string, unknown> | null) : null
      return { status: res.status, json }
    } catch {
      return null
    }
  }

  today() {
    return this.call<TodayView>('/app/today')
  }
  plan(horizon: PlanView['horizon']) {
    return this.call<PlanView>(`/app/plan?horizon=${horizon}`)
  }
  people() {
    return this.call<{ people: Person[]; facts: Record<string, Fact[]> }>('/app/people')
  }
  me() {
    return this.call<MeView>('/app/me')
  }
  goals() {
    return this.call<Goal[]>('/app/goals')
  }
  addGoal(goal: Pick<Goal, 'horizon' | 'title' | 'target_date'>) {
    return this.post<Goal[]>('/app/goals', goal)
  }

  // Email-code (one-time password) sign-in through PocketBase.
  async requestCode(email: string): Promise<Envelope<{ otpId: string; sent: boolean }>> {
    const r = await this.pb('/pb/api/collections/users/request-otp', { email })
    if (!r) return fail('unreachable', UNREACHABLE, { retry: true })
    if (r.status < 200 || r.status >= 300) return pbFail('request', r.status)
    const otpId = r.json?.otpId
    if (typeof otpId !== 'string' || !otpId) return fail('bad_response', 'The server did not send back a code request GURU can use.')
    return ok({ otpId, sent: true }, { source: 'server' })
  }

  async verifyCode(otpId: string, code: string): Promise<Envelope<{ token: string; email?: string }>> {
    const r = await this.pb('/pb/api/collections/users/auth-with-otp', { otpId, password: code })
    if (!r) return fail('unreachable', UNREACHABLE, { retry: true })
    if (r.status < 200 || r.status >= 300) return pbFail('verify', r.status)
    const token = r.json?.token
    if (typeof token !== 'string' || !token) return fail('bad_response', 'The server did not send back a sign-in GURU can use.')
    const email = (r.json?.record as { email?: unknown } | undefined)?.email
    return ok({ token, email: typeof email === 'string' ? email : undefined }, { source: 'server' })
  }

  // Calendar: one event written to the tester's Guru Cosmic Timing calendar.
  addToCalendar(source: CalendarSource, ref: string) {
    return this.post<CalendarAdded>('/app/today', { action: 'add_to_calendar', source, ref })
  }
  // Private .ics feed link. The link is shown once, so it is never kept.
  setCalendarFeed(enable: boolean, rotate?: boolean) {
    return this.post<CalendarFeed>('/app/me', { action: 'calendar_feed', enable, ...(rotate ? { rotate: true } : {}) })
  }

  // Web Push phone alerts.
  pushStatus() {
    return this.call<PushStatus>('/app/push')
  }
  pushSubscribe(subscription: PushSubscriptionPayload, label?: string) {
    return this.post<PushDevices>('/app/push', { action: 'subscribe', subscription, label })
  }
  pushUnsubscribe(endpoint: string) {
    return this.post<PushDevices>('/app/push', { action: 'unsubscribe', endpoint })
  }
  pushTest() {
    return this.post<PushTestResult>('/app/push', { action: 'test' })
  }

  chatPassport() {
    return this.call<{ access_token: string }>('/app/chat/passport')
  }
}

/** The header live server chat sends with the access_token from chatPassport(). */
export function passportHeaders(accessToken: string): Record<string, string> {
  return { 'X-App-Passport': accessToken }
}

/** Joins a link from the server (often a path) onto the server address. */
export function resolveServerUrl(baseUrl: string, link: string): string {
  try {
    return new URL(link, baseUrl).href
  } catch {
    return link
  }
}

export function isValidServerUrl(u: string): boolean {
  try {
    const url = new URL(u)
    return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
  } catch {
    return false
  }
}

export function makeApi(read: () => AppData): GuruApi {
  const s = read().settings
  return s.serverUrl && isValidServerUrl(s.serverUrl) ? new RemoteAdapter(s.serverUrl, s.serverToken) : new LocalAdapter(read)
}

/** The live server adapter, only when there is an address and the tester is signed in. Otherwise null: local mode. */
export function signedInRemote(s: Pick<Settings, 'serverUrl' | 'serverToken'>): RemoteAdapter | null {
  return s.serverUrl && s.serverToken && isValidServerUrl(s.serverUrl) ? new RemoteAdapter(s.serverUrl, s.serverToken) : null
}
