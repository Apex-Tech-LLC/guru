import { NATURE, anglesAt, bodyAt, jdFromDate, separation, type NatalChart } from './astro'
import { contactParts, dayIndex, natalTargets, tuneWeight, type Part } from './day'
import { isoDate } from './dates'
import { DAY_RULER, dayKey, hourRuler, sunTimes, type LatLon, type Ruler } from './sky'
import type { Tuning } from './track'

export interface HourPart extends Part {}
export interface TideWindow {
  start: Date; end: Date; peak: Date; level: number; kind: 'good' | 'careful'
  slot: 'work' | 'evening' | 'home'; ruler: Ruler; parts: HourPart[]
}
export interface Tide {
  date: string; from: number; to: number
  points: { m: number; level: number; parts?: HourPart[] }[]
  mean: number; good: TideWindow[]; careful: TideWindow[]
  sun: { rise: Date; set: Date } | null; sharp: boolean
}

const HOUR: Record<Ruler, number> = { Sun: .5, Moon: .15, Mercury: .35, Venus: 1, Mars: -.7, Jupiter: 1, Saturn: -.9 }
interface Sample { m: number; level: number; parts: HourPart[] }
interface Options { from?: number; to?: number; workHours?: [number, number]; workdays?: number[]; tune?: Tuning }

function clock(day: Date, minute: number): Date {
  const date = new Date(day)
  date.setHours(0, minute, 0, 0)
  return date
}

export function dayTide(chart: NatalChart, day: Date, place: LatLon | undefined, opts: Options = {}): Tide {
  const from = Math.max(0, Math.min(24, opts.from ?? 7)), to = Math.max(from, Math.min(24, opts.to ?? 22))
  const targets = natalTargets(chart), planets = targets.filter(p => p.name !== 'Ascendant' && p.name !== 'Midheaven')
  const base = (dayIndex(chart, day, opts.tune).score - 50) * .35
  const usablePlace = place && Number.isFinite(place.lat) && Number.isFinite(place.lon) ? place : undefined
  const samples: { m: number; parts: HourPart[]; hour: Ruler | null }[] = []
  for (let m = from * 60 - 60; m <= to * 60 + 60; m += 10) {
    const time = clock(day, m)
    // A skipped spring clock minute is not an extra copy of the following hour.
    const actual = time.getHours() * 60 + time.getMinutes()
    if (actual !== ((m % 1440) + 1440) % 1440) continue
    const parts: HourPart[] = contactParts(chart, targets, bodyAt('Moon', jdFromDate(time)).lon, 'Moon', 13, .9)
      .map(p => ({ ...p, value: p.value * tuneWeight(opts.tune, 'Moon') }))
    let hour: Ruler | null = null
    if (usablePlace) {
      const angles = anglesAt(time, usablePlace.lat, usablePlace.lon)
      for (const [name, longitude, weight] of [['Rising', angles.asc, 1], ['Peak', angles.mc, 1], ['Setting', (angles.asc + 180) % 360, .65]] as const) {
        for (const planet of planets) {
          const g = Math.exp(-.5 * (separation(longitude, planet.lon) / 9) ** 2)
          if (g <= .02) continue
          parts.push({ from: name, to: planet.name, aspect: 'conjunction',
            value: (NATURE[planet.name] ?? 0) * 11 * weight * g * tuneWeight(opts.tune, planet.name)
              * (!chart.hasTime && planet.name === 'Moon' ? .5 : 1) })
        }
      }
      hour = hourRuler(time, usablePlace)
    }
    samples.push({ m, parts, hour })
  }
  const points: Sample[] = []
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i]
    if (sample.m < from * 60 || sample.m > to * 60) continue
    let sum = 0, weights = 0
    for (let j = -3; j <= 3; j++) {
      const other = samples[i + j]
      if (!other) continue
      const g = Math.exp(-.5 * ((other.m - sample.m) / 10 / 1.6) ** 2)
      sum += g * (other.hour ? HOUR[other.hour] * 9 * tuneWeight(opts.tune, other.hour) : 0)
      weights += g
    }
    const parts = [...sample.parts]
    if (sample.hour) parts.push({ from: 'Hour', to: sample.hour, aspect: 'hour', value: sum / weights })
    points.push({ m: sample.m, level: 50 + 46 * Math.tanh((base + parts.reduce((s, p) => s + p.value, 0)) / 46), parts })
  }
  const mean = points.length ? points.reduce((s, p) => s + p.level, 0) / points.length : 50
  const windows = (kind: 'good' | 'careful', count: number): TideWindow[] => {
    const high = kind === 'good', direction = high ? 1 : -1
    const extrema = points.map((p, i) => ({ p, i })).filter(({ p, i }) => direction * p.level >= direction * (points[i - 1]?.level ?? p.level)
      && direction * p.level >= direction * (points[i + 1]?.level ?? p.level))
      .sort((a, b) => direction * (b.p.level - a.p.level))
    const out: TideWindow[] = []
    for (const { p, i } of extrema) {
      if (direction * (p.level - mean) < 3) continue
      const limit = direction * p.level - Math.max(3, direction * (p.level - mean) * .4)
      let a = i, b = i
      while (points[b].m - points[a].m < 120) {
        const left = points[a - 1], right = points[b + 1]
        const okA = left && direction * left.level >= limit && points[b].m - left.m <= 120
        const okB = right && direction * right.level >= limit && right.m - points[a].m <= 120
        if (!okA && !okB) break
        if (okA && (!okB || direction * left.level >= direction * right.level)) a--
        else b++
      }
      const start = clock(day, points[a].m), end = clock(day, points[b].m)
      const elapsed = (end.getTime() - start.getTime()) / 60000
      if (elapsed < 30 || elapsed > 120 || out.some(w => !(end.getTime() <= w.start.getTime() - 1800000 || start.getTime() >= w.end.getTime() + 1800000))) continue
      const work = opts.workHours ?? [9, 17], on = (opts.workdays ?? [1, 2, 3, 4, 5]).includes(day.getDay())
      const startHour = points[a].m / 60
      const parts = [...p.parts].sort((x, y) => Math.abs(y.value) - Math.abs(x.value))
      const cause = parts.find(part => direction * part.value > 0 && part.from !== 'Hour' && part.to in HOUR)
        ?? parts.find(part => direction * part.value > 0 && part.from === 'Hour')
      const natal = cause?.to as Ruler | undefined
      const ruler = natal && natal in HOUR ? natal : DAY_RULER[dayKey(day)]
      out.push({ start, end, peak: clock(day, p.m), level: p.level, kind,
        slot: on && startHour >= work[0] && startHour < work[1] ? 'work' : startHour >= work[1] ? 'evening' : 'home', ruler, parts })
      if (out.length === count) break
    }
    return out
  }
  return { date: isoDate(day), from, to, points, mean, good: windows('good', 3), careful: windows('careful', 2),
    sun: usablePlace ? sunTimes(day, usablePlace) : null, sharp: Boolean(usablePlace && chart.hasTime) }
}

export function nextGood(t: Tide, now: Date): TideWindow | null {
  return [...t.good].filter(w => w.end > now).sort((a, b) => a.start.getTime() - b.start.getTime())[0] ?? null
}

function minuteAt(t: Tide, when: Date): number {
  if (isoDate(when) < t.date) return -Infinity
  if (isoDate(when) > t.date) return Infinity
  return when.getHours() * 60 + when.getMinutes() + when.getSeconds() / 60
}

export function levelAt(t: Tide, when: Date): number {
  const m = minuteAt(t, when), points = t.points
  if (!points.length) return t.mean
  if (m <= points[0].m) return points[0].level
  for (let i = 1; i < points.length; i++) {
    if (m > points[i].m) continue
    const previous = points[i - 1], next = points[i]
    return previous.level + (next.level - previous.level) * (m - previous.m) / (next.m - previous.m)
  }
  return points[points.length - 1].level
}

export function partsAt(t: Tide, when: Date): HourPart[] {
  const m = Math.max(t.from * 60, Math.min(t.to * 60, minuteAt(t, when)))
  const point = t.points.reduce<Tide['points'][number] | undefined>((best, p) => !best || Math.abs(p.m - m) < Math.abs(best.m - m) ? p : best, undefined)
  return (point?.parts ?? []).map(p => ({ ...p })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
}
