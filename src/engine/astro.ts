// Natal charts, transits and local angles from the celestine ephemeris
// (positions checked against JPL Horizons). Pure maths, no network.
import {
  calculateAngles,
  calculateChart,
  getPosition,
  greenwichMeanSiderealTime,
  localSiderealTime,
  obliquityOfEcliptic,
  toJulianDate,
  toTT,
} from 'celestine'
import type { BirthData, Tier } from '../types'
import { zoneOffsetForLocal } from './dates'

export type SignName =
  | 'Aries'
  | 'Taurus'
  | 'Gemini'
  | 'Cancer'
  | 'Leo'
  | 'Virgo'
  | 'Libra'
  | 'Scorpio'
  | 'Sagittarius'
  | 'Capricorn'
  | 'Aquarius'
  | 'Pisces'

export interface SignInfo {
  name: SignName
  short: string
  element: 'Fire' | 'Earth' | 'Air' | 'Water'
  /** Sun, in plain words: how they come across under pressure. */
  sun: string
  /** Moon, in plain words: what they need to feel settled. */
  moon: string
  /** Rising, in plain words: first impression. */
  rising: string
  /** One "how they tick" line for work. */
  tick: string
  /** How they like to be told things. */
  comms: string
}

export const SIGNS: SignInfo[] = [
  { name: 'Aries', short: 'Ar', element: 'Fire', sun: 'quick to act', moon: 'needs room to move', rising: 'direct and fast', tick: 'Moves fast once there is a clear goal.', comms: 'Short, direct asks. Get to the point.' },
  { name: 'Taurus', short: 'Ta', element: 'Earth', sun: 'steady and patient', moon: 'needs a calm, steady base', rising: 'calm and grounded', tick: 'Trusts what is proven; dislikes being rushed.', comms: 'Concrete numbers and time to think.' },
  { name: 'Gemini', short: 'Ge', element: 'Air', sun: 'curious and quick', moon: 'needs variety and talk', rising: 'bright and chatty', tick: 'Thinks out loud and likes options.', comms: 'Quick back-and-forth; keep it light.' },
  { name: 'Cancer', short: 'Cn', element: 'Water', sun: 'protective and loyal', moon: 'needs a calm base', rising: 'warm but careful', tick: 'Looks after the team first.', comms: 'Lead with care, then the facts.' },
  { name: 'Leo', short: 'Le', element: 'Fire', sun: 'warm and confident', moon: 'needs to feel seen', rising: 'bold and open', tick: 'Gives their best when their work is noticed.', comms: 'Credit first, then the ask.' },
  { name: 'Virgo', short: 'Vi', element: 'Earth', sun: 'careful and exact', moon: 'needs order and a plan', rising: 'neat and measured', tick: 'Wants the detail right before they decide.', comms: 'Clear facts, written down.' },
  { name: 'Libra', short: 'Li', element: 'Air', sun: 'fair and diplomatic', moon: 'needs balance and fairness', rising: 'easy and polite', tick: 'Weighs both sides before answering.', comms: 'A fair, balanced case with options.' },
  { name: 'Scorpio', short: 'Sc', element: 'Water', sun: 'focused and private', moon: 'needs trust before opening up', rising: 'quiet and intense', tick: 'Reads between the lines; values loyalty.', comms: 'Honest and in private.' },
  { name: 'Sagittarius', short: 'Sg', element: 'Fire', sun: 'open and big-picture', moon: 'needs freedom and a reason', rising: 'friendly and frank', tick: 'Says yes to the big idea, then finds the detail.', comms: 'The why first, then the plan.' },
  { name: 'Capricorn', short: 'Cp', element: 'Earth', sun: 'driven and practical', moon: 'needs results and respect', rising: 'serious and capable', tick: 'Decides fast once a date is named.', comms: 'The decision, the cost and the date.' },
  { name: 'Aquarius', short: 'Aq', element: 'Air', sun: 'independent and inventive', moon: 'needs space and ideas', rising: 'friendly but cool', tick: 'Likes new ways of doing things.', comms: 'The idea and the logic behind it.' },
  { name: 'Pisces', short: 'Pi', element: 'Water', sun: 'steady under pressure', moon: 'needs quiet to recharge', rising: 'gentle and open', tick: 'Reads the room before speaking.', comms: 'Gentle framing and time to reflect.' },
]

export function signOf(lon: number): SignInfo {
  return SIGNS[Math.floor(norm(lon) / 30) % 12]
}

export function norm(deg: number): number {
  const m = deg % 360
  return m < 0 ? m + 360 : m
}

export function separation(a: number, b: number): number {
  const d = Math.abs(norm(a) - norm(b))
  return d > 180 ? 360 - d : d
}

export const BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'] as const
export type Body = (typeof BODIES)[number]

/** What each body covers, for Plain English mode. */
export const BODY_PLAIN: Record<string, string> = {
  Sun: 'Core self',
  Moon: 'Feelings',
  Mercury: 'Thinking and talk',
  Venus: 'Taste and ease',
  Mars: 'Drive',
  Jupiter: 'Growth',
  Saturn: 'Duty and limits',
  Uranus: 'Change',
  Neptune: 'Imagination',
  Pluto: 'Deep change',
  Ascendant: 'First impression',
  Midheaven: 'Career direction',
}

export const BODY_SHORT: Record<string, string> = {
  Sun: 'Su',
  Moon: 'Mo',
  Mercury: 'Me',
  Venus: 'Ve',
  Mars: 'Ma',
  Jupiter: 'Ju',
  Saturn: 'Sa',
  Uranus: 'Ur',
  Neptune: 'Ne',
  Pluto: 'Pl',
  Ascendant: 'As',
  Midheaven: 'Mc',
}

export interface Point {
  name: string
  lon: number
  sign: SignName
  degree: number
  house?: number
  retro?: boolean
  tier: Tier
}

export interface NatalChart {
  points: Point[]
  asc?: number
  mc?: number
  cusps?: number[]
  hasTime: boolean
  utcOffset: number
  /** Julian date (UT) of the birth moment used. */
  jd: number
}

export interface BirthInput {
  date: string
  time?: string
  lat?: number
  lon?: number
  utcOffset?: number
  tz?: string
  zone?: string
  utcOffsetManual?: boolean
  dateTier?: Tier
  timeTier?: Tier
}

export function birthInputFrom(b: Partial<BirthData> | undefined): BirthInput | null {
  if (!b?.date) return null
  return {
    date: b.date,
    time: b.time,
    lat: b.place?.lat,
    lon: b.place?.lon,
    tz: b.place?.tz,
    utcOffset: b.utcOffset,
    utcOffsetManual: b.utcOffsetManual,
    zone: b.zone,
    dateTier: b.dateTier ?? 'verified',
    timeTier: b.time ? (b.timeTier ?? 'verified') : 'not_public',
  }
}

export function knownOffset(b: BirthInput): number | undefined {
  if (b.utcOffsetManual !== false && typeof b.utcOffset === 'number' && Number.isFinite(b.utcOffset)) return b.utcOffset
  for (const tz of [b.tz, b.zone]) {
    if (!tz) continue
    const offset = zoneOffsetForLocal(tz, b.date, b.time ?? '12:00')
    if (offset !== undefined) return offset
  }
  return undefined
}

export function resolveOffset(b: BirthInput): number {
  return knownOffset(b) ?? 0
}

function findHouse(lon: number, cusps: number[]): number {
  for (let i = 0; i < 12; i++) {
    const s = cusps[i]
    const e = cusps[(i + 1) % 12]
    const span = norm(e - s)
    if (norm(lon - s) < span) return i + 1
  }
  return 1
}

function jdUT(y: number, m: number, d: number, hour: number, minute: number): number {
  return toJulianDate({ year: y, month: m, day: d, hour, minute, second: 0 })
}

/** Body longitude at a UT Julian date. */
export function bodyAt(body: string, jd: number): { lon: number; speed: number } {
  const p = getPosition(body, toTT(jd))
  return { lon: norm(p.longitude), speed: p.longitudeSpeed }
}

export function jdFromDate(d: Date): number {
  return jdUT(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes() + d.getUTCSeconds() / 60)
}

/** Converts a local birth date/time with offset to a UT Julian date. */
export function birthJd(b: BirthInput, offset = resolveOffset(b)): number {
  const [y, m, d] = b.date.split('-').map(Number)
  const [hh, mm] = (b.time ?? '12:00').split(':').map(Number)
  const ms = Date.UTC(y, m - 1, d, hh, mm) - offset * 3600000
  return jdFromDate(new Date(ms))
}

/** A natal chart. Without a birth time, noon is used and the rising sign is left out. */
export function natalChart(b: BirthInput): NatalChart {
  if (knownOffset(b) === undefined || b.timeTier === 'not_public') b = { ...b, time: undefined }
  const offset = resolveOffset(b)
  const [y, m, d] = b.date.split('-').map(Number)
  const hasTime = Boolean(b.time)
  const [hh, mm] = (b.time ?? '12:00').split(':').map(Number)
  const lat = b.lat ?? 0
  const lon = b.lon ?? 0
  const dateTier = b.dateTier ?? 'verified'
  const timeTier: Tier = hasTime ? (b.timeTier ?? 'verified') : 'not_public'

  const chart = calculateChart(
    { year: y, month: m, day: d, hour: hh, minute: mm, second: 0, timezone: offset, latitude: lat, longitude: lon },
    { houseSystem: 'placidus' },
  )
  const jd = chart.calculated.julianDate
  const cusps = hasTime && b.lat !== undefined ? chart.houses.cusps.map((c) => norm(c.longitude)) : undefined

  // Without a time, a body is only as sure as the date if it stays in one
  // sign for the whole day. The Moon often does not.
  const dayStart = birthJd({ ...b, time: '00:00' }, offset)
  const dayEnd = dayStart + 0.99999

  const points: Point[] = []
  for (const name of BODIES) {
    const pl = chart.planets.find((p) => p.name === name)
    if (!pl) continue
    const l = norm(pl.longitude)
    let tier: Tier = dateTier
    if (!hasTime) {
      const a = signOf(bodyAt(name, dayStart).lon).name
      const e = signOf(bodyAt(name, dayEnd).lon).name
      if (a !== e) tier = dateTier === 'not_public' ? 'not_public' : 'estimated'
    } else if (timeTier === 'estimated' && name === 'Moon') {
      tier = 'estimated'
    }
    points.push({
      name,
      lon: l,
      sign: signOf(l).name,
      degree: Math.floor(l % 30),
      house: cusps ? findHouse(l, cusps) : undefined,
      retro: pl.isRetrograde,
      tier,
    })
  }

  let asc: number | undefined
  let mc: number | undefined
  if (hasTime && b.lat !== undefined) {
    asc = norm(chart.angles.ascendant.longitude)
    mc = norm(chart.angles.midheaven.longitude)
    const angleTier: Tier = timeTier === 'verified' ? dateTier : 'estimated'
    points.push({ name: 'Ascendant', lon: asc, sign: signOf(asc).name, degree: Math.floor(asc % 30), house: 1, tier: angleTier })
    points.push({ name: 'Midheaven', lon: mc, sign: signOf(mc).name, degree: Math.floor(mc % 30), house: 10, tier: angleTier })
  }

  return { points, asc, mc, cusps, hasTime, utcOffset: offset, jd }
}

export function point(chart: NatalChart, name: string): Point | undefined {
  return chart.points.find((p) => p.name === name)
}

/** Sun sign from a month and day only (birth-data tier 1). */
export function sunSignFromMonthDay(month: number, day: number): SignName {
  // Approximate start days of each sign; good for all but cusp days.
  const starts = [20, 19, 21, 20, 21, 21, 23, 23, 23, 23, 22, 22]
  const idx = day >= starts[month - 1] ? month - 1 : (month + 10) % 12
  // idx 0 = sign starting in January (Aquarius)
  return SIGNS[(idx + 10) % 12].name
}

export interface SkyPoint {
  name: string
  lon: number
  speed: number
}

export function skyAt(d: Date, bodies: readonly string[] = BODIES): SkyPoint[] {
  const jd = jdFromDate(d)
  return bodies.map((name) => ({ name, ...bodyAt(name, jd) }))
}

/** Rising and Midheaven for a place at an instant. */
export function anglesAt(d: Date, lat: number, lon: number): { asc: number; mc: number } {
  const jd = jdFromDate(d)
  const lst = localSiderealTime(greenwichMeanSiderealTime(jd), lon)
  const a = calculateAngles(lst, obliquityOfEcliptic(toTT(jd)), lat)
  return { asc: norm(a.ascendant), mc: norm(a.midheaven) }
}

export interface AspectRule {
  type: 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition'
  angle: number
  orb: number
  /** +1 easy, -1 hard, 0 depends on the bodies. */
  feel: number
}

export const ASPECTS: AspectRule[] = [
  { type: 'conjunction', angle: 0, orb: 6, feel: 0 },
  { type: 'sextile', angle: 60, orb: 4, feel: 1 },
  { type: 'square', angle: 90, orb: 5, feel: -1 },
  { type: 'trine', angle: 120, orb: 5, feel: 1 },
  { type: 'opposition', angle: 180, orb: 5, feel: -1 },
]

export function aspectBetween(a: number, b: number, orbScale = 1): { rule: AspectRule; orb: number } | null {
  const sep = separation(a, b)
  for (const rule of ASPECTS) {
    const orb = Math.abs(sep - rule.angle)
    if (orb <= rule.orb * orbScale) return { rule, orb }
  }
  return null
}

export const ASPECT_PLAIN: Record<AspectRule['type'], string> = {
  conjunction: 'joins',
  sextile: 'helps',
  square: 'pushes against',
  trine: 'flows with',
  opposition: 'pulls against',
}

/** Benefic bodies lift a contact; malefic ones make it harder. */
export const NATURE: Record<string, number> = {
  Sun: 0.5,
  Moon: 0.3,
  Mercury: 0.2,
  Venus: 1,
  Mars: -0.8,
  Jupiter: 1,
  Saturn: -1,
  Uranus: -0.4,
  Neptune: -0.3,
  Pluto: -0.5,
  Ascendant: 0.3,
  Midheaven: 0.3,
}

export function formatDegree(lon: number): string {
  const s = signOf(lon)
  return `${s.name} ${Math.floor(norm(lon) % 30)}°`
}
