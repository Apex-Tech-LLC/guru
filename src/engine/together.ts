import type { NatalChart } from './astro'
import { addDays, isoDate } from './dates'
import type { LatLon } from './sky'
import { dayTide } from './tide'

export interface SharedWindow { start: Date; end: Date; level: number; mine: number; theirs: number }
interface PersonTiming { chart: NatalChart | null; place?: LatLon | null }

export function sharedTimes(me: PersonTiming, them: PersonTiming, from: Date, days: number,
  opts: { hours: [number, number]; weekdays: number[] }): SharedWindow[] {
  if (!me.chart || !them.chart || opts.hours[1] <= opts.hours[0]) return []
  const candidates: SharedWindow[] = []
  for (let i = 0; i < Math.max(0, Math.floor(days)); i++) {
    const day = addDays(from, i)
    if (!opts.weekdays.includes(day.getDay())) continue
    const options = { from: opts.hours[0], to: opts.hours[1] }
    const mine = dayTide(me.chart, day, me.place ?? undefined, options)
    const theirs = dayTide(them.chart, day, them.place ?? undefined, options)
    for (let j = 0; j < mine.points.length; j++) {
      const first = mine.points[j], endMinute = first.m + Math.min(60, (opts.hours[1] - opts.hours[0]) * 60)
      const start = new Date(day), end = new Date(day)
      start.setHours(0, first.m, 0, 0); end.setHours(0, endMinute, 0, 0)
      if (start < from || endMinute > opts.hours[1] * 60 || (end.getTime() - start.getTime()) / 60000 < 30) continue
      const a = mine.points.filter(p => p.m >= first.m && p.m <= endMinute)
      const b = theirs.points.filter(p => p.m >= first.m && p.m <= endMinute)
      if (!a.length || !b.length) continue
      const mineLevel = a.reduce((sum, p) => sum + p.level, 0) / a.length
      const theirLevel = b.reduce((sum, p) => sum + p.level, 0) / b.length
      candidates.push({ start, end, mine: mineLevel, theirs: theirLevel,
        level: .6 * Math.min(mineLevel, theirLevel) + .4 * (mineLevel + theirLevel) / 2 })
    }
  }
  candidates.sort((a, b) => b.level - a.level || a.start.getTime() - b.start.getTime())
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
