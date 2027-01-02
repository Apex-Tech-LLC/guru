import type { AppData, Person, Purpose, Settings } from '../types'
import { addDays, isoDate, parseIsoDate, startOfDay } from '../engine/dates'
import { findDates } from '../engine/finddate'
import { framingFor } from '../engine/framing'
import { certainChart, personChart } from '../engine/synastry'
import { hourSpan } from '../engine/tide'
import { hoursOf, hourRead } from './day'
import { atHour, readerOf, type HourKind } from './shared'

export interface Time { start: Date; end: Date; kind: HourKind; level: number }
export interface Taken { start: Date; end: Date }
export const takenTimes = (data: AppData): Taken[] => data.meetings.filter(m => !m.cancelled)
  .map(m => ({ start: new Date(m.start), end: new Date(Date.parse(m.start) + m.minutes * 60000) }))

/** Keep one useful stretch, with a stable choice when the two sides are equal. */
export function freePart<T extends Taken>(data: AppData, time: T, now: Date): T | null {
  const start = new Date(Math.max(+time.start, +now)), end = time.end
  let cursor = start, best: Taken | null = null
  const keep = (a: Date, b: Date) => { if (+b - +a >= 1800000 && (!best || +b - +a > +best.end - +best.start)) best = { start: a, end: b } }
  for (const busy of takenTimes(data).filter(t => t.start < end && t.end > start).sort((a, b) => +a.start - +b.start)) {
    keep(cursor, new Date(Math.min(+end, +busy.start)))
    cursor = new Date(Math.max(+cursor, +busy.end))
  }
  keep(cursor, end)
  return best ? { ...time, ...(best as Taken) } : null
}

export function goodTimes(data: AppData, day: Date, now: Date, within?: [number, number]): Time[] {
  const limits = within && hourSpan(within).map(h => atHour(day, h))
  const cut = <T extends Taken>(w: T): T => limits ? { ...w, start: new Date(Math.max(+w.start, +limits[0])), end: new Date(Math.min(+w.end, +limits[1])) } : w
  return hoursOf(data, day, now).windows.filter(w => w.kind !== 'careful' && w.end > now)
    .flatMap(w => { const free = freePart(data, cut(w), now); return free ? [free] : [] })
    .sort((a, b) => Number(b.kind === 'best') - Number(a.kind === 'best') || b.level - a.level || +a.start - +b.start)
    .map(({ start, end, kind, level }) => ({ start, end, kind, level }))
}

/** The days on which people from work can be met. Without fixed work days Monday to Friday stand in. */
export const workWeek = (settings: Settings): number[] => settings.workdays.length ? settings.workdays : [1, 2, 3, 4, 5]

export function hoursFor(data: AppData, purpose?: Purpose, person?: Person): [number, number] | undefined {
  if (person) return framingFor(person.role) === 'workplace' ? data.settings.workHours : undefined
  return purpose && ['ask', 'hard-talk', 'first-meeting', 'sign', 'launch'].includes(purpose) ? [8, 20] : undefined
}

export function hourOf(data: AppData, start: Date, minutes: number, now: Date) {
  const end = new Date(+start + minutes * 60000), [from, to] = hourSpan(data.settings.waking)
  const wakingDay = to > 24 && start.getHours() + start.getMinutes() / 60 < to - 24 ? addDays(start, -1) : start
  const awake = start >= atHour(wakingDay, from) && start < atHour(wakingDay, to)
  const finish = awake ? new Date(Math.min(+end, +atHour(wakingDay, to))) : end
  const busy = takenTimes(data).filter(t => t.end > start && t.start < finish).sort((a, b) => +a.start - +b.start)
  const freeUntil = busy.length ? new Date(Math.max(+start, Math.min(+end, +busy[0].start))) : end
  const readKind = awake ? hourRead(data, start, finish, 'work')?.kind ?? null : null
  // A short good window still describes its starting moment when a longer requested hour dilutes its overlap.
  const starting = readKind === 'even' ? hoursOf(data, start, now).windows.find(w => w.start <= start && w.end > start) : undefined
  return { kind: starting?.kind ?? readKind, end: finish,
    taken: busy.length > 0 && +freeUntil - +start < 1800000, best: goodTimes(data, startOfDay(start), now)[0] ?? null }
}

export function rankedDays(data: AppData, ask: { purpose?: Purpose; personId?: string; from: Date; days: number }, now: Date) {
  const r = readerOf(data, now), person = data.people.find(p => p.id === ask.personId), raw = person && personChart(person)
  if (!r.chart) return []
  const other = raw ? certainChart(raw, person!.birth!) : null, work = person && framingFor(person.role) === 'workplace'
  return Array.from({ length: Math.max(0, Math.floor(ask.days)) }, (_, i) => addDays(startOfDay(ask.from), i))
    .filter(day => isoDate(day) >= isoDate(now) && (!work || data.settings.workdays.includes(day.getDay())))
    .flatMap(day => {
      const pick = findDates({ chart: r.chart!, purpose: ask.purpose, from: day, days: 1, count: 1,
        tune: r.tuneFor(addDays(now, 2)), person: other ? { chart: other, place: person?.lives } : undefined })[0]
      if (!pick) return []
      const within: [number, number] | undefined = person && !work ? data.settings.workdays.includes(day.getDay()) ? [18, 21] : [9, 21] : hoursFor(data, ask.purpose, person)
      return [{ ...pick, day: parseIsoDate(pick.date), time: goodTimes(data, day, now, within)[0] ?? null }]
    }).sort((a, b) => b.fit - a.fit || a.date.localeCompare(b.date))
}
