// The user's own chart, worked out once per birth profile and reused.
import { zoneOffsetAt } from './dates'
import type { Profile } from '../types'
import { birthInputFrom, natalChart, type NatalChart } from './astro'

let cacheKey = ''
let cacheChart: NatalChart | null = null

export function myChart(profile: Profile): NatalChart | null {
  const b = profile.birth
  const key = b ? JSON.stringify([b.date, b.time, b.place?.lat, b.place?.lon, b.place?.tz, b.utcOffset, b.utcOffsetManual, b.zone, b.dateTier, b.timeTier]) : ''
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

/** A saved city is usable only while its current clock matches the phone. */
export function herePlace(profile: Profile, now = new Date()) {
  const place = profile.currentPlace
  if (!place?.tz) return undefined
  try { return Math.abs(zoneOffsetAt(place.tz, now.getTime()) + now.getTimezoneOffset() / 60) < 1 / 60 ? place : undefined }
  catch { return undefined }
}

export function firstName(profile: Profile): string {
  return profile.name.trim().split(/\s+/)[0] || 'there'
}
