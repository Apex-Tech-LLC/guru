import { toTT, type CelestialBody } from 'celestine'
import { findAspectTimes } from 'celestine/events'
import { ASPECTS, bodyAt, jdFromDate, separation, type AspectRule, type NatalChart } from './astro'
import { addDays, isoDate, startOfDay } from './dates'

export type SlowBody = 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune' | 'Pluto'
export type CyclePoint = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Ascendant' | 'Midheaven'
export type AspectType = AspectRule['type']
export interface Cycle {
  id: string; body: SlowBody; point: CyclePoint; aspect: AspectType; tone: 'open' | 'test'
  start: Date; end: Date; peaks: Date[]; curve: { t: number; v: number }[]; weight: number
}

const ORBS: Record<SlowBody, number> = { Jupiter: 3, Saturn: 2.5, Uranus: 2, Neptune: 1.6, Pluto: 1.6 }
const WEIGHT: Record<SlowBody, number> = { Pluto: 5, Neptune: 4.5, Uranus: 4.5, Saturn: 4, Jupiter: 2.5 }
const ASPECT_WEIGHT: Record<AspectType, number> = { conjunction: 1, opposition: .95, square: .95, trine: .7, sextile: .5 }
const POINTS: CyclePoint[] = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Ascendant', 'Midheaven']
const cache = new Map<string, Cycle[]>()

function clone(list: Cycle[]): Cycle[] {
  return list.map(c => ({ ...c, start: new Date(c.start), end: new Date(c.end), peaks: c.peaks.map(p => new Date(p)), curve: c.curve.map(p => ({ ...p })) }))
}

export function cycles(chart: NatalChart, from: Date, to: Date): Cycle[] {
  if (to < from) return []
  const targets = chart.points.filter(p => POINTS.includes(p.name as CyclePoint) && Number.isFinite(p.lon)
    && (chart.hasTime || (p.name !== 'Ascendant' && p.name !== 'Midheaven')))
  const key = `${Intl.DateTimeFormat().resolvedOptions().timeZone}/${chart.hasTime}/${targets.map(p => `${p.name}:${p.lon}`).join('/')}/${from.getTime()}/${to.getTime()}`
  const cached = cache.get(key)
  if (cached) { cache.delete(key); cache.set(key, cached); return clone(cached) }
  const out: Cycle[] = []
  for (const body of Object.keys(ORBS) as SlowBody[]) {
    const limit = ORBS[body], samples: { day: Date; lon: number }[] = []
    for (let d = addDays(from, -400); d <= addDays(to, 400); d = addDays(d, 3)) samples.push({ day: d, lon: bodyAt(body, jdFromDate(d)).lon })
    for (const target of targets) for (const rule of ASPECTS) {
      const values = samples.map(s => Math.max(0, 1 - Math.abs(separation(s.lon, target.lon) - rule.angle) / limit))
      const runs: { a: number; b: number }[] = []
      for (let i = 0; i < values.length; i++) {
        if (values[i] <= 0) continue
        const last = runs[runs.length - 1]
        if (last && i - last.b <= 50) last.b = i
        else runs.push({ a: i, b: i })
      }
      for (const run of runs) {
        const start = samples[run.a].day, end = samples[run.b].day
        if (end < from || start > to) continue
        const peaks: Date[] = []
        for (let i = run.a; i <= run.b; i++) {
          if (values[i] <= .35 || values[i] < (values[i - 1] ?? 0) || values[i] <= (values[i + 1] ?? 0)) continue
          const left = addDays(samples[i].day, -3), right = addDays(samples[i].day, 3)
          const exact = findAspectTimes(body as CelestialBody, target.lon, toTT(jdFromDate(left)), toTT(jdFromDate(right)), { angles: [rule.angle] })
          if (exact.length) peaks.push(...exact.map(p => startOfDay(new Date((p.jdUT - 2440587.5) * 86400000))))
          else {
            // A station can approach the point without crossing it.
            let best = samples[i].day, orb = Infinity
            for (let k = -3; k <= 3; k++) {
              const day = addDays(samples[i].day, k)
              const distance = Math.abs(separation(bodyAt(body, jdFromDate(day)).lon, target.lon) - rule.angle)
              if (distance < orb) { best = day; orb = distance }
            }
            peaks.push(startOfDay(best))
          }
        }
        const unique = [...new Map(peaks.map(p => [isoDate(p), p])).values()].sort((a, b) => a.getTime() - b.getTime())
        if (!unique.length) continue
        const point = target.name as CyclePoint
        out.push({ id: `${body}:${point}:${rule.type}:${isoDate(unique[0])}`, body, point, aspect: rule.type,
          tone: rule.type === 'trine' || rule.type === 'sextile' || (rule.type === 'conjunction' && body === 'Jupiter') ? 'open' : 'test',
          start: new Date(start), end: new Date(end), peaks: unique,
          curve: samples.slice(run.a, run.b + 1).map((s, i) => ({ t: s.day.getTime(), v: values[run.a + i] })),
          weight: WEIGHT[body] * (['Sun', 'Moon', 'Ascendant', 'Midheaven'].includes(point) ? 1 : .7) * ASPECT_WEIGHT[rule.type] })
      }
    }
  }
  out.sort((a, b) => b.weight - a.weight || a.start.getTime() - b.start.getTime())
  cache.set(key, out)
  if (cache.size > 4) cache.delete(cache.keys().next().value!)
  return clone(out)
}

function strength(cycle: Cycle, now: Date): number {
  const time = now.getTime(), curve = cycle.curve
  if (!curve.length) return 0
  let value = curve[0].v
  for (let i = 1; i < curve.length; i++) {
    if (curve[i].t < time) { value = curve[i].v; continue }
    const a = curve[i - 1], b = curve[i]
    value = a.v + (b.v - a.v) * Math.max(0, Math.min(1, (time - a.t) / (b.t - a.t)))
    break
  }
  return cycle.weight * value
}

export function runningNow(list: Cycle[], now: Date): Cycle[] {
  return list.filter(c => c.start <= now && now < addDays(c.end, 1)).sort((a, b) => strength(b, now) - strength(a, now))
}
