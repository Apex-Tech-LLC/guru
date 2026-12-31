import { toTT } from 'celestine'
import { getMoonPhase, type MoonPhaseName } from 'celestine/events'
import { bodyAt, jdFromDate, norm } from './astro'
import { addDays, parseIsoDate } from './dates'

export interface LatLon { lat: number; lon: number }
export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat'
export type Ruler = 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn'
export type MoonPhaseKey = MoonPhaseName

const DAYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
export const DAY_RULER: Record<DayKey, Ruler> = {
  sun: 'Sun', mon: 'Moon', tue: 'Mars', wed: 'Mercury', thu: 'Jupiter', fri: 'Venus', sat: 'Saturn',
}
const ORDER: Ruler[] = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon']
const RAD = Math.PI / 180
const sunCache = new Map<string, { rise: number; set: number } | null>()

export function dayKey(d: Date | string): DayKey {
  return DAYS[(typeof d === 'string' ? parseIsoDate(d) : d).getDay()]
}

export function sunTimes(day: Date, place: LatLon): { rise: Date; set: Date } | null {
  if (!place || !Number.isFinite(place.lat) || !Number.isFinite(place.lon) || Math.abs(place.lat) > 90) return null
  const noon = new Date(day)
  noon.setHours(12, 0, 0, 0)
  const key = `${noon.getTime()}/${place.lat}/${place.lon}`
  if (sunCache.has(key)) {
    const cached = sunCache.get(key)!
    return cached && { rise: new Date(cached.rise), set: new Date(cached.set) }
  }
  const phi = place.lat * RAD
  const base = Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())
  const event = (setting: boolean): number | null => {
    let guess = noon.getTime()
    // At high latitudes, the declination change before dawn needs refinement.
    for (let i = 0; i < (Math.abs(place.lat) > 50 ? 3 : 1); i++) {
      const jd = jdFromDate(new Date(guess))
      const L = bodyAt('Sun', jd).lon * RAD
      const eps = 23.4393 * RAD
      const dec = Math.asin(Math.sin(eps) * Math.sin(L))
      const ra = Math.atan2(Math.cos(eps) * Math.sin(L), Math.cos(L)) / RAD
      const cosH = (Math.sin(-.833 * RAD) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec))
      if (cosH < -1 || cosH > 1) return null
      const h = Math.acos(cosH) / RAD / 15
      const eot = norm(280.46646 + .98564736 * (jd - 2451545) - ra + 180) - 180
      const solarNoon = base + (12 - place.lon / 15 - eot / 15) * 3600000
      guess = solarNoon + (setting ? h : -h) * 3600000
    }
    return guess
  }
  const rise = event(false), set = event(true)
  const result = rise === null || set === null ? null : { rise, set }
  sunCache.set(key, result)
  if (sunCache.size > 64) sunCache.delete(sunCache.keys().next().value!)
  return result && { rise: new Date(result.rise), set: new Date(result.set) }
}

export function hourRuler(t: Date, place: LatLon): Ruler | null {
  const today = sunTimes(t, place)
  if (!today) return null
  let start: Date, end: Date, first = 0, rulerDay = t
  if (t < today.rise) {
    rulerDay = addDays(t, -1)
    const previous = sunTimes(rulerDay, place)
    if (!previous) return null
    start = previous.set; end = today.rise; first = 12
  } else if (t < today.set) {
    start = today.rise; end = today.set
  } else {
    const next = sunTimes(addDays(t, 1), place)
    if (!next) return null
    start = today.set; end = next.rise; first = 12
  }
  const index = Math.min(11, Math.floor((t.getTime() - start.getTime()) / (end.getTime() - start.getTime()) * 12))
  return ORDER[(ORDER.indexOf(DAY_RULER[dayKey(rulerDay)]) + first + index) % 7]
}

export function moonPhase(t: Date): { key: MoonPhaseKey; lit: number; waxing: boolean } {
  const phase = getMoonPhase(toTT(jdFromDate(t)))
  return { key: phase.phaseName, lit: phase.illumination, waxing: phase.waxing }
}
