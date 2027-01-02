// A meeting as a draft: the line is read by the sentence reader, the hour is judged by `verdict.ts`, and the next questions are those of the hour.
import { WRITE } from '../../content/say'
import { addDays, hhmm, startOfDay } from '../../engine/dates'
import { formatOf } from '../../lib/format'
import { workWeek } from '../../reading/times'
import { listOf } from '../../screens/me/say'
import type { AppData, ChatCard, Draft, Person } from '../../types'
import { readLine } from '../context'
import type { Understood } from '../types'
import type { Question } from '../wording'
import type { Made } from './drafts'
import { headingOf } from './heading'
import { daySpan, dayWord, isWork, offerHours, ownHours } from './shared'
import { after, changeTo, judge, offers, type How, type Spot, type Verdict } from './verdict'

type MeetingDraft = Extract<Draft, { kind: 'meeting' }>
/** A meeting before it is written down: the day and hour as a date, the people that are there and the names that are not. */
export interface Meet { title: string; start: Date; minutes: number; people: string[]; unknown: string[]; place?: string }

export const draftOf = (m: Meet): MeetingDraft => ({ kind: 'meeting', title: m.title, start: m.start.toISOString(), minutes: m.minutes, personIds: m.people, names: m.unknown, ...(m.place ? { place: m.place } : {}) })
export const meetOf = (d: MeetingDraft): Meet => ({ title: d.title, start: new Date(d.start), minutes: d.minutes, people: d.personIds, unknown: d.names, ...(d.place ? { place: d.place } : {}) })

const bareU = (text: string | undefined, people: string[] = []): Understood => ({ intent: 'meeting', people, unknown: [], unsure: [], ...(text ? { text } : {}) })
const there = (m: Meet, data: AppData): Person[] => m.people.flatMap(id => data.people.filter(p => p.id === id))

/** Where the meeting lies, and in which hours a better time may be offered for it. */
export function spotOf(m: Meet, data: AppData): Spot {
  const work = there(m, data).find(isWork), u = bareU(m.title)
  return { start: m.start, minutes: m.minutes, within: offerHours(u, data, work), forIt: ownHours(u, data) !== null }
}

const count = (text: string): number => text.match(/[.?](?=\s|$)/g)?.length ?? 0
/** The sentences in their order, at most three. What is less important falls away first: the better time, then the next meeting. */
export function fit(parts: [string | undefined, number][]): string {
  const list = parts.filter((p): p is [string, number] => !!p[0])
  while (list.reduce((n, [text]) => n + count(text), 0) > 3) {
    const drop = list.reduce((a, b, i) => b[1] > list[a][1] ? i : a, 0)
    if (!list[drop][1]) break
    list.splice(drop, 1)
  }
  return list.map(([text]) => text).join(' ')
}

/** The sentence about the names that GURU does not know. */
export const strangersOf = (m: Meet): string | undefined => m.unknown.length ? WRITE.meeting.strangers(listOf(m.unknown), m.unknown.length > 1) : undefined

/** What GURU says: first what it chose or cannot keep, then what it thinks of the hour, the next meeting, and the names it does not know. */
export function sentencesOf(lead: string[], v: Verdict, m: Meet): string {
  return fit([...lead.map((text): [string, number] => [text, 0]), [v.hour, 0], [v.better?.text, 2], [v.next, 1], [strangersOf(m), 0]])
}

/** The day after a day, or the workday after it when somebody from work is there. */
export function nextDay(day: Date, people: Person[], data: AppData): Date {
  const work = people.some(isWork), days = workWeek(data.settings)
  let next = addDays(startOfDay(day), 1)
  for (let i = 0; i < 7 && work && !days.includes(next.getDay()); i++) next = addDays(next, 1)
  return next
}

/** `named`: the user gave the hour. `chosen`: GURU did. `hour`: the user changed the hour of the day. */
export type Shape = 'named' | 'chosen' | 'hour'

/** The next questions under the draft of a meeting. The repair comes first: a better time, the minutes that are left, or the next day for a time that is over. */
export function chipsOf(m: Meet, v: Verdict, shape: Shape, data: AppData, now: Date): (Question | null)[] {
  const day = startOfDay(m.start), when = daySpan(day), people = there(m, data)
  const person: Question | null = people.length === 1 && !m.unknown.length ? { intent: 'person', people: m.people, situation: 'ask' } : null
  const plan: Question = { intent: 'agenda', when }, which: Question = { intent: 'day', when }
  const later: Question = { intent: 'good-time', people: m.people, text: m.title, when: daySpan(nextDay(day, people, data)), again: true }
  if (v.state === 'over') return [{ intent: 'change', of: 'meeting', when: daySpan(nextDay(new Date(Math.max(+day, +startOfDay(now))), people, data)) }, person, which]
  if (v.state === 'slow') return [v.better ? changeTo(v.better.at) : null, later]
  if (v.state === 'taken') return [v.better ? changeTo(v.better.at) : null, plan, which, person]
  if (shape === 'hour' && v.state === 'fine') return [later, person]
  if (v.left && v.left >= 15) return [{ intent: 'change', of: 'meeting', minutes: v.left }, person, which, plan]
  if (shape !== 'chosen') return [person, which, plan]
  const repair = after(offers(data, now, m.start, spotOf(m, data)), m.start)
  return [repair ? changeTo(repair.start) : null, plan, which, person]
}

/** The topic after a meeting: who, what and when, so that "Make it 3 pm" and "Another time" build on it. */
export const topicOf = (m: Meet): Partial<Understood> => ({ people: m.people, text: m.title, when: { ...daySpan(m.start, hhmm(m.start)), minutes: m.minutes } })

/** The text of the answer and the row that asks for the birthday when the hour cannot be judged without it. */
export function saidOf(lead: string[], v: Verdict, m: Meet): { text: string; cards: ChatCard[] } {
  const row: ChatCard = { type: 'rows', items: [{ icon: 'sun', title: 'Add your birthday', to: { href: '#/welcome/1' } }] }
  return { text: sentencesOf(lead, v, m), cards: v.state === 'blind' ? [row] : [] }
}

/** The draft of a line: read once by the sentence reader, judged once by the hours, and what GURU chose said first. */
export function newMeeting(u: Understood, data: AppData, now: Date): Made | null {
  const line = u.text!.trim(), read = readLine(line, data, now), title = headingOf(line, data, now)
  if (!title) return null
  const people = [...new Set([...read.attendeeIds, ...u.people])].filter(id => data.people.some(p => p.id === id))
  const m: Meet = { title, start: read.start, minutes: read.minutes, people, unknown: [...new Set([...read.unknown, ...u.unknown])], ...(read.place ? { place: read.place } : {}) }
  const chosen = !read.said.time, how: How = { kind: chosen ? 'chosen' : 'named' }, v = judge(data, now, spotOf(m, data), how)
  const at = formatOf(data.settings).time(m.start)
  const lead = [...read.repeats ? [WRITE.meeting.oneOnly] : [], ...chosen && v.state !== 'over'
    ? [read.said.day ? WRITE.meeting.noHour(at) : WRITE.meeting.noDay(dayWord(m.start, data, now), at)] : []]
  const said = saidOf(lead, v, m)
  return { text: said.text, cards: said.cards, draft: draftOf(m), topic: topicOf(m), next: chipsOf(m, v, chosen ? 'chosen' : 'named', data, now) }
}
