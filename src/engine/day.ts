import { ASPECTS, NATURE, bodyAt, jdFromDate, separation, type NatalChart, type Point } from './astro'
import { addDays, isoDate } from './dates'
import type { Tuning } from './track'

export interface Part { from: string; to: string; aspect: string; value: number }
export interface DayIndex { date: string; score: number; quality: 'strong' | 'steady' | 'slow'; parts: Part[] }

const TARGETS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Ascendant', 'Midheaven']
const WEIGHTS: Record<string, number> = { Sun: 4.5, Mercury: 4.5, Venus: 5.5, Mars: 5, Jupiter: 4, Saturn: 4 }
const cache = new WeakMap<NatalChart, { signature: string; days: Map<number, Part[]> }>()

export function natalTargets(chart: NatalChart): Point[] {
  return chart.points.filter(p => TARGETS.includes(p.name) && Number.isFinite(p.lon)
    && (chart.hasTime || (p.name !== 'Ascendant' && p.name !== 'Midheaven')))
}

export function effectOf(from: string, to: string, feel: number): number {
  return feel === 0 ? (NATURE[from] ?? 0) * .7 + (NATURE[to] ?? 0) * .3
    : feel * .65 + (NATURE[from] ?? 0) * .25 + (NATURE[to] ?? 0) * .1
}

export function contactParts(chart: NatalChart, targets: Point[], lon: number, from: string, weight: number, scale: number): Part[] {
  const parts: Part[] = []
  for (const target of targets) {
    const sep = separation(lon, target.lon)
    for (const rule of ASPECTS) {
      const limit = rule.orb * scale, orb = Math.abs(sep - rule.angle)
      if (orb >= limit) continue
      const value = weight * effectOf(from, target.name, rule.feel) * Math.cos(Math.PI / 2 * orb / limit) ** 2
        * (!chart.hasTime && target.name === 'Moon' ? .5 : 1)
      parts.push({ from, to: target.name, aspect: rule.type, value })
      break
    }
  }
  return parts
}

export function tuneWeight(tune: Tuning | undefined, body: string): number {
  const value = tune?.[body]
  return value !== undefined && Number.isFinite(value) ? Math.max(.6, Math.min(1.4, value)) : 1
}

function rawParts(chart: NatalChart, day: Date, days: Map<number, Part[]>): Part[] {
  const noon = new Date(day)
  noon.setHours(12, 0, 0, 0)
  const key = noon.getTime()
  const cached = days.get(key)
  if (cached) {
    days.delete(key); days.set(key, cached)
    return cached
  }
  const targets = natalTargets(chart), parts: Part[] = []
  for (const hour of [9, 13, 18]) {
    const time = new Date(day)
    time.setHours(hour, 0, 0, 0)
    parts.push(...contactParts(chart, targets, bodyAt('Moon', jdFromDate(time)).lon, 'Moon', 9 / 1.6, 1))
  }
  const jd = jdFromDate(noon)
  for (const [body, weight] of Object.entries(WEIGHTS)) {
    const position = bodyAt(body, jd)
    parts.push(...contactParts(chart, targets, position.lon, body, weight, 1))
    if (body === 'Mercury' && position.speed < 0) parts.push({ from: body, to: 'retrograde', aspect: 'retrograde', value: -2.5 })
  }
  days.set(key, parts)
  if (days.size > 512) days.delete(days.keys().next().value!)
  return parts
}

export function dayIndex(chart: NatalChart, day: Date, tune?: Tuning): DayIndex {
  const signature = `${Intl.DateTimeFormat().resolvedOptions().timeZone}/${chart.hasTime}/${chart.points.map(p => `${p.name}:${p.lon}`).join('/')}`
  let entry = cache.get(chart)
  if (!entry || entry.signature !== signature) { entry = { signature, days: new Map() }; cache.set(chart, entry) }
  const days = entry.days
  const raw = (date: Date) => rawParts(chart, date, days).reduce((sum, p) => sum + p.value * tuneWeight(tune, p.from), 0)
  const values: number[] = []
  for (let i = -30; i <= 30; i++) values.push(raw(addDays(day, i)))
  const mean = values.reduce((sum, value) => sum + value, 0) / 61
  const sd = Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / 61)
  const score = Math.max(4, Math.min(97, Math.round(50 + 15 * (values[30] - mean) / Math.max(sd, 3))))
  const parts = rawParts(chart, day, days).map(p => ({ ...p, value: p.value * tuneWeight(tune, p.from) }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
  return { date: isoDate(day), score, quality: score >= 60 ? 'strong' : score <= 41 ? 'slow' : 'steady', parts }
}

export function dayRange(chart: NatalChart, from: Date, count: number, tune?: Tuning): DayIndex[] {
  return Array.from({ length: Math.max(0, Math.floor(count)) }, (_, i) => dayIndex(chart, addDays(from, i), tune))
}
