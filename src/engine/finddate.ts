import type { NatalChart } from './astro'
import { dayIndex, type DayIndex } from './day'
import { addDays, daysBetween, isoDate } from './dates'
import { moonPhase, type LatLon } from './sky'
import { hourSpan, dayTide, type TideWindow } from './tide'
import type { Tuning } from './track'

export type Purpose = 'ask' | 'hard-talk' | 'first-meeting' | 'sign' | 'launch' | 'travel' | 'together' | 'start' | 'finish'
export interface DateReason { body: string; value: number }
export interface DatePick { date: string; index: DayIndex; window: TideWindow | null; fit: number; reasons: DateReason[]; retrograde: boolean }

const TARGETS: Record<Purpose, string[]> = {
  ask: ['Jupiter', 'Venus', 'Sun'], 'hard-talk': ['Mercury', 'Saturn'], 'first-meeting': ['Venus', 'Ascendant'],
  sign: ['Mercury', 'Saturn', 'Jupiter'], launch: ['Sun', 'Midheaven', 'Jupiter'], travel: ['Mercury', 'Jupiter'],
  together: ['Venus', 'Moon'], start: ['Mars', 'Sun'], finish: ['Saturn'],
}
interface Input {
  chart: NatalChart; place?: LatLon | null; purpose?: Purpose; from: Date; days: number; weekdays?: number[]
  hours?: [number, number]; workHours?: [number, number]; workdays?: number[]; within?: [number, number]
  person?: { chart: NatalChart | null; place?: LatLon | null }; tune?: Tuning; count?: number
  available?: (day: Date) => boolean
  windows?: boolean
}

export function findDates(input: Input): DatePick[] {
  const candidates: { day: Date; pick: DatePick }[] = []
  for (let i = 0; i < Math.max(0, Math.floor(input.days)); i++) {
    const day = addDays(input.from, i)
    if (input.weekdays && !input.weekdays.includes(day.getDay())) continue
    const index = dayIndex(input.chart, day, input.tune)
    const contributions = new Map<string, number>()
    for (const p of index.parts) {
      if (p.value <= 0 || p.aspect === 'retrograde') continue
      const targets = input.purpose ? TARGETS[input.purpose] : []
      const target = targets.includes(p.to) ? p.to : targets.includes(p.from) ? p.from : undefined
      if (target) contributions.set(target, (contributions.get(target) ?? 0) + p.value)
    }
    let fit = index.score + [...contributions.values()].reduce((sum, value) => sum + value, 0)
    const reasons: DateReason[] = [...contributions].map(([body, value]) => ({ body, value }))
    reasons.push({ body: 'Day', value: index.score - 50 })
    const noon = new Date(day); noon.setHours(12, 0, 0, 0)
    if (input.purpose === 'start' || input.purpose === 'finish') {
      const phase = moonPhase(noon), suitable = input.purpose === 'start' ? phase.waxing : !phase.waxing
      if (suitable) {
        fit += 8
        reasons.push({ body: 'Phase', value: 8 })
      }
    }
    const retrograde = index.parts.some(p => p.from === 'Mercury' && p.aspect === 'retrograde')
    if (input.purpose && ['sign', 'launch', 'travel'].includes(input.purpose) && retrograde) {
      fit -= input.purpose === 'sign' ? 20 : 12
    }
    if (input.person?.chart) {
      const other = dayIndex(input.person.chart, day)
      const value = other.score - 50
      fit += value
      reasons.push({ body: 'Person', value })
    }
    candidates.push({ day, pick: { date: isoDate(day), index, window: null, fit,
      reasons: reasons.sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 3), retrograde } })
  }
  const count = Math.max(0, Math.min(candidates.length, Math.floor(input.count ?? 3)))
  const weight = candidates.map(c => c.pick.fit + (input.available?.(c.day) ? 10000 : 0))
  // Cardinality comes before fit: a greedy high score can consume both neighbours of a needed date.
  const previous = candidates.map((c, i) => {
    let j = i - 1
    while (j >= 0 && daysBetween(candidates[j].day, c.day) < 2) j--
    return j + 1
  })
  const dp = Array.from({ length: candidates.length + 1 }, () => Array<number>(count + 1).fill(-Infinity))
  for (const row of dp) row[0] = 0
  for (let i = 1; i <= candidates.length; i++) for (let k = 1; k <= count; k++)
    dp[i][k] = Math.max(dp[i - 1][k], dp[previous[i - 1]][k - 1] + weight[i - 1])
  let k = count, i = candidates.length
  while (k && dp[i][k] === -Infinity) k--
  const picked: typeof candidates = []
  while (i && k) {
    if (dp[i][k] === dp[i - 1][k]) { i--; continue }
    picked.push(candidates[i - 1]); i = previous[i - 1]; k--
  }
  for (const candidate of input.windows === false ? [] : picked) {
    const tide = dayTide(input.chart, candidate.day, input.place ?? undefined, {
      from: input.hours?.[0], to: input.hours?.[1], workHours: input.workHours, workdays: input.workdays, tune: input.tune,
    })
    const within = input.within && hourSpan(input.within).map(hour => {
      const boundary = new Date(candidate.day)
      boundary.setHours(0, hour * 60, 0, 0)
      return boundary
    })
    candidate.pick.window = tide.good.find(w => w.start >= input.from && (!within || (w.start >= within[0] && w.end <= within[1]))) ?? null
  }
  return picked.sort((a, b) => (input.available ? Number(input.available(b.day)) - Number(input.available(a.day)) : 0)
    || b.pick.fit - a.pick.fit || a.day.getTime() - b.day.getTime()).map(p => p.pick)
}
