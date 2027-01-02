// What the answers of writing, memory and talk have in common: who is meant, how a day is named, and who GURU suggests.
import { addDays, daysBetween, dayName, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { framingFor } from '../../engine/framing'
import { callName } from '../../engine/names'
import { daysSinceContact } from '../../engine/people'
import { personSigns } from '../../engine/synastry'
import { formatOf } from '../../lib/format'
import type { AppData, ChatCard, Meeting, Person } from '../../types'
import { spanWords } from '../phrase'
import { nextQuestions, questionFor, type Question } from '../wording'
import type { Reply, Span, Understood } from '../types'

export const cap = (text: string): string => text.replace(/^\p{L}/u, first => first.toUpperCase())
export const words = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(' ')

/** The people of a question who are still there: somebody may have been deleted since. */
export function livePeople(u: Understood, data: AppData): Person[] {
  return u.people.flatMap(id => data.people.filter(p => p.id === id))
}
export const isWork = (p: Person): boolean => framingFor(p.role) === 'workplace'
export const nameOf = (data: AppData, p: Person): string => callName(data.people, p)

/** One day as a sentence names it: "today", "tomorrow", "Saturday", "Friday, 15 January". A past day has its year only after a year. */
export function dayWord(day: Date, data: AppData, now: Date, on = false): string {
  const n = daysBetween(now, day), f = formatOf(data.settings), prefix = on ? 'on ' : ''
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n === -1) return 'yesterday'
  if (n >= 2 && n <= 6) return `${prefix}${dayName(day)}`
  if (n <= -2 && n >= -6) return `last ${dayName(day)}`
  return `${prefix}${f.day(day, { weekday: true, year: n > 0 ? day.getFullYear() !== now.getFullYear() : n < -365 })}`
}

export const daySpan = (from: string, at?: string): Span => ({ kind: 'day', from, to: from, ...(at ? { at } : {}) })

/** A reply whose topic is the question itself, with what the answer adds. */
export function reply(u: Understood, text: string, cards: ChatCard[] = [], replies: string[] = [], topic: Partial<Understood> = {}): Reply {
  return { text, cards, replies, topic: { ...u, ...topic } }
}

export const rowsCard = (...items: Extract<ChatCard, { type: 'rows' }>['items']): ChatCard => ({ type: 'rows', items })

/** The first of several meanings that this user can get an answer to: where one falls out, the next one takes its place. */
export function either(data: AppData, now: Date, ...options: Question[]): Question | null {
  return options.find(option => questionFor(option, data, now) !== null) ?? null
}

/** The next questions of an answer. */
export const follow = (u: Understood, data: AppData, now: Date, ...candidates: (Question | string | null | false | undefined)[]): string[] => nextQuestions(candidates, u, data, now)

/** The meeting that runs or comes next, of everybody or of one person. A cancelled one is none. */
export function nextMeeting(data: AppData, now: Date, personId?: string): Meeting | undefined {
  return data.meetings.filter(m => !m.cancelled && Date.parse(m.start) + m.minutes * 60000 > now.getTime() && (!personId || m.attendeeIds.includes(personId)))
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

/** Friend, relative or colleague without contact for the longest time whose page can say it, not one of `not`. Nobody's contact counts as the longest. */
export function lookUp(data: AppData, not: string[] = []): Person | undefined {
  return data.people.filter(p => (p.role === 'friend' || p.role === 'family' || COLLEAGUES.has(p.role)) && pageCanSay(p) && !not.includes(p.id))
    .sort((a, b) => (a.lastContact ?? '').localeCompare(b.lastContact ?? ''))[0]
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
  const met = bosses.flatMap(p => { const m = nextMeeting(data, now, p.id); return m ? [{ p, at: Date.parse(m.start) }] : [] }).sort((a, b) => a.at - b.at)[0]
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
    case 'week': { const from = addDays(today, -((today.getDay() - formatOf(data.settings).weekStart + 7) % 7)); return { kind: 'week', from: isoDate(from), to: isoDate(addDays(from, 6)) } }
    case 'month': { const [y, m] = day.split('-').map(Number); return { kind: 'month', from: `${y}-${String(m).padStart(2, '0')}-01`, to: isoDate(new Date(y, m, 0)) } }
    case 'year': return { kind: 'year', from: `${day.slice(0, 4)}-01-01`, to: `${day.slice(0, 4)}-12-31` }
    default: return daySpan(day)
  }
}
