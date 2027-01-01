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
const GRID = 3 * 86400000
const EPOCH = 8 * 3600000
const positions = new Map<number, number[]>()
const BODIES = Object.keys(ORBS) as SlowBody[]
function position(i: number, body: SlowBody): number {
  let row = positions.get(i)
  if (!row) {
    const jd = jdFromDate(new Date(EPOCH + i * GRID))
    row = BODIES.map(b => bodyAt(b, jd).lon)
    positions.set(i, row)
    if (positions.size > 4096) positions.delete(positions.keys().next().value!)
  }
  return row[BODIES.indexOf(body)]
}
function gridDay(i: number): Date { return new Date(EPOCH + i * GRID) }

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
  const first = Math.floor((startOfDay(from).getTime() - EPOCH) / GRID) - 50
  const last = Math.ceil((addDays(startOfDay(to), 1).getTime() - EPOCH) / GRID) + 50
  for (const body of BODIES) for (const target of targets) for (const rule of ASPECTS) {
    const value = (i: number) => Math.max(0, 1 - Math.abs(separation(position(i, body), target.lon) - rule.angle) / ORBS[body])
    for (let i = first; i <= last; i++) {
      if (!value(i)) continue
      let a = i, b = i, empty = 0
      // The fixed grid and empty tails make the whole cycle independent of the requested page.
      for (let j = i - 1; empty < 50; j--) {
        if (value(j)) { a = j; empty = 0 } else empty++
      }
      empty = 0
      for (let j = i + 1; empty < 50; j++) {
        if (value(j)) { b = j; empty = 0 } else empty++
      }
      i = b + 49
      const start = startOfDay(gridDay(a)), end = startOfDay(gridDay(b))
      if (end < startOfDay(from) || start > to) continue
      const curve = Array.from({ length: b - a + 1 }, (_, k) => ({ t: gridDay(a + k).getTime(), v: value(a + k) }))
      const peaks: Date[] = []
      for (let k = a; k <= b; k++) {
        const v = value(k)
        if (v <= .35 || v < value(k - 1) || v <= value(k + 1)) continue
        const left = gridDay(k - 1), right = gridDay(k + 1)
        const exact = findAspectTimes(body as CelestialBody, target.lon, toTT(jdFromDate(left)), toTT(jdFromDate(right)), { angles: [rule.angle] })
        if (exact.length) peaks.push(...exact.map(p => startOfDay(new Date((p.jdUT - 2440587.5) * 86400000))))
        else {
          // A station can approach the point without crossing it.
          let best = gridDay(k), orb = Infinity
          for (let offset = -3; offset <= 3; offset++) {
            const day = addDays(gridDay(k), offset)
            const distance = Math.abs(separation(bodyAt(body, jdFromDate(day)).lon, target.lon) - rule.angle)
            if (distance < orb) { best = day; orb = distance }
          }
          peaks.push(startOfDay(best))
        }
      }
      const unique = [...new Map(peaks.map(p => [isoDate(p), p])).values()].sort((x, y) => x.getTime() - y.getTime())
      if (!unique.length) continue
      const point = target.name as CyclePoint
      out.push({ id: `${body}:${point}:${rule.type}:${isoDate(unique[0])}`, body, point, aspect: rule.type,
        tone: rule.type === 'trine' || rule.type === 'sextile' || (rule.type === 'conjunction' && body === 'Jupiter') ? 'open' : 'test',
        start, end, peaks: unique, curve,
        weight: WEIGHT[body] * (['Sun', 'Moon', 'Ascendant', 'Midheaven'].includes(point) ? 1 : .7) * ASPECT_WEIGHT[rule.type] })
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
