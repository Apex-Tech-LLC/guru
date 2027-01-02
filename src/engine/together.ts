import type { NatalChart } from './astro'
import { addDays, isoDate } from './dates'
import { clockAtPlace, type LatLon } from './sky'
import type { Tuning } from './track'
import { hourSpan, dayTide } from './tide'

export interface SharedWindow { start: Date; end: Date; level: number; mine: number; theirs: number }
interface PersonTiming { chart: NatalChart | null; place?: LatLon | null; hours?: [number, number]; weekdays?: number[] }

function localTimeFits(person: PersonTiming, t: number): boolean {
  const clock = clockAtPlace(new Date(t), person.place!), [startHour, endHour] = hourSpan(person.hours ?? [8, 21])
  const afterMidnight = endHour > 24 && clock.minute < startHour * 60
  const minute = clock.minute + (afterMidnight ? 1440 : 0)
  const weekday = new Date(Date.UTC(clock.year, clock.month - 1, clock.day - (afterMidnight ? 1 : 0))).getUTCDay()
  return minute >= startHour * 60 && minute <= endHour * 60 && (!person.weekdays || person.weekdays.includes(weekday))
}

export function sharedTimes(me: PersonTiming, them: PersonTiming, from: Date, days: number,
  opts: {
    hours: [number, number]; weekdays: number[]; tune?: Tuning; taken?: { start: Date; end: Date }[]
    minutes?: number; lengths?: number[]; all?: boolean; localClock?: boolean; avoid?: { start: Date; end: Date }[]
  }): SharedWindow[] {
  const [begin, finish] = hourSpan(opts.hours)
  if (!me.chart || !them.chart || finish <= begin || Math.floor(days) <= 0) return []
  const candidates: SharedWindow[] = []
  const clocks = new Map<number, boolean>()
  const available = (t: number): boolean => {
    const saved = clocks.get(t)
    if (saved !== undefined) return saved
    const fits = localTimeFits(them, t)
    clocks.set(t, fits)
    return fits
  }
  for (let i = finish > 24 ? -1 : 0;i < Math.max(0, Math.floor(days));i++) {
    const day = addDays(from, i)
    if (!opts.weekdays.includes(day.getDay())) continue
    // A named time can begin between samples or end after midnight. Sample past its end,
    // and avoid floating-point hour fractions truncating a whole minute in Date.setHours.
    const preciseHour = (hour: number) => (Math.round(hour * 60) + .000001) / 60
    const options = opts.minutes ? { from: preciseHour(begin), to: preciseHour((finish + 1 / 6) % 24) }
      : { from: opts.hours[0], to: opts.hours[1] }
    const mine = dayTide(me.chart, day, me.place ?? undefined, { ...options, tune: opts.tune })
    const theirs = dayTide(them.chart, day, them.place ?? undefined, options)
    const daily: SharedWindow[] = []
    for (const length of opts.lengths ?? [opts.minutes ?? 60]) {
      if (opts.avoid && daily.some(w => !opts.avoid!.some(s => s.start < w.end && s.end > w.start))) break
      for (let j = 0;j < mine.points.length;j++) {
        const first = mine.points[j], endTime = first.t + Math.min(length, Math.round((finish - begin) * 60)) * 60000
        const start = new Date(first.t), end = new Date(endTime)
        if (start < from || endTime > mine.points[mine.points.length - 1].t || endTime - first.t < 1800000) continue
        if (opts.taken?.some(t => start < t.end && end > t.start)) continue
        const a = mine.points.filter(p => p.t >= first.t && p.t <= endTime)
        const b = theirs.points.filter(p => p.t >= first.t && p.t <= endTime)
        if (them.place && opts.localClock !== false) {
          if ([...a.map(p => p.t), endTime].some(t => !available(t))) continue
        }
        if (!a.length || !b.length) continue
        const mineLevel = a.reduce((sum, p) => sum + p.level, 0) / a.length
        const theirLevel = b.reduce((sum, p) => sum + p.level, 0) / b.length
        daily.push({
          start, end, mine: mineLevel, theirs: theirLevel,
          level: .6 * Math.min(mineLevel, theirLevel) + .4 * (mineLevel + theirLevel) / 2
        })
      }
    }
    candidates.push(...daily)
  }
  candidates.sort((a, b) => b.level - a.level || a.start.getTime() - b.start.getTime())
  if (opts.all) return candidates
  const result: SharedWindow[] = [], dates = new Set<string>()
  for (const candidate of candidates) {
    const day = isoDate(candidate.start)
    if (dates.has(day)) continue
    result.push(candidate); dates.add(day)
    if (result.length === 3) return result
  }
  for (const candidate of candidates) {
    if (result.some(w => candidate.start < w.end && candidate.end > w.start)) continue
    result.push(candidate)
    if (result.length === 3) break
  }
  return result
}
