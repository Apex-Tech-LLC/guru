import type { DayReading } from '../../reading/day'
import type { MeetingRow, Prep } from '../../reading/people'
import type { askCheckIn } from '../../reading/recap'
import { isoDate } from '../../engine/dates'

export type TodaySection = 'next' | 'check' | 'debrief' | 'todo' | 'advice' | 'hours' | 'tomorrow' | 'reach' | 'goals' | 'dates' | 'lunar' | 'that-day' | 'already'
export interface OrderInput {
  now: Date
  reading: Pick<DayReading, 'date' | 'basis' | 'next' | 'windows'>
  next: Prep | null
  meetings: Pick<MeetingRow, 'id' | 'start' | 'end' | 'state'>[]
  check: ReturnType<typeof askCheckIn>
  debrief: boolean
  /** Today: something is due or late or was ticked today. Another day: something is due on it. */
  todo: boolean
  reach: boolean
  goals: boolean
  dates: boolean
  lunar: boolean
  already: boolean
}

/** The list is also document order. Empty sections never need a placeholder. */
export function orderOf(i: OrderInput): TodaySection[] {
  const { reading: r, now } = i, today = r.date === isoDate(now)
  if (!today) return [
    ...(i.meetings.length || i.todo || r.date > isoDate(now) ? ['that-day' as const] : []),
    ...(r.basis !== 'none' ? ['advice' as const] : []),
    ...(r.windows.length ? ['hours' as const] : []),
  ]
  const evening = now.getHours() >= 17 && !r.next
  const nextToday = !!i.next && i.meetings.some(m => m.id === i.next!.id && m.end > now)
  const urgent = i.meetings.some(m => m.state !== 'past' && m.end > now && +m.start - +now <= 3600000)
  const check = !!i.check && (i.check.when === 'yesterday' ? now.getHours() < 12 : evening)
  const hours = r.windows.some(w => w.end > now)
  const already = i.already ? ['already' as const] : []
  if (evening) return [
    ...(!urgent ? already : []),
    ...(nextToday || urgent ? ['next' as const] : []),
    ...(urgent ? already : []),
    ...(check ? ['check' as const] : []),
    ...(i.debrief ? ['debrief' as const] : []),
    ...(i.todo ? ['todo' as const] : []),
    'tomorrow',
    ...(i.goals ? ['goals' as const] : []),
    ...(i.reach ? ['reach' as const] : []),
    ...(r.basis !== 'none' ? ['advice' as const] : []),
  ]
  return [
    ...(!urgent ? already : []),
    ...(i.next || r.basis !== 'none' || urgent ? ['next' as const] : []),
    ...(urgent ? already : []),
    ...(check ? ['check' as const] : []),
    ...(i.debrief ? ['debrief' as const] : []),
    ...(i.todo ? ['todo' as const] : []),
    ...(r.basis !== 'none' ? ['advice' as const] : []),
    ...(hours ? ['hours' as const] : ['tomorrow' as const]),
    ...(i.reach ? ['reach' as const] : []),
    ...(i.goals ? ['goals' as const] : []),
    ...(i.dates ? ['dates' as const] : []),
    ...(i.lunar ? ['lunar' as const] : []),
  ]
}

/** The section that opens the second column on a wide screen: the first of those that stand on their own, and Tomorrow when reminders are above it, so that the first column does not grow long. */
export function secondColumn(list: TodaySection[]): TodaySection | null {
  const shown = list.filter(section => section !== 'advice')
  const column = shown.find(section => ['reach', 'goals', 'dates', 'lunar'].includes(section) || (section === 'tomorrow' && shown.includes('todo')))
  return column && shown.indexOf(column) > 0 ? column : null
}
