// One data interface for the screens. Today everything comes from the
// LocalAdapter (the built-in engine and this browser's storage). When a
// tester enters a GURU server address in Me, the RemoteAdapter reads the
// same shapes from the server's app endpoints instead.
//
// Envelope from the server:
//   { ok: true, data, meta }  or  { ok: false, error: { code, message, retry, field, details } }
import type { AppData, Fact, Goal, InboxItem, Person, Window } from '../types'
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

export interface GuruApi {
  readonly kind: 'local' | 'remote'
  today(): Promise<Envelope<TodayView>>
  plan(horizon: PlanView['horizon']): Promise<Envelope<PlanView>>
  people(): Promise<Envelope<{ people: Person[]; facts: Record<string, Fact[]> }>>
  me(): Promise<Envelope<MeView>>
  goals(): Promise<Envelope<Goal[]>>
  addGoal(goal: Pick<Goal, 'horizon' | 'title' | 'target_date'>): Promise<Envelope<Goal[]>>
  requestCode(email: string): Promise<Envelope<{ sent: boolean }>>
  verifyCode(email: string, code: string): Promise<Envelope<{ token: string }>>
}

function ok<T>(data: T, meta?: Record<string, unknown>): Envelope<T> {
  return { ok: true, data, meta: { source: 'local', ...meta } }
}
function fail<T>(code: string, message: string, extra: Partial<ApiError> = {}): Envelope<T> {
  return { ok: false, error: { code, message, retry: false, ...extra } }
}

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
    return fail<{ sent: boolean }>('no_server', 'Email sign-in needs a GURU server. Add its address first.')
  }

  async verifyCode() {
    return fail<{ token: string }>('no_server', 'Email sign-in needs a GURU server. Add its address first.')
  }
}

/** Talks to a live GURU server. Only used once the tester enters its address. */
export class RemoteAdapter implements GuruApi {
  readonly kind = 'remote' as const
  constructor(
    private baseUrl: string,
    private token?: string,
  ) {}

  private async call<T>(path: string, init: RequestInit = {}): Promise<Envelope<T>> {
    const url = `${this.baseUrl.replace(/\/+$/, '')}${path}`
    try {
      const res = await fetch(url, {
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
      return fail('bad_response', `The server answered in a way GURU does not understand (${res.status}).`, { retry: res.status >= 500 })
    } catch {
      return fail('unreachable', 'Could not reach the GURU server. Check the address and your connection.', { retry: true })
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
    return this.call<Goal[]>('/app/goals', { method: 'POST', body: JSON.stringify(goal) })
  }
  // Email-code sign-in. The server side of these two is still to be built.
  requestCode(email: string) {
    return this.call<{ sent: boolean }>('/app/auth/email-code', { method: 'POST', body: JSON.stringify({ email }) })
  }
  verifyCode(email: string, code: string) {
    return this.call<{ token: string }>('/app/auth/verify', { method: 'POST', body: JSON.stringify({ email, code }) })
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
