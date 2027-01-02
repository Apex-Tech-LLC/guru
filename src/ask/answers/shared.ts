// What the answers of writing, memory and talk have in common: who is meant, how a day is named, and who GURU suggests.
import { addDays, daysBetween, dayName, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { framingFor } from '../../engine/framing'
import { callName, possessive } from '../../engine/names'
import { activityHours } from '../../engine/sentence/activity'
import { hourSpan } from '../../engine/tide'
import { daysSinceContact } from '../../engine/people'
import { personSigns, personChart } from '../../engine/synastry'
import { formatOf } from '../../lib/format'
import { hoursOf } from '../../reading/day'
import type { AppData, ChatCard, ChatPick, Meeting, Person } from '../../types'
import { spanWords } from '../phrase'
import { nextQuestions, purposeWords, questionFor, type Question } from '../wording'
import type { Reply, Span, Understood } from '../types'
/** A text without marks and capitals, and đ as d: two spellings of one name or word are the same. */

export const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
export { cap } from '../../reading/shared'
import { cap } from '../../reading/shared'
import { hoursFor, type Time } from '../../reading/times'
import { listOf } from '../../screens/me/say'
import { addRow } from './who'

export const words = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(' ')
/** The people of a question who are still there: somebody may have been deleted since. */

export function livePeople(u: Understood, data: AppData): Person[] {
  return u.people.flatMap(id => data.people.filter(p => p.id === id))
}

export const isWork = (p: Person): boolean => framingFor(p.role) === 'workplace'

export function nameOf(data: AppData, person: Person | string): string {
  const p = typeof person === 'string' ? data.people.find(p => p.id === person) : person
  return p ? callName(data.people, p) : 'Someone'
}
/** One day as a sentence names it: "today", "tomorrow", "Saturday", "Friday, 15 January". A past day has its year only after a year. */

export function dayWord(day: Date, data: AppData, now: Date, on = false, fullPast = false): string {
  const n = daysBetween(now, day), f = formatOf(data.settings)
  const prefix = on ? 'on ' : ''
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n === -1) return 'yesterday'
  if (n >= 2 && n <= 6) return `${prefix}${dayName(day)}`
  if (!fullPast && n <= -2 && n >= -6) return `last ${dayName(day)}`
  return `${prefix}${f.day(day, { weekday: true, year: n > 0 ? day.getFullYear() !== now.getFullYear() : n < -365 })}`
}

export function daySpan(day: Date | string, at?: string): Span {
  const from = typeof day === 'string' ? day : isoDate(day)
  return { kind: 'day', from, to: from, ...(at ? { at } : {}) }
}
/** The question about the day that an answer named. Today keeps its name. */
export const thatDay = (day: Date, now: Date): Question =>
  ({ intent: 'day', when: daySpan(day), ...(isoDate(day) === isoDate(now) ? {} : { again: true as const }) })
/** A reply whose topic is the question itself, with what the answer adds. */

export function reply(u: Understood, text: string, cards: ChatCard[] = [], replies: string[] = [], topic: Partial<Understood> = {}): Reply {
  return { text, cards, replies, topic: { ...u, ...topic } }
}

export const rowsCard = (...items: Extract<ChatCard, { type: 'rows' }>['items']): ChatCard => ({ type: 'rows', items })
/** The first of several meanings that this user can get an answer to: where one falls out, the next one takes its place. */

export function either(data: AppData, now: Date, ...options: Question[]): Question | null {
  return options.find(option => questionFor(option, data, now) !== null) ?? null
}
/** The waking hours of today are over: what the next question asks about is tomorrow. */

export function dayIsOver(data: AppData, now: Date): boolean {
  const [, to] = hourSpan(data.settings.waking)
  return to <= 24 && now.getHours() + now.getMinutes() / 60 >= to
}
/** A best or good hour is still to come today. */

const goodHourLeft = (data: AppData, now: Date): boolean => !dayIsOver(data, now)
  && hoursOf(data, now, now).windows.some(w => w.kind !== 'careful'
    && w.end > now)
/**
 * A question about today that is asked when today has nothing left to ask about is asked about tomorrow. A question about a day or about the plan
 * waits for the waking hours to end; with `hours` a question about a time waits until no good hour is left.
 */

export function ahead(q: Question, data: AppData, now: Date, hours = false): Question {
  const today = !q.when || (q.when.kind === 'day' && q.when.from === isoDate(now) && !q.when.at)
  if (!today || q.unit === 'day' || q.again) return q
  const over = (['day', 'agenda'].includes(q.intent)
    && dayIsOver(data, now))
    || (['best-time', 'good-time'].includes(q.intent)
      && (dayIsOver(data, now)
        || (hours
          && data.profile.birth
          && !goodHourLeft(data, now))))
  return over ? { ...q, when: daySpan(isoDate(addDays(startOfDay(now), 1))) } : q
}
/** What is asked when the questions of an answer all fall out: this user can still get an answer to these. */
const USUAL: Question[] = [{ intent: 'day' }, { intent: 'agenda' }, { intent: 'help' }]
/** The next questions of an answer. Where all of them fall out, the usual ones take their place. */

export function follow(u: Understood, data: AppData, now: Date, ...candidates: (Question | string | null | false | undefined)[]): string[] {
  const ask = (list: (Question | string | null | false | undefined)[]) => nextQuestions(list.map(q => q
    && typeof q === 'object' ? ahead(q, data, now) : q), u, data, now)
  const next = ask(candidates)
  return next.length ? next : ask(USUAL)
}
/** The meeting that runs or comes next, of everybody or of one person. A cancelled one is none. */

export function nextMeeting(data: AppData, now: Date, personId?: string): Meeting | undefined {
  return data.meetings.filter(m => !m.cancelled
    && Date.parse(m.start) + m.minutes * 60000 > now.getTime()
    && (!personId
      || m.attendeeIds.includes(personId)))
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0]
}
/** Somebody with something open: the earliest thing that is due, then the order of the list. */

export function openWith(data: AppData): Person | undefined {
  const due = (p: Person) => p.followUps.filter(f => !f.doneAt).map(f => f.due ?? '9999').sort()[0]
  return data.people.filter(p => due(p) !== undefined).sort((a, b) => due(a).localeCompare(due(b)))[0]
}
const COLLEAGUES = new Set(['coworker', 'report', 'co-founder'])
/** Whom the page of the person can say how to ask: the Sun sign is known. */

const pageCanSay = (p: Person): boolean => !!personSigns(p).sun
/** Friend, relative or colleague without contact for the longest time whose page can say it.
 * Nobody's contact counts as the longest; people in `not` have already been shown. */

export function lookUp(data: AppData, not: string[] = []): Person | undefined {
  return data.people.filter(p => (p.role === 'friend'
    || p.role === 'family'
    || COLLEAGUES.has(p.role))
    && pageCanSay(p)
    && !not.includes(p.id))
    .sort((a, b) => (a.lastContact ?? '').localeCompare(b.lastContact ?? ''))[0]
}
/** A relative, else a friend: the one without contact for the longest time. Nobody from work. */

export function closest(data: AppData): Person | undefined {
  const kin = data.people.filter(p => p.role === 'family' || p.role === 'friend')
  return [...kin].sort((a, b) => Number(b.role === 'family') - Number(a.role === 'family')
    || (a.lastContact ?? '').localeCompare(b.lastContact ?? ''))[0]
}
/** The friend or relative who has not been talked to for at least `days`, the longest first. Never somebody from work. */

export function coldest(data: AppData, now: Date, days = 14): { person: Person; days: number } | undefined {
  const found = data.people.filter(p => p.role === 'friend' || p.role === 'family').flatMap(person => {
    const n = daysSinceContact(person, now)
    return n !== null && n >= days ? [{ person, days: n }] : []
  })
  return found.sort((a, b) => b.days - a.days)[0]
}
/** Boss, client or investor: the one with the next planned meeting, else the latest contact. */

export function timePerson(data: AppData, now: Date): Person | undefined {
  const bosses = data.people.filter(p => p.role === 'boss' || p.role === 'client' || p.role === 'investor')
  const met = bosses.flatMap(p => {
    const m = nextMeeting(data, now, p.id)
    return m ? [{ p, at: Date.parse(m.start) }] : []
  }).sort((a, b) => a.at - b.at)[0]
  return met?.p ?? [...bosses].sort((a, b) => (b.lastContact ?? '').localeCompare(a.lastContact ?? ''))[0]
}
/** "3 January" or "3 January 2026": a day as the user's region writes it, with its year when it is another year. */

export function dateWord(iso: string, data: AppData, now: Date): string {
  const day = parseIsoDate(iso), n = daysBetween(now, day)
  return formatOf(data.settings).day(day, { year: n > 0 ? day.getFullYear() !== now.getFullYear() : n < -365 })
}
/** A time as `spanWords` says it, but a year that is over only has its year after more than a year. */

export function spanText(span: Span, data: AppData, now: Date): string {
  const text = spanWords(span, data, now)
  return span.to <= isoDate(now) && daysBetween(parseIsoDate(span.from), now) <= 365 ? text.replace(/,? \d{4}/g, '') : text
}

export const isToday = (iso: string, now: Date): boolean => iso === isoDate(now)

export const inSpan = (day: string, span: Span): boolean => day >= span.from && day <= span.to
/** The week that follows the one that holds today. */

export function nextWeek(data: AppData, now: Date): Span {
  const week = thisSpan({ kind: 'week', from: '', to: '' }, data, now)
  return { kind: 'week', from: isoDate(addDays(parseIsoDate(week.from), 7)), to: isoDate(addDays(parseIsoDate(week.to), 7)) }
}
/** The month before the one that holds today. */

export function lastMonth(now: Date): Span {
  const first = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  return { kind: 'month', from: isoDate(first), to: isoDate(new Date(first.getFullYear(), first.getMonth() + 1, 0)) }
}
/** The time of the same kind that holds today: the next questions of "last week" go on with "this week". */

export function thisSpan(span: Span, data: AppData, now: Date): Span {
  const today = startOfDay(now), day = isoDate(today)
  switch (span.kind) {
    case 'week': {
      const from = addDays(today, -((today.getDay() - formatOf(data.settings).weekStart + 7) % 7))
      return { kind: 'week', from: isoDate(from), to: isoDate(addDays(from, 6)) }
    }
    case 'month': {
      const [y, m] = day.split('-').map(Number)
      return { kind: 'month', from: `${y}-${String(m).padStart(2, '0')}-01`, to: isoDate(new Date(y, m, 0)) }
    }
    case 'year': return { kind: 'year', from: `${day.slice(0, 4)}-01-01`, to: `${day.slice(0, 4)}-12-31` }
    default: return daySpan(day)
  }
}
const PURPOSE_TITLES = {
  ask: 'Ask for something',
  'hard-talk': 'Have a hard talk',
  'first-meeting': 'Meet someone new',
  sign: 'Sign something',
  launch: 'Launch something',
  travel: 'Travel',
  together: 'Time together',
  start: 'Start something',
  finish: 'Finish something'
}

export function titleFor(u: Understood, data: AppData): string | undefined {
  if (u.purpose === 'hard-talk'
    && u.people.length + u.unknown.length) return `Talk with ${listOf([...u.people.map(id => nameOf(data, id)), ...u.unknown])}`
  if (u.text?.trim()) return /^sign$/i.test(u.text.trim()) ? 'Sign something' : cap(u.text.trim())
  if (u.people.length + u.unknown.length) {
    const work = u.people.some(id => data.people.some(p => p.id === id && isWork(p)))
    return `${work ? 'Talk' : 'Time'} with ${listOf([...u.people.map(id => nameOf(data, id)), ...u.unknown])}`
  }
  return u.purpose ? PURPOSE_TITLES[u.purpose] : undefined
}

export function purposeOf(u: Understood, data: AppData): string {
  const only = onlyPerson(u, data), name = only && nameOf(data, only.id)
  if (!u.people.length && !u.unknown.length && ownHours(u, data)) return 'for it'
  if (!u.purpose) return name && !u.text ? `with ${name}` : ''
  if (u.purpose === 'together' && !name) return ''
  const personal = !['sign', 'launch', 'travel'].includes(u.purpose)
  return purposeWords(u.purpose, personal ? name : undefined)
}

/** The one person a time is looked for with. Nobody when others come too, also those GURU does not know. */
export const onlyPerson = (u: Understood, data: AppData): Person | undefined =>
  u.people.length === 1 && !u.unknown.length ? data.people.find(p => p.id === u.people[0]) : undefined

/** The person whose hours count: the only one, else the first from work. */
export const hoursPerson = (u: Understood, data: AppData): Person | undefined =>
  onlyPerson(u, data) ?? data.people.find(p => u.people.includes(p.id) && isWork(p))

/** The hours of what takes place: lunch is at lunch time. Null when it can be at any hour. */
export const ownHours = (u: Understood, data: AppData): [number, number] | null => activityHours(u.text ?? '', data.settings.waking)

/** The hours in which GURU may recommend a time: those of what takes place, else those of the purpose or the person. */
export function offerHours(u: Understood, data: AppData, person?: Person): [number, number] | undefined {
  const hours = ownHours(u, data), part = u.when?.part
  if (!hours) return hoursFor(data, u.purpose, person)
  if (!part) return hours
  const limits = { morning: [0, 12], midday: [11, 14], afternoon: [12, 18], evening: [18, 24] }[part]
  const from = Math.max(hours[0], limits[0])
  return [from, Math.max(from, Math.min(hours[1], limits[1]))]
}

export const pickOf = (w: Time, text?: string): ChatPick => ({
  date: isoDate(w.start),
  start: w.start.toISOString(),
  end: w.end.toISOString(),
  kind: w.kind,
  ...(text ? { text } : {})
})

export function missingPerson(u: Understood, data: AppData): { text: string; cards: ChatCard[] } {
  if (u.people.length + u.unknown.length > 1) return { text: 'I can only match one person at a time, so these are your own good hours.', cards: [] }
  const p = data.people.find(p => p.id === u.people[0]), name = p ? nameOf(data, p.id) : u.unknown[0]
  if (!name) return { text: '', cards: [] }
  if (!p) return { text: `I used only your hours, because ${name} is not in People yet.`, cards: [addRow(name)] }
  if (personChart(p)) return { text: '', cards: [] }
  const year = !!p.birth?.monthDay
  return {
    text: `I used only your hours, because ${possessive(name)} ${year ? 'birth year' : 'birthday'} is missing.`,
    cards: [birthRow(p, year)]
  }
}

export const birthRow = (p: Person, year = false): ChatCard => ({
  type: 'rows',
  items: [{
    icon: 'people',
    title: year ? 'Add the birth year' : 'Add the birthday',
    to: { sheet: 'person', id: p.id, values: { field: year ? 'year' : 'birthday' } }
  }]
})

export function personQuestion(u: Understood, data: AppData, now: Date): Question {
  const id = u.people[0], p = data.people.find(p => p.id === id)
  const meeting = framingFor(p?.role) === 'workplace'
    && data.meetings.some(m => !m.cancelled
      && new Date(m.start) >= now
      && m.attendeeIds.length === 1
      && m.attendeeIds.includes(id))
  if (u.purpose === 'hard-talk' && !meeting) return { intent: 'person', people: [id], situation: 'bad-news' }
  if (u.purpose === 'together' && p?.role === 'family') return { intent: 'open', people: [id] }
  if (meeting) return { intent: 'prep', people: [id] }
  return { intent: 'person', people: [id], situation: 'ask' }
}

export function timeNext(u: Understood, data: AppData, now: Date, picks: ChatPick[]): Question[] {
  const first = picks[0], day = first ? parseIsoDate(first.date) : now
  const title = titleFor(u, data), named = !!u.when && u.when.from === u.when.to
  if (!first) return [
    { intent: 'agenda', when: u.when },
    ...(u.people.length === 1 ? [personQuestion(u, data, now)] : []),
    { intent: 'day', when: daySpan(addDays(now, 1)) },
    { intent: 'help' }
  ]
  const days = u.unit === 'day'
    || u.of !== 'good-time'
    && !!u.purpose
    && ['sign', 'launch', 'travel', 'start', 'first-meeting'].includes(u.purpose)
    && !u.people.length
  const more: Question = { intent: 'other', of: 'best-time', ...(days ? { unit: 'day' } : {}) }
  const save: Question = { intent: 'save', of: 'best-time' }
  if (!title) return [
    { intent: 'why', of: 'best-time', again: true },
    { intent: 'best-time', when: daySpan(addDays(day, 1)) },
    { intent: 'agenda', when: daySpan(day) }
  ]
  // A planned meeting at a weak hour stands beside a better time, and that one can be kept.
  if (first?.meetingId && picks[1] && (first.kind === 'careful' || first.kind === 'even')) return [save, personQuestion(u, data, now), more]
  if (first?.meetingId) return [personQuestion(u, data, now), { intent: 'person', people: u.people, situation: 'disagree' }, more]
  if (first?.kind === 'even'
    && u.people.length === 1) return [{ ...more, unit: 'day' }, personQuestion(u, data, now), { intent: 'day', when: daySpan(day) }]
  if (u.people.length === 1 && personChart(data.people.find(p => p.id === u.people[0])!)) return [save, personQuestion(u, data, now), more]
  if (u.people.length === 1) return [save, more, { intent: 'open', people: u.people }]
  if (days) return [save, more, thatDay(day, now)]
  return [save, more, { intent: named ? 'day' : 'agenda', when: daySpan(day) }]
}
