import { NATURE, anglesAt, bodyAt, jdFromDate, separation, type NatalChart } from './astro'
import { contactParts, dayIndex, natalTargets, tuneWeight, type Part } from './day'
import { isoDate } from './dates'
import { DAY_RULER, dayKey, hourRuler, sunTimes, type LatLon, type Ruler } from './sky'
import type { Tuning } from './track'

export interface HourPart extends Part {}
export interface TideWindow {
  start: Date; end: Date; peak: Date; level: number; kind: 'good' | 'careful'
  slot: 'morning' | 'work' | 'evening' | 'home'; ruler: Ruler; parts: HourPart[]
}
export interface Tide {
  date: string; from: number; to: number
  points: { t: number; m: number; level: number; parts?: HourPart[] }[]
  mean: number; good: TideWindow[]; careful: TideWindow[]
  sun: { rise: Date; set: Date } | null; sharp: boolean
}

const HOUR: Record<Ruler, number> = { Sun: .5, Moon: .15, Mercury: .35, Venus: 1, Mars: -.7, Jupiter: 1, Saturn: -.9 }
interface Sample { t: number; m: number; level: number; parts: HourPart[] }
interface Options { from?: number; to?: number; workHours?: [number, number]; workdays?: number[]; tune?: Tuning }

function clock(day: Date, minute: number): Date {
  const date = new Date(day)
  date.setHours(0, minute, 0, 0)
  return date
}

/** Clock spans end on the following date when their end precedes their start. */
export function hourSpan([from, to]: readonly [number, number]): [number, number] {
  return [from, to < from ? to + 24 : to]
}

export function dayTide(chart: NatalChart, day: Date, place: LatLon | undefined, opts: Options = {}): Tide {
  const [from, to] = hourSpan([Math.max(0, Math.min(24, opts.from ?? 7)), Math.max(0, Math.min(24, opts.to ?? 22))])
  const targets = natalTargets(chart), planets = targets.filter(p => p.name !== 'Ascendant' && p.name !== 'Midheaven')
  const base = (dayIndex(chart, day, opts.tune).score - 50) * .35
  const usablePlace = place && Number.isFinite(place.lat) && Number.isFinite(place.lon) ? place : undefined
  const samples: { t: number; m: number; parts: HourPart[]; hour: Ruler | null }[] = []
  const beginning = clock(day, from * 60).getTime(), ending = clock(day, to * 60).getTime()
  const calendarDay = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())
  for (let t = beginning - 3600000; t <= ending + 3600000; t += 600000) {
    const time = new Date(t)
    const calendarOffset = (Date.UTC(time.getFullYear(), time.getMonth(), time.getDate()) - calendarDay) / 86400000
    const m = calendarOffset * 1440 + time.getHours() * 60 + time.getMinutes()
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
    samples.push({ t, m, parts, hour })
  }
  const points: Sample[] = []
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i]
    if (sample.t < beginning || sample.t > ending) continue
    let sum = 0, weights = 0
    for (let j = -3; j <= 3; j++) {
      const other = samples[i + j]
      if (!other) continue
      const g = Math.exp(-.5 * ((other.t - sample.t) / 600000 / 1.6) ** 2)
      sum += g * (other.hour ? HOUR[other.hour] * 9 * tuneWeight(opts.tune, other.hour) : 0)
      weights += g
    }
    const parts = [...sample.parts]
    if (sample.hour) parts.push({ from: 'Hour', to: sample.hour, aspect: 'hour', value: sum / weights })
    points.push({ t: sample.t, m: sample.m, level: 50 + 46 * Math.tanh((base + parts.reduce((s, p) => s + p.value, 0)) / 46), parts })
  }
  const mean = points.length ? points.reduce((s, p) => s + p.level, 0) / points.length : 50
  const windows = (kind: 'good' | 'careful', count: number, blocked: TideWindow[] = []): TideWindow[] => {
    const high = kind === 'good', direction = high ? 1 : -1
    const extrema = points.map((p, i) => ({ p, i })).filter(({ p, i }) => direction * p.level >= direction * (points[i - 1]?.level ?? p.level)
      && direction * p.level >= direction * (points[i + 1]?.level ?? p.level))
      .sort((a, b) => direction * (b.p.level - a.p.level))
    const out: TideWindow[] = []
    for (const { p, i } of extrema) {
      if (direction * (p.level - mean) < 3) continue
      const limit = direction * p.level - Math.max(3, direction * (p.level - mean) * .4)
      let a = i, b = i
      while (points[b].t - points[a].t < 7200000) {
        const left = points[a - 1], right = points[b + 1]
        const okA = left && direction * left.level >= limit && points[b].t - left.t <= 7200000
        const okB = right && direction * right.level >= limit && right.t - points[a].t <= 7200000
        if (!okA && !okB) break
        if (okA && (!okB || direction * left.level >= direction * right.level)) a--
        else b++
      }
      const start = new Date(points[a].t), end = new Date(points[b].t)
      const elapsed = (end.getTime() - start.getTime()) / 60000
      if (elapsed < 30 || elapsed > 120 || out.some(w => !(end.getTime() <= w.start.getTime() - 1800000 || start.getTime() >= w.end.getTime() + 1800000))) continue
      if (blocked.some(w => start < w.end && end > w.start)) continue
      const work = opts.workHours ?? [9, 17], on = (opts.workdays ?? [1, 2, 3, 4, 5]).includes(day.getDay())
      const startHour = (points[a].m / 60) % 24
      const atWork = work[0] < work[1] ? startHour >= work[0] && startHour < work[1] : startHour >= work[0] || startHour < work[1]
      const parts = [...p.parts].sort((x, y) => Math.abs(y.value) - Math.abs(x.value))
      const cause = parts.find(part => direction * part.value > 0 && part.from !== 'Hour' && part.to in HOUR)
        ?? parts.find(part => direction * part.value > 0 && part.from === 'Hour')
      const natal = cause?.to as Ruler | undefined
      const ruler = natal && natal in HOUR ? natal : DAY_RULER[dayKey(day)]
      out.push({ start, end, peak: new Date(p.t), level: p.level, kind,
        slot: atWork ? on ? 'work' : 'home' : startHour < work[0] ? 'morning' : 'evening', ruler, parts })
      if (out.length === count) break
    }
    return out
  }
  const good = windows('good', 3)
  return { date: isoDate(day), from, to, points, mean, good, careful: windows('careful', 2, good),
    sun: usablePlace ? sunTimes(day, usablePlace) : null, sharp: Boolean(usablePlace && chart.hasTime) }
}

export function nextGood(t: Tide, now: Date): TideWindow | null {
  return [...t.good].filter(w => w.end > now).sort((a, b) => a.start.getTime() - b.start.getTime())[0] ?? null
}

export function levelAt(t: Tide, when: Date): number {
  const time = when.getTime(), points = t.points
  if (!points.length) return t.mean
  if (time <= points[0].t) return points[0].level
  for (let i = 1; i < points.length; i++) {
    if (time > points[i].t) continue
    const previous = points[i - 1], next = points[i]
    return previous.level + (next.level - previous.level) * (time - previous.t) / (next.t - previous.t)
  }
  return points[points.length - 1].level
}

export function partsAt(t: Tide, when: Date): HourPart[] {
  const time = when.getTime()
  const point = t.points.reduce<Tide['points'][number] | undefined>((best, p) => !best || Math.abs(p.t - time) < Math.abs(best.t - time) ? p : best, undefined)
  return (point?.parts ?? []).map(p => ({ ...p })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
}
