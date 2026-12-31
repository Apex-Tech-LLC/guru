import type { NatalChart } from './astro'
import { dayIndex, type DayIndex } from './day'
import { addDays, daysBetween, isoDate } from './dates'
import { moonPhase, type LatLon } from './sky'
import { dayTide, type TideWindow } from './tide'
import type { Tuning } from './track'

export type Purpose = 'ask' | 'hard-talk' | 'first-meeting' | 'sign' | 'launch' | 'travel' | 'together' | 'start' | 'finish'
export interface DatePick { date: string; index: DayIndex; window: TideWindow | null; fit: number; reasons: string[]; caution?: string }

const TARGETS: Record<Purpose, string[]> = {
  ask: ['Jupiter', 'Venus', 'Sun'], 'hard-talk': ['Mercury', 'Saturn'], 'first-meeting': ['Venus', 'Ascendant'],
  sign: ['Mercury', 'Saturn', 'Jupiter'], launch: ['Sun', 'Midheaven', 'Jupiter'], travel: ['Mercury', 'Jupiter'],
  together: ['Venus', 'Moon'], start: ['Mars', 'Sun'], finish: ['Saturn'],
}
const REASON: Record<string, string> = {
  Sun: 'Put your name on the decision', Moon: 'Make time for a talk at home', Mercury: 'Get the details in writing',
  Venus: 'Make the ask in person', Mars: 'Start the hard task', Jupiter: 'Ask for the bigger version',
  Saturn: 'Finish the paperwork', Ascendant: 'Introduce yourself first', Midheaven: 'Show the work you finished',
}
interface Input {
  chart: NatalChart; place?: LatLon | null; purpose: Purpose; from: Date; days: number; weekdays?: number[]
  person?: { chart: NatalChart | null; place?: LatLon | null }; tune?: Tuning; count?: number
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
      const target = TARGETS[input.purpose].includes(p.to) ? p.to : TARGETS[input.purpose].includes(p.from) ? p.from : undefined
      if (target) contributions.set(target, (contributions.get(target) ?? 0) + p.value)
    }
    let fit = index.score + [...contributions.values()].reduce((sum, value) => sum + value, 0)
    const reasons = [...contributions].sort((a, b) => b[1] - a[1]).map(([body, value]) => ({ value, text: `${REASON[body]} (+${value.toFixed(1)})` }))
    reasons.push({ value: index.score / 10, text: `Day score: ${index.score} out of 100` })
    const noon = new Date(day); noon.setHours(12, 0, 0, 0)
    if (input.purpose === 'start' || input.purpose === 'finish') {
      const phase = moonPhase(noon), suitable = input.purpose === 'start' ? phase.waxing : !phase.waxing
      if (suitable) {
        fit += 8
        reasons.push({ value: 8, text: input.purpose === 'start' ? 'More room to begin (+8)' : 'More room to finish (+8)' })
      }
    }
    let caution: string | undefined
    if (['sign', 'launch', 'travel'].includes(input.purpose) && index.parts.some(p => p.aspect === 'retrograde')) {
      fit -= input.purpose === 'sign' ? 20 : 12
      caution = 'Check dates and amounts twice.'
    }
    if (input.person?.chart) {
      const other = dayIndex(input.person.chart, day)
      const value = (other.score - 50) * .3
      fit += value
      reasons.push({ value: Math.abs(value), text: `Their day score: ${other.score} out of 100` })
    }
    candidates.push({ day, pick: { date: isoDate(day), index, window: null, fit,
      reasons: reasons.sort((a, b) => b.value - a.value).slice(0, 3).map(r => r.text), ...(caution ? { caution } : {}) } })
  }
  candidates.sort((a, b) => b.pick.fit - a.pick.fit || a.day.getTime() - b.day.getTime())
  const picked: { day: Date; pick: DatePick }[] = [], reasonSets = new Set<string>()
  for (const candidate of candidates) {
    if (picked.length >= (input.count ?? 3)) break
    const reasonKey = candidate.pick.reasons.join('|')
    if (reasonSets.has(reasonKey) || picked.some(p => Math.abs(daysBetween(p.day, candidate.day)) < 2)) continue
    const tide = dayTide(input.chart, candidate.day, input.place ?? undefined, { tune: input.tune })
    const available = tide.good.filter(w => w.start >= input.from)
    candidate.pick.window = available[0] ?? null
    picked.push(candidate); reasonSets.add(reasonKey)
  }
  return picked.map(p => p.pick)
}
