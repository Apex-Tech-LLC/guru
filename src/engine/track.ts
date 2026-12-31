import type { Pulse, PulseRating } from '../types'
import type { NatalChart } from './astro'
import { dayIndex } from './day'
import { addDays, isoDate, parseIsoDate } from './dates'

export interface TrackRecord { days: { date: string; rating: PulseRating | null }[]; rated: number; spotOn: number; partly: number; off: number }
export type Tuning = Partial<Record<string, number>>

function dayPulses(pulses: Pulse[]): Map<string, Pulse> {
  const result = new Map<string, Pulse>()
  for (const pulse of pulses) {
    if (pulse.meetingId || !['spot_on', 'mixed', 'off'].includes(pulse.rating)
      || !/^\d{4}-\d{2}-\d{2}$/.test(pulse.date) || isoDate(parseIsoDate(pulse.date)) !== pulse.date) continue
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

export function tuning(chart: NatalChart, pulses: Pulse[]): Tuning {
  const days = [...dayPulses(pulses).values()]
  if (days.length < 5) return {}
  const credit: Record<string, number> = {}
  for (const pulse of days) {
    // Always attribute the original model, never its already tuned prediction.
    const parts = dayIndex(chart, parseIsoDate(pulse.date)).parts
    const total = parts.reduce((sum, p) => sum + Math.abs(p.value), 0)
    if (!total) continue
    const rating = pulse.rating === 'spot_on' ? 1 : pulse.rating === 'off' ? -1 : 0
    for (const part of parts) {
      const share = Math.abs(part.value) / total
      if (share >= .15) credit[part.from] = (credit[part.from] ?? 0) + rating * share
    }
  }
  return Object.fromEntries(Object.entries(credit).filter(([, value]) => value !== 0)
    .map(([body, value]) => [body, Math.max(.6, Math.min(1.4, 1 + .5 * value / (days.length + 6)))]))
}

export function learned(t: Tuning): { up: string[]; down: string[] } {
  const entries = Object.entries(t).filter((entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isFinite(entry[1]))
  return { up: entries.filter(([, weight]) => weight > 1).sort((a, b) => b[1] - a[1]).map(([body]) => body),
    down: entries.filter(([, weight]) => weight < 1).sort((a, b) => a[1] - b[1]).map(([body]) => body) }
}
