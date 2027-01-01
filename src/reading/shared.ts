import type { AppData, Meeting } from '../types'
import type { NatalChart } from '../engine/astro'
import type { DayIndex, Part } from '../engine/day'
import { addDays, startOfDay } from '../engine/dates'
import { myChart, herePlace } from '../engine/profile'
import type { DayKey, LatLon } from '../engine/sky'
import { tuning, type Tuning } from '../engine/track'
import { formatOf, type Format } from '../lib/format'
import type { ReasonCopy } from '../content/why'
import { PEOPLE_WORDS } from '../content/prep'

export type Basis = 'full' | 'date' | 'none'
export type Quality = DayIndex['quality']
export type Level = 0 | 1 | 2 | 3 | 4
export type HourKind = 'best' | 'good' | 'even' | 'careful'
export type State = 'past' | 'now' | 'ahead'
export interface WhyRow { id: string; text: string; value: number; term?: string }
export interface Face { id: string; name: string; first: string; initials: string; key: DayKey | 'blank' }
export interface Reader {
  data: AppData; now: Date; basis: Basis; chart: NatalChart | null; place: LatLon | null
  f: Format; astro: boolean; seed: string; tuneFor(day: Date): Tuning
}

/** The title exactly as typed. A meeting saved without one still needs a name on the screen. */
export const titleOf = (m: Pick<Meeting, 'title'>) => m.title.trim() ? m.title : PEOPLE_WORDS.title

export function readerOf(data: AppData, now: Date): Reader {
  const chart = myChart(data.profile)
  const tunes = new Map<number, Tuning>()
  return { data, now, chart, basis: chart ? chart.hasTime ? 'full' : 'date' : 'none',
    place: herePlace(data.profile, now) ?? null, f: formatOf(data.settings),
    astro: data.settings.readingStyle === 'astro', seed: data.profile.birth?.date ?? 'guru',
    // Freeze a leaf's evidence before the previous day begins, including corrections.
    tuneFor: day => {
      const date = Math.min(dayNumber(day), dayNumber(now) + 2)
      let tune = tunes.get(date)
      if (!tune) {
        const before = addDays(startOfDay(now), date - dayNumber(now) - 1)
        const recorded = data.pulses.filter(p => new Date(p.at) < before && new Date(p.at) <= now)
        tune = chart ? tuning(chart, recorded, before) : {}
        tunes.set(date, tune)
      }
      return tune
    },
  }
}

export const dayNumber = (d: Date): number => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
export const kindOf = (quality: Quality): string => `${cap(quality)} day`
export const atHour = (day: Date, hour: number): Date => { const d = new Date(day); d.setHours(0, hour * 60, 0, 0); return d }
export const levelOf = (ix: Pick<DayIndex, 'quality' | 'score'>): Level => ix.quality === 'slow' ? ix.score < 23 ? 0 : 1 : ix.quality === 'steady' ? 2 : ix.score < 78.5 ? 3 : 4

/** Sum competing influences before choosing either the words or their signed bar. */
export function sumsOf(parts: Part[], keys: object): [string, number][] {
  const sum = new Map<string, number>()
  for (const p of parts) if (p.to !== 'retrograde' && Object.hasOwn(keys, p.to)) sum.set(p.to, (sum.get(p.to) ?? 0) + p.value)
  return [...sum].filter(([, v]) => Math.abs(v) > 1e-9).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
}

export function whyRows(parts: Part[], copy: Record<string, ReasonCopy>, astro: boolean): WhyRow[] {
  const sums = sumsOf(parts, copy), max = Math.abs(sums[0]?.[1] ?? 1)
  return sums.map(([point, value]) => ({ id: point, text: copy[point][value > 0 ? 'up' : 'down'], value: Math.round(100 * value / max), ...(astro ? { term: point } : {}) }))
}
