import { toTT, type CelestialBody } from 'celestine'
import { getMeanNodeLongitude } from 'celestine/ephemeris'
import { findAspectTimes, type AspectTimeEvent } from 'celestine/events'
import { bodyAt, jdFromDate, norm, separation, type NatalChart } from './astro'
import { ageOn, isoDate, parseIsoDate, startOfDay } from './dates'

export type MilestoneKind = 'jupiter-return' | 'saturn-square' | 'saturn-opposition' | 'saturn-return' | 'uranus-square' | 'uranus-opposition' | 'uranus-return' | 'neptune-square' | 'pluto-square' | 'node-return'
export interface Milestone {
  id: string; kind: MilestoneKind; nth: number; age: number; start: Date; peak: Date; end: Date; state: 'past' | 'now' | 'ahead'
}

const BODIES = [
  { body: 'Jupiter', kinds: { 0: 'jupiter-return' }, orb: 3 },
  { body: 'Saturn', kinds: { 0: 'saturn-return', 90: 'saturn-square', 180: 'saturn-opposition' }, orb: 2.5 },
  { body: 'Uranus', kinds: { 0: 'uranus-return', 90: 'uranus-square', 180: 'uranus-opposition' }, orb: 2 },
  { body: 'Neptune', kinds: { 90: 'neptune-square' }, orb: 1.6 },
  { body: 'Pluto', kinds: { 90: 'pluto-square' }, orb: 1.6 },
  { body: 'NorthNode', kinds: { 0: 'node-return' }, orb: 2 },
] as const
const cache = new Map<string, Omit<Milestone, 'state'>[]>()
const RETURN_PERIOD: Record<string, number> = { Jupiter: 4332.59, Saturn: 10759.22, Uranus: 30685.4, NorthNode: 6798.38 }
const dateFromJd = (jd: number) => new Date((jd - 2440587.5) * 86400000)

export function milestones(chart: NatalChart, birthDate: string, now: Date): Milestone[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || !Number.isFinite(chart.jd)) return []
  const birth = parseIsoDate(birthDate, 0)
  if (isoDate(birth) !== birthDate) return []
  const end = new Date(birth.getFullYear() + 90, birth.getMonth(), birth.getDate(), 23, 59)
  const from = jdFromDate(birth), to = jdFromDate(end)
  const key = `${Intl.DateTimeFormat().resolvedOptions().timeZone}/${birthDate}/${chart.jd}/${chart.points.map(p => `${p.name}:${p.lon}`).join('/')}`
  let result = cache.get(key)
  if (!result) {
    result = []
    for (const config of BODIES) {
      const natal = config.body === 'NorthNode' ? getMeanNodeLongitude(toTT(chart.jd)) : chart.points.find(p => p.name === config.body)?.lon
      if (natal === undefined || !Number.isFinite(natal)) continue
      const angles = Object.keys(config.kinds).map(Number)
      const passes: AspectTimeEvent[] = []
      const branches = angles.flatMap(a => a > 0 && a < 180 ? [a, 360 - a] : [a])
      let leftJd = from + 180, left = bodyAt(config.body, leftJd)
      while (leftJd < to) {
        const rightJd = Math.min(to, leftJd + 20), right = bodyAt(config.body, rightJd)
        const possible = branches.some(angle => {
          const a = norm(left.lon - natal - angle + 180) - 180
          const b = norm(right.lon - natal - angle + 180) - 180
          return (a * b <= 0 && Math.abs(a - b) < 180)
            || (left.speed * right.speed < 0 && Math.min(Math.abs(a), Math.abs(b)) < 2)
        })
        // Refine only candidate brackets; the library splits any station inside.
        if (possible) passes.push(...findAspectTimes(config.body as CelestialBody, natal, toTT(leftJd), toTT(rightJd), { angles }))
        leftJd = rightJd; left = right
      }
      for (const angle of angles) {
        // A retrograde recrossing in infancy is still the birth pass, not a first return.
        const events = passes.filter(p => p.angle === angle && (angle !== 0 || p.jdUT - chart.jd > RETURN_PERIOD[config.body] / 2))
          .filter((p, i, all) => i === 0 || p.jdUT - all[i - 1].jdUT > 1e-5)
        const groups: number[][] = []
        for (const event of events) {
          const last = groups[groups.length - 1]
          if (last && event.jdUT - last[last.length - 1] < 150) last.push(event.jdUT)
          else groups.push([event.jdUT])
        }
        for (let i = 0; i < groups.length; i++) {
          const group = groups[i], exact = group[Math.floor(group.length / 2)]
          const orbAt = (jd: number) => Math.abs(separation(bodyAt(config.body, jd).lon, natal) - angle)
          const boundary = (peak: number, direction: number) => {
            let inside = peak, outside = peak
            for (let n = 0; n < 200; n++) {
              outside += direction * 3
              if (outside < from || outside > to || orbAt(outside) > config.orb) break
              inside = outside
            }
            for (let n = 0; n < 12; n++) {
              const middle = (inside + outside) / 2
              if (orbAt(middle) <= config.orb) inside = middle
              else outside = middle
            }
            return startOfDay(dateFromJd(Math.max(from, Math.min(to, inside))))
          }
          const kind = (config.kinds as Record<number, MilestoneKind>)[angle]
          const peak = startOfDay(dateFromJd(exact))
          result.push({ id: `${kind}:${i + 1}`, kind, nth: i + 1, age: ageOn(birthDate, peak),
            start: boundary(group[0], -1), peak, end: boundary(group[group.length - 1], 1) })
        }
      }
    }
    result.sort((a, b) => a.peak.getTime() - b.peak.getTime())
    cache.set(key, result)
    if (cache.size > 4) cache.delete(cache.keys().next().value!)
  }
  const today = startOfDay(now)
  return result.map(m => ({ ...m, start: new Date(m.start), peak: new Date(m.peak), end: new Date(m.end),
    state: today < m.start ? 'ahead' : today > m.end ? 'past' : 'now' }))
}
