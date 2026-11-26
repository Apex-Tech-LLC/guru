// The user's own chart, worked out once per birth profile and reused.
import type { Profile } from '../types'
import { birthInputFrom, natalChart, type NatalChart } from './astro'

let cacheKey = ''
let cacheChart: NatalChart | null = null

export function myChart(profile: Profile): NatalChart | null {
  const b = profile.birth
  const key = b ? JSON.stringify([b.date, b.time, b.place?.lat, b.place?.lon, b.place?.tz, b.utcOffset, b.dateTier, b.timeTier]) : ''
  if (key === cacheKey) return cacheChart
  cacheKey = key
  const input = birthInputFrom(b)
  try {
    cacheChart = input ? natalChart(input) : null
  } catch {
    cacheChart = null
  }
  return cacheChart
}

/** Where the user is now, for local hours. Falls back to the birth place. */
export function herePlace(profile: Profile): { lat: number; lon: number } | undefined {
  return profile.currentPlace ?? profile.birth?.place
}

export function firstName(profile: Profile): string {
  return profile.name.trim().split(/\s+/)[0] || 'there'
}
