import { addDays, isoDate, parseIsoDate } from './dates'
import type { MorningKind } from '../types'
import type { CalendarItem } from '../services/calendarOut'
export type { CalendarItem } from '../services/calendarOut'

// There is no dependency on state or readings.
export interface PlanInput {
  days: { date: string; kind: string; say: string; best?: { start: Date; end: Date; what: string } }[]
  from?: string
  wake: number
  meetings: { id: string; title: string; start: Date; minutes: number; place?: string; line?: string }[]
  /** `at`, the hour of a reminder: then it is an entry of 15 minutes that rings at its start, else one for the whole day. */
  dates: { id: string; title: string; date: string; at?: string; kind: 'birthday' | 'follow-up' | 'date' }[]
  kinds: MorningKind[]
  remindBefore: number
  link: string
}

/** The one event of a reminder, for the 30-day file and for "Put it in my calendar too", so that the two never stand twice in a calendar. */
export function reminderItem(r: { id: string; title: string; date: string; at?: string }, link: string): CalendarItem {
  const uid = `follow-up-${r.id}-${r.date}`
  if (!r.at) {
    const start = parseIsoDate(r.date, 0)
    return { uid, title: r.title, start, end: addDays(start, 1), allDay: true, note: link }
  }
  const [hour, minute] = r.at.split(':').map(Number), start = parseIsoDate(r.date, hour, minute)
  return { uid, title: r.title, start, end: new Date(+start + 15 * 60000), note: link, alarms: [0] }
}

/** A snapshot of the first 30 calendar days, with stable IDs for each item. */
export function calendarItems(input: PlanInput): CalendarItem[] {
  const days = [...input.days].sort((a, b) => a.date.localeCompare(b.date))
  const from = input.from ?? days[0]?.date
  if (!from) return []
  const to = isoDate(addDays(parseIsoDate(from), 30))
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
    if (date.kind === 'follow-up') { items.push(reminderItem(date, input.link)); continue }
    const start = parseIsoDate(date.date, 0)
    items.push({ uid: `${date.kind}-${date.id}-${date.date}`, title: date.title, start, end: addDays(start, 1), allDay: true, note: input.link })
  }
  return [...new Map(items.map(i => [i.uid, i])).values()].sort((a, b) => +a.start - +b.start || a.uid.localeCompare(b.uid))
}
