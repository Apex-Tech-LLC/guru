import { addDays, isoDate, parseIsoDate } from './dates'
import type { CalendarItem } from '../services/calendarOut'
export type { CalendarItem } from '../services/calendarOut'

// Kept local until D1 supplies MorningKind. There is no dependency on state or readings.
type MorningKind = 'brief' | 'window' | 'prep' | 'birthday' | 'follow-up' | 'date'
export interface PlanInput {
  days: { date: string; kind: string; say: string; best?: { start: Date; end: Date; what: string } }[]
  wake: number
  meetings: { id: string; title: string; start: Date; minutes: number; place?: string; line?: string }[]
  dates: { id: string; title: string; date: string; kind: 'birthday' | 'follow-up' | 'date' }[]
  kinds: MorningKind[]
  remindBefore: number
  link: string
}

/** A snapshot of the first 30 calendar days, with stable IDs for each item. */
export function calendarItems(input: PlanInput): CalendarItem[] {
  const days = [...input.days].sort((a, b) => a.date.localeCompare(b.date))
  if (!days.length) return []
  const from = days[0].date, to = isoDate(addDays(parseIsoDate(from), 30))
  const within = (day: string) => day >= from && day < to
  const items: CalendarItem[] = []
  const kinds = new Set(input.kinds)
  const note = (...parts: (string | undefined)[]) => parts.filter(Boolean).join('\n\n')
  const atWake = (date: string) => {
    const d = parseIsoDate(date, 0)
    const minutes = Math.round(Math.max(0, Math.min(24, input.wake)) * 60)
    d.setHours(0, minutes, 0, 0)
    return d
  }
  for (const day of days.filter(d => within(d.date))) {
    if (kinds.has('brief')) {
      const start = atWake(day.date)
      items.push({ uid: `brief-${day.date}`, title: day.kind, start, end: new Date(+start + 10 * 60000), note: note(day.say, input.link), alarms: [0] })
    }
    if (kinds.has('window') && day.best) {
      items.push({ uid: `window-${day.date}`, title: `Best time for ${day.best.what}`, start: new Date(day.best.start), end: new Date(day.best.end), note: note(day.say, input.link), alarms: [input.remindBefore] })
    }
  }
  if (kinds.has('prep')) for (const m of input.meetings.filter(m => within(isoDate(m.start)))) {
    const before = Math.max(0, input.remindBefore)
    const start = new Date(+m.start - before * 60000)
    items.push({ uid: `prep-${m.id}`, title: `Prepare for ${m.title}`, start, end: new Date(+start + Math.min(10, before || 10) * 60000), place: m.place, note: note(m.line, input.link), alarms: [0] })
  }
  for (const date of input.dates.filter(d => within(d.date) && kinds.has(d.kind))) {
    const start = parseIsoDate(date.date, 0)
    items.push({ uid: `${date.kind}-${date.id}-${date.date}`, title: date.title, start, end: addDays(start, 1), allDay: true, note: input.link })
  }
  return [...new Map(items.map(i => [i.uid, i])).values()].sort((a, b) => +a.start - +b.start || a.uid.localeCompare(b.uid))
}
