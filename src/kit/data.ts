import raw from '../../docs/leaf/prototype/data.js?raw'
import type { Tide } from '../engine/tide'
import type { WindowRow } from '../reading/day'
import type { Face, Level } from '../reading/shared'
import type { DayKey } from '../engine/sky'
import type { LeafPage } from '../parts/Leaf'

export interface DrawingWindow {
  id: string
  a: number
  b: number
  p: number
  kind: WindowRow['kind']
  when: string
  title: string
  state: WindowRow['state']
  why: WindowRow['why']
}
export interface DrawingDay {
  date: string
  key: DayKey
  numeral: number
  weekday: string
  month: string
  lunar: string
  moon: { lit: number; waxing: boolean }
  level: Level
  kind: string
  say: string
  from: number
  to: number
  pts: [number, number][]
  windows: DrawingWindow[]
  meetings: { a: number; b: number }[]
  next: DrawingWindow | null
  do: string[]
  skip: string[]
}
export interface DrawingData {
  today: string
  days: Record<string, DrawingDay>
  people: (Face & { sub: string })[]
}
export const data = JSON.parse(
  raw
    .slice(raw.indexOf('const G =') + 'const G ='.length)
    .trim()
    .replace(/;\s*$/, ''),
) as DrawingData
const time = (iso: string, m: number) => {
  const date = new Date(`${iso}T00:00:00`)
  date.setMinutes(m)
  return date
}
export function adaptDay(d: DrawingDay): {
  page: LeafPage
  tide: Tide
  windows: WindowRow[]
  meetings: { start: Date; end: Date }[]
} {
  return {
    page: {
      date: d.date,
      day: d.key,
      number: d.numeral,
      weekday: d.weekday,
      month: d.month,
      lunar: { text: d.lunar, moon: d.moon },
      kind: { text: d.kind, level: d.level },
      say: d.say,
    },
    tide: {
      date: d.date,
      from: d.from / 60,
      to: d.to / 60,
      points: d.pts.map(([m, level]) => ({ m, t: time(d.date, m).getTime(), level })),
      mean: d.pts.reduce((n, p) => n + p[1], 0) / d.pts.length,
      good: [],
      careful: [],
      sun: null,
      sharp: true,
    },
    windows: d.windows.map((w) => ({
      id: w.id,
      start: time(d.date, w.a),
      end: time(d.date, w.b),
      peak: time(d.date, w.p),
      level: 0,
      kind: w.kind,
      slot: 'work',
      state: w.state,
      when: w.when,
      title: w.title,
      why: w.why,
    })),
    meetings: (d.meetings ?? []).map((m) => ({ start: time(d.date, m.a), end: time(d.date, m.b) })),
  }
}
export const dayAt = (iso: string) => adaptDay(data.days[iso])
