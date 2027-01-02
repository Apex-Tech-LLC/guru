import type { AppData, MorningKind } from '../types'
import { addDays, daysBetween, isoDate, parseIsoDate, startOfDay } from '../engine/dates'
import { firstName } from '../engine/names'
import { calendarItems, type PlanInput } from '../engine/calendarPlan'
import { dayReading, type DayReading } from '../reading/day'
import { datesAhead } from '../reading/plan'
import { prepFor } from '../reading/people'
import { formatOf } from '../lib/format'
import { commit } from '../state/store'
import { calendarFile, type CalendarItem } from './calendarOut'

/** What every event of GURU points back to. */
export const todayLink = () => typeof location === 'undefined' ? '#/today' : new URL('#/today', location.href).href
export const morningKinds: MorningKind[] = ['brief', 'window', 'prep', 'birthday', 'follow-up', 'date']
export interface MorningPreview { day: DayReading; title: string; body: string; time: string }
export interface ThirtyDays {
  first: string; last: string; remindBefore: number; now: number; preview: MorningPreview | null
  items: { kind: MorningKind; item: CalendarItem }[]
  counts: Record<MorningKind, number>
  rows: Record<MorningKind, string>
}
export function morningTitle(day: DayReading, late = false): string {
  const best = day.windows.find(w => w.kind === 'best')
  return `${day.kind ?? 'Steady day'}${!late && best ? `, best ${best.when}` : ''}`
}
export function firstMorning(data: AppData, now: Date): string {
  const wake = startOfDay(now)
  wake.setMinutes(Math.round(data.settings.waking[0] * 60))
  return isoDate(wake > now ? wake : addDays(wake, 1))
}
export function calendarStart(data: AppData, now: Date) {
  const first = firstMorning(data, now), seen = data.settings.seen['thirty-days']
  const last = seen && /^\d{4}-\d{2}-\d{2}$/.test(seen) ? isoDate(addDays(parseIsoDate(seen), 29)) : null
  const running = last && last >= isoDate(now) ? last : null
  const after = running ? isoDate(addDays(parseIsoDate(running), 1)) : first
  const f = formatOf(data.settings)
  return { first, after, chosen: running && daysBetween(now, parseIsoDate(running)) <= 5 ? after : first,
    question: !!running && after !== first,
    firstLabel: first === isoDate(now) ? 'Today' : 'Tomorrow', afterLabel: f.day(parseIsoDate(after)),
    hint: running ? `Your last file ends on ${f.day(parseIsoDate(running))}.` : '' }
}
export function nearestReminder(value: number): number {
  return [10, 30, 60].reduce((a, b) => Math.abs(value - a) <= Math.abs(value - b) ? a : b)
}
const joined = (parts: string[]) => parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
const names: Record<MorningKind, [string, string]> = {
  brief: ['morning', 'mornings'], window: ['best time', 'best times'], prep: ['meeting', 'meetings'],
  birthday: ['birthday', 'birthdays'], 'follow-up': ['reminder', 'reminders'], date: ['date to remember', 'dates to remember'],
}
export function countKinds(plan: ThirtyDays, kinds: MorningKind[]): string {
  return joined(morningKinds.filter(k => kinds.includes(k) && plan.counts[k]).map(k => `${plan.counts[k]} ${names[k][plan.counts[k] === 1 ? 0 : 1]}`))
}
export function calendarSummary(plan: ThirtyDays, kinds: MorningKind[], data: AppData): string {
  const what = countKinds(plan, kinds), f = formatOf(data.settings)
  return what ? `${what}, from ${f.day(parseIsoDate(plan.first))} to ${f.day(parseIsoDate(plan.last))}. It shows your plan as it is today.` : 'Nothing is in it yet.'
}

/** Calculate all six kinds once; choices only filter this snapshot. */
export function prepareThirtyDays(data: AppData, now: Date, from = firstMorning(data, now), remindBefore = data.settings.remindBefore): ThirtyDays {
  const own = { ...data, people: data.people.filter(p => !p.sample), meetings: data.meetings.filter(m => !m.sample && !m.cancelled), dates: data.dates.filter(d => !d.sample) }
  const hasBirth = !!data.profile.birth?.date && !data.profile.sampleBirth, first = parseIsoDate(from, 0), last = isoDate(addDays(first, 29)), f = formatOf(data.settings)
  const days = hasBirth ? Array.from({ length: 30 }, (_, i) => dayReading(own, addDays(first, i), now)) : []
  const dates: (PlanInput['dates'][number] & { name: string })[] = datesAhead(own, first, 30).map(d => ({ id: d.id, title: d.title, date: d.date, kind: d.kind, name: d.kind === 'birthday' ? firstName(own.people.find(p => p.id === d.personId)!.name) : d.title }))
  const owners = [{ person: null, list: own.reminders }, ...own.people.map(person => ({ person, list: person.followUps }))]
  for (const { person, list } of owners) for (const follow of list) {
    if (follow.doneAt || !follow.due || follow.due < from || follow.due > last || follow.due < isoDate(now) || !follow.text.trim()) continue
    const name = person ? firstName(person.name) : follow.text
    dates.push({ id: follow.id, title: person ? `${name}: ${follow.text}` : follow.text, date: follow.due, at: follow.at, kind: 'follow-up', name })
  }
  const meetings = own.meetings.filter(m => new Date(m.start) >= first && isoDate(new Date(m.start)) <= last && +new Date(m.start) + m.minutes * 60000 > +now)
  const link = todayLink()
  const all = calendarItems({ from, days: days.map(day => {
    const best = day.windows.find(w => w.kind === 'best')
    return { date: day.date, kind: morningTitle(day), say: day.say, best: best ? { start: best.start, end: best.end, what: best.title } : undefined }
  }), wake: data.settings.waking[0], meetings: meetings.map(m => ({ ...m, start: new Date(m.start), line: prepFor(own, m.id, now)?.blocks[0]?.openers[0] })),
  dates, kinds: morningKinds, remindBefore, link }).filter(item => item.allDay ? isoDate(item.start) >= isoDate(now) : item.end > now)
  const items = all.map(item => ({ kind: morningKinds.find(k => item.uid.startsWith(k + '-'))!, item }))
  const counts = Object.fromEntries(morningKinds.map(k => [k, items.filter(i => i.kind === k).length])) as ThirtyDays['counts']
  const rows = Object.fromEntries(morningKinds.map(k => {
    const count = counts[k], item = items.find(i => i.kind === k)?.item
    const date = dates.find(d => item?.uid === `${k}-${d.id}-${d.date}`)
    const when = item ? f.day(item.start) : ''
    return [k, !count ? 'None in these 30 days' : k === 'brief' ? `${f.time(items.find(i => i.kind === 'brief')!.item.start)}, with the kind of day and your best hour`
      : k === 'window' ? `${daysBetween(now, item!.start) === 1 ? 'Tomorrow' : daysBetween(now, item!.start) === 0 ? 'Today' : when} ${f.range(item!.start, item!.end)}`
      : k === 'prep' ? count === 1 ? `${item!.title.replace(/^Prepare for /, '')}, ${when}` : `${count} meetings`
      : count === 1 ? `${date?.name ?? item!.title}, ${when}` : `${count} in these 30 days`]
  })) as ThirtyDays['rows']
  const day = days[0], wake = new Date(first); wake.setMinutes(Math.round(data.settings.waking[0] * 60))
  return { first: from, last, remindBefore, now: +now, items, counts, rows, preview: day ? { day, title: morningTitle(day), body: day.say, time: f.time(wake) } : null }
}
export function selectedItems(plan: ThirtyDays, kinds: MorningKind[], remindBefore: number, now = new Date(plan.now)): CalendarItem[] {
  return plan.items.filter(i => kinds.includes(i.kind)).map(({ kind, item }) => {
    if (kind === 'window') return { ...item, alarms: [remindBefore] }
    if (kind !== 'prep') return item
    const start = new Date(+item.start + (plan.remindBefore - remindBefore) * 60000)
    return { ...item, start, end: new Date(+start + Math.min(10, remindBefore || 10) * 60000) }
  }).filter(item => item.allDay ? isoDate(item.start) >= isoDate(now) : item.end > now)
}
export function calendarChoiceRows(plan: ThirtyDays, minutes: number): Record<MorningKind, string> {
  return { ...plan.rows, prep: plan.counts.prep ? `${plan.rows.prep}, ${reminderLine(minutes)}` : plan.rows.prep }
}
export function reminderLine(minutes: number): string { return `${minutes} minutes before`.replace('60 minutes', '1 hour') }

/** No await before calendarFile: iOS requires the original tap's activation. */
export async function thirtyDays(data: AppData, now: Date, o: { kinds: MorningKind[]; remindBefore: number; from?: string }, ready?: ThirtyDays): Promise<{ result: 'shared' | 'downloaded' | 'cancelled' | 'failed'; count: number }> {
  const plan = ready ?? prepareThirtyDays(data, now, o.from, o.remindBefore), items = selectedItems(plan, o.kinds, o.remindBefore, now)
  if (!items.length) return { result: 'failed', count: 0 }
  const result = await calendarFile(items, 'guru-30-days')
  if (result === 'shared' || result === 'downloaded') commit(d => { d.settings.seen['thirty-days'] = plan.first }, { undo: false })
  return { result, count: items.length }
}
