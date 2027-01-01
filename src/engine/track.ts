import type { Pulse, PulseRating } from '../types'
import type { NatalChart } from './astro'
import { untunedRange } from './day'
import { addDays, isoDate, parseIsoDate } from './dates'

export interface TrackRecord { days: { date: string; rating: PulseRating | null }[]; rated: number; spotOn: number; partly: number; off: number }
export type Tuning = Partial<Record<string, number>>
const validDates = new Map<string, boolean>()
function validDate(date: string): boolean {
  const cached = validDates.get(date)
  if (cached !== undefined) return cached
  const [year, month, day] = date.split('-').map(Number)
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && month >= 1 && month <= 12 && day >= 1
    && day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
  validDates.set(date, valid)
  if (validDates.size > 512) validDates.delete(validDates.keys().next().value!)
  return valid
}
interface DayShares { moments: Date[]; values: Record<string, number> }
const shares = new WeakMap<NatalChart, { signature: string; days: Map<string, DayShares> }>()

function dayPulses(pulses: Pulse[]): Map<string, Pulse> {
  const result = new Map<string, Pulse>()
  for (const pulse of pulses) {
    if (pulse.meetingId || !['spot_on', 'mixed', 'off'].includes(pulse.rating)
      || !validDate(pulse.date)) continue
    const previous = result.get(pulse.date)
    if (!previous || Date.parse(pulse.at) > Date.parse(previous.at)) result.set(pulse.date, pulse)
  }
  return result
}

export function trackRecord(pulses: Pulse[], now: Date, n = 14): TrackRecord {
  const dates = dayPulses(pulses)
  const days = Array.from({ length: Math.max(0, Math.floor(n)) }, (_, i) => {
    const date = isoDate(addDays(now, i - Math.max(0, Math.floor(n)) + 1))
    return { date, rating: dates.get(date)?.rating ?? null }
  })
  return { days, rated: days.filter(d => d.rating !== null).length,
    spotOn: days.filter(d => d.rating === 'spot_on').length, partly: days.filter(d => d.rating === 'mixed').length, off: days.filter(d => d.rating === 'off').length }
}

export function tuning(chart: NatalChart, pulses: Pulse[], day: Date): Tuning {
  const before = isoDate(day)
  const days = [...dayPulses(pulses).values()].filter(p => p.date < before)
  if (days.length < 5) return {}
  const signature = `${chart.hasTime}/${chart.points.map(p => `${p.name}:${p.lon}`).join('/')}`
  let entry = shares.get(chart)
  if (!entry || entry.signature !== signature) { entry = { signature, days: new Map() }; shares.set(chart, entry) }
  // Cached physical sample moments also validate the device clock without a zone formatter.
  const hours = [9, 12, 13, 18]
  const missing = days.filter(pulse => {
    const cached = entry.days.get(pulse.date)
    return !cached || isoDate(cached.moments[1]) !== pulse.date || cached.moments.some((time, i) => time.getHours() !== hours[i] || time.getMinutes() !== 0)
  })
  const originals = missing.length ? untunedRange(chart, missing.map(p => parseIsoDate(p.date))) : []
  for (let i = 0; i < missing.length; i++) {
    // Always attribute the original model, never its already tuned prediction.
    const parts = originals[i], total = parts.reduce((sum, p) => sum + Math.abs(p.value), 0)
    const dayShares: Record<string, number> = {}
    if (total) for (const part of parts) {
      const share = Math.abs(part.value) / total
      if (share >= .15) dayShares[part.from] = (dayShares[part.from] ?? 0) + share
    }
    const day = parseIsoDate(missing[i].date)
    const moments = hours.map(hour => { const time = new Date(day); time.setHours(hour, 0, 0, 0); return time })
    entry.days.set(missing[i].date, { moments, values: dayShares })
  }
  const credit: Record<string, number> = {}
  for (const pulse of days) {
    const dayShares = entry.days.get(pulse.date)!.values
    const rating = pulse.rating === 'spot_on' ? 1 : pulse.rating === 'off' ? -1 : 0
    for (const [body, share] of Object.entries(dayShares)) credit[body] = (credit[body] ?? 0) + rating * share
  }
  while (entry.days.size > 512) entry.days.delete(entry.days.keys().next().value!)
  return Object.fromEntries(Object.entries(credit).filter(([, value]) => value !== 0)
    .map(([body, value]) => [body, Math.max(.6, Math.min(1.4, 1 + .5 * value / (days.length + 6)))]))
}

export function learned(t: Tuning): { up: string[]; down: string[] } {
  const entries = Object.entries(t).filter((entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isFinite(entry[1]))
  return { up: entries.filter(([, weight]) => weight > 1).sort((a, b) => b[1] - a[1]).map(([body]) => body),
    down: entries.filter(([, weight]) => weight < 1).sort((a, b) => a[1] - b[1]).map(([body]) => body) }
}
