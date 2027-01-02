import { datePicks } from '../../reading/plan'
import { bounds } from './agenda'
import { exactShared } from './good'
import type { AppData, ChatPick } from '../../types'
import { addDays, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { certainChart, personChart } from '../../engine/synastry'
import type { SharedWindow } from '../../engine/together'
import { dayReading, hoursOf } from '../../reading/day'
import { shared } from '../../reading/people'
import { dayNumber, readerOf } from '../../reading/shared'
import { goodTimes, hourOf, rankedDays, takenTimes, workWeek } from '../../reading/times'
import type { Understood } from '../types'
import { daysOf, inPart } from './days'
import { offerHours, ownHours, pickOf, isWork, missingPerson } from './shared'

export interface Match extends SharedWindow { slow: boolean; touchesSlow: boolean }
let searches = new WeakMap<AppData, Map<string, Match[]>>()
export const beginSearch = (): void => { searches = new WeakMap() }
export const strongest = <T extends SharedWindow>(times: T[]): T[] => [...times].sort((a, b) => b.level - a.level || +a.start - +b.start)

export const goodForBoth = (w: Match): boolean => w.mine >= 50 && w.theirs >= 50 && !w.slow
const fullHour = (w: SharedWindow) => +w.end - +w.start >= 3600000

/** Keep the strongest of each day before comparing days with the five-point allowance. */
export function dailyBest(times: Match[]): Match[] {
  const seen = new Set<string>()
  return strongest(times.filter(goodForBoth)).filter(w => {
    const date = isoDate(w.start)
    if (seen.has(date)) return false
    seen.add(date)
    return true
  })
}

export function chooseDays(times: Match[], next = false): Match[] {
  const days = dailyBest(times), top = days[0]?.level ?? 0
  const first = days.filter(w => next || w.level >= top - 5).sort((a, b) => +a.start - +b.start)[0]
  if (!first) return []
  return [first, ...days.filter(w => w !== first).slice(0, 2).sort((a, b) => +a.start - +b.start)]
}

/** Prefer a full ordinary hour outside slow stretches, then progressively shorter ones. */
export function ordinaryTime(times: Match[]): Match | undefined {
  for (const minutes of [60, 50, 40, 30]) {
    const time = strongest(times.filter(w => !w.touchesSlow && +w.end - +w.start >= minutes * 60000))[0]
    if (time) return time
  }
  return strongest(times.filter(fullHour))[0] ?? strongest(times)[0]
}

/** All free candidates survive until a particular question chooses among them. */
export function sharedSearch(u: Understood, data: AppData, now: Date, from?: Date, days?: number): Match[] {
  const person = u.people.length === 1 && data.people.find(p => p.id === u.people[0]), raw = person && personChart(person)
  if (!person || !raw) return []
  const start = from ?? (u.when ? new Date(Math.max(+now, +startOfDay(parseIsoDate(u.when.from)))) : now)
  const count = days ?? (u.when ? dayNumber(parseIsoDate(u.when.to)) - dayNumber(start) + 1 : 8)
  const allowed = u.when ? new Set(daysOf(u.when).map(isoDate)) : null
  const r = readerOf(data, now), hours = offerHours(u, data, person), activity = !!ownHours(u, data)
  const chart = certainChart(raw, person.birth!), taken = takenTimes(data)
  let saved = searches.get(data)
  if (!saved) { saved = new Map(); searches.set(data, saved) }
  const times: Match[] = []
  for (let i = 0;i < count;i++) {
    const boundary = i ? startOfDay(addDays(start, i)) : start
    const key = JSON.stringify([person.id, +now, +boundary, hours, activity])
    let daily = saved.get(key)
    if (!daily) {
      const slow = hoursOf(data, boundary, now).windows.filter(w => w.kind === 'careful')
      const windows = shared(person, chart, r, boundary, 1, taken, Infinity, hours, activity, slow)
      daily = windows.map(w => {
        const beginsSlow = slow.some(s => s.start <= w.start && s.end > w.start)
        const overlap = slow.some(s => Math.min(+s.end, +w.end) - Math.max(+s.start, +w.start) >= (+w.end - +w.start) / 2)
        return { ...w, slow: beginsSlow || overlap, touchesSlow: slow.some(s => s.start < w.end && s.end > w.start) }
      })
      saved.set(key, daily)
    }
    times.push(...daily)
  }
  return times.filter(w => (!allowed || allowed.has(isoDate(w.start))) && inPart(w, u.when?.part))
}

export const sharedPick = (w: SharedWindow, good = true): ChatPick =>
  pickOf({ ...w, kind: good ? 'good' : 'even' }, good ? 'Good for both of you' : undefined)

export function sharedChoices(times: Match[], next = false): ChatPick[] {
  const good = chooseDays(times, next)
  if (good.length) return good.map(w => sharedPick(w))
  const even = ordinaryTime(times)
  return even ? [sharedPick(even, false)] : []
}

/** The first day from `from` on with a time that is good for both. `from` counts as a whole day. */
export function nextShared(u: Understood, data: AppData, now: Date, from: Date): ChatPick[] {
  const clean = { ...u, when: undefined }, start = new Date(Math.max(+now, +startOfDay(from)))
  const good = chooseDays(sharedSearch(clean, data, now, start, 8), true)
  if (good.length) return good.map(w => sharedPick(w))
  const later = sharedSearch(clean, data, now, startOfDay(addDays(start, 8)), 6)
  return chooseDays(later, true).map(w => sharedPick(w))
}

export function ownPicks(u: Understood, data: AppData, now: Date): ChatPick[] {
  if (u.when && u.when.to < isoDate(now)) return []
  const p = u.people.length === 1 ? data.people.find(p => p.id === u.people[0]) : undefined
  const workPerson = data.people.find(p => u.people.includes(p.id) && isWork(p))
  const within = offerHours(u, data, p ?? workPerson)
  const first = u.when ? new Date(Math.max(+startOfDay(now), +bounds(u.when).start)) : startOfDay(now)
  const count = u.when ? dayNumber(parseIsoDate(u.when.to)) - dayNumber(first) + 1 : 14
  if (u.when && u.when.from === u.when.to && u.unit !== 'day') {
    return goodTimes(data, first, now, within).filter(w => inPart(w, u.when?.part)).slice(0, 3).map(w => pickOf(w))
  }
  const ranked = !!u.when || u.unit === 'day' || !!u.purpose && ['sign', 'launch', 'travel', 'start', 'first-meeting'].includes(u.purpose)
  if (ranked) {
    const ask = { purpose: u.purpose, personId: p?.id, from: first, days: count, hours: within, work: !!workPerson }
    const rows = count <= 7 || u.when?.kind === 'weekend'
      ? rankedDays(data, ask, now).map(d => ({ date: d.date, fit: d.fit, window: d.time, quality: d.index.quality }))
      : datePicks(data, ask, now).map(d => ({ ...d, quality: dayReading(data, parseIsoDate(d.date), now).quality }))
    const allowed = u.when ? new Set(daysOf(u.when).map(isoDate)) : undefined
    const timed = rows.filter(d => d.window && (!allowed || allowed.has(d.date)))
    // A slow day never stands beside better ones, but it stands there when no other day has a time.
    const better = timed.filter(d => d.quality !== 'slow')
    return (better.length ? better : timed).slice(0, 3).map(d => pickOf({
      ...d.window!,
      level: d.fit,
      kind: hoursOf(data, parseIsoDate(d.date), now).windows.find(w => w.start <= d.window!.start && w.end >= d.window!.end)?.kind ?? 'good'
    }))
  }
  const picks: ChatPick[] = []
  for (let i = 0; i < count && picks.length < 3; i++) {
    const day = addDays(first, i)
    if (u.people.some(id => data.people.some(p => p.id === id && isWork(p))) && !workWeek(data.settings).includes(day.getDay())) continue
    const w = goodTimes(data, day, now, within)[0]
    if (w) picks.push(pickOf(w))
  }
  return picks
}

export function nextOwn(u: Understood, data: AppData, now: Date, from: Date): ChatPick[] {
  const p = u.people.length === 1 ? data.people.find(p => p.id === u.people[0]) : undefined
  const workPerson = data.people.find(p => u.people.includes(p.id) && isWork(p))
  const within = offerHours({ ...u, when: undefined }, data, p ?? workPerson)
  for (let i = 0; i < 14; i++) {
    const day = addDays(startOfDay(from), i)
    if (workPerson && !workWeek(data.settings).includes(day.getDay())) continue
    const time = goodTimes(data, day, now, within)[0]
    if (time) return [pickOf(time)]
  }
  return []
}
export function offeredGood(u: Understood, data: AppData, now: Date, at: string, minutes: number): boolean {
  if (minutes >= 1440 || at.length === 10) return false
  const start = new Date(at)
  if (u.people.length === 1 && !missingPerson(u, data).text) return exactShared(u, data, now, start, minutes)
  const kind = hourOf(data, start, minutes, now).kind
  return kind === 'best' || kind === 'good'
}

export function remaining(u: Understood, data: AppData, now: Date, span: Understood['when']): ChatPick[] {
  const old = u.offered ?? [], dates = new Set(old.map(o => isoDate(new Date(o.at))))
  const rejected = u.of === 'good-time' && u.when && u.when.from === u.when.to && !u.when.at
    && dayReading(data, parseIsoDate(u.when.from), now).quality === 'slow'
    && !old.some(o => isoDate(new Date(o.at)) === u.when!.from && offeredGood(u, data, now, o.at, o.minutes)) ? u.when.from : null
  const free = (p: ChatPick) => !old.some(o => u.unit === 'day' ? isoDate(new Date(o.at)) === p.date
    : p.start && p.end && Date.parse(o.at) < Date.parse(p.end) && Date.parse(o.at) + o.minutes * 60000 > Date.parse(p.start))
  const clean = { ...u, intent: 'best-time' as const, when: span }
  let picks: ChatPick[]
  if (u.people.length === 1 && !missingPerson(u, data).text) {
    picks = strongest(sharedSearch(clean, data, now).filter(goodForBoth)).map(w => sharedPick(w)).filter(free)
  } else {
    const person = u.people.length === 1 ? data.people.find(p => p.id === u.people[0]) : undefined
    const workPerson = data.people.find(p => u.people.includes(p.id) && isWork(p))
    const hours = offerHours(u, data, person ?? workPerson), allowed = new Set(daysOf(span!).map(isoDate))
    const ranked = rankedDays(data, {
      purpose: u.purpose, personId: person?.id, from: parseIsoDate(span!.from),
      days: dayNumber(parseIsoDate(span!.to)) - dayNumber(parseIsoDate(span!.from)) + 1, hours, work: !!workPerson
    }, now)
    picks = ranked.filter(d => allowed.has(d.date) && (u.unit !== 'day' || d.index.quality !== 'slow'))
      .flatMap(d => d.times.map(w => pickOf(w))).filter(free)
  }
  return picks.filter(p => p.date !== rejected).sort((a, b) => Number(dates.has(a.date)) - Number(dates.has(b.date)))
}
