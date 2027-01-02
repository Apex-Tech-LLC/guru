// Looking back: how often, when last, and how a time went. Only what is written down, and only meetings that have ended.
import { BACK } from '../../content/memory'
import { addDays, isoDate, startOfDay } from '../../engine/dates'
import { listOf } from '../../screens/me/say'
import type { AppData, Meeting, Person } from '../../types'
import { numberWord } from '../phrase'
import type { Answer, Reply, Span, Understood } from '../types'
import type { Question } from '../wording'
import { asked } from './asked'
import { goals } from './goals'
import { cap, dateWord, dayWord, follow, livePeople, nameOf, nextMeeting, reply, spanText, thisSpan } from './shared'
import { whoIsMeant } from './who'

const ended = (m: Meeting, now: Date): boolean => !m.cancelled && Date.parse(m.start) + m.minutes * 60000 <= now.getTime()
const dayOf = (m: Meeting): string => isoDate(new Date(m.start))
const inSpan = (day: string, span: Span): boolean => day >= span.from && day <= span.to

/** The days of the span on which the user rated, the last rating of a day counting. `matched` counts a partial one as half. */
function rating(data: AppData, span: Span, now: Date): { rated: number; matched: number } {
  const days = new Map<string, { rating: string; at: string }>()
  for (const p of data.pulses) {
    if (p.meetingId || !inSpan(p.date, span) || p.date > isoDate(now) || !['spot_on', 'mixed', 'off'].includes(p.rating)) continue
    if (!days.has(p.date) || p.at >= days.get(p.date)!.at) days.set(p.date, { rating: p.rating, at: p.at })
  }
  const all = [...days.values()]
  return { rated: all.length, matched: Math.floor(all.reduce((sum, d) => sum + (d.rating === 'spot_on' ? 1 : d.rating === 'mixed' ? .5 : 0), 0)) }
}

const ratedText = (data: AppData, span: Span, now: Date): string | null => {
  const { rated, matched } = rating(data, span, now)
  if (!rated) return null
  return BACK.rated(numberWord(rated).toLowerCase(), rated === 1 ? 'day' : 'days', matched === rated ? BACK.matchedAll(rated) : matched === 0 ? BACK.matchedNone(rated) : BACK.matched(numberWord(matched).toLowerCase()))
}

const agenda = (meetings: Meeting[]) => ({ type: 'agenda' as const, items: meetings.slice(-8).map(m => ({ kind: 'meeting' as const, id: m.id, date: dayOf(m) })) })

function summary(u: Understood, span: Span, meetings: Meeting[], data: AppData, now: Date): Reply {
  const words = spanText(span, data, now), n = meetings.length, told = meetings.filter(m => m.outcome), well = told.filter(m => m.outcome === 'well').length
  const first = n ? `${BACK.meetings(cap(numberWord(n)), words)}${told.length === n && well === n ? BACK.allWell(n) : well ? BACK.someWell(numberWord(well).toLowerCase()) : '.'}` : null
  const second = u.what === 'meetings' ? null : ratedText(data, span, now)
  const text = [first, second].filter(Boolean).join(' ') || BACK.nothing(words)
  const tone: Question[] = [{ intent: 'worked' }, { intent: 'goals', horizon: 'week' }, { intent: 'day', when: thisSpan(span, data, now) }]
  return reply(u, text, n ? [agenda(meetings)] : [], follow(u, data, now, ...tone))
}

function ofPeople(u: Understood, span: Span, meetings: Meeting[], data: AppData, now: Date): Reply {
  const words = spanText(span, data, now), seen = new Map<string, string>()
  for (const m of meetings) for (const id of m.attendeeIds) if (data.people.some(p => p.id === id)) seen.set(id, dayOf(m) > (seen.get(id) ?? '') ? dayOf(m) : seen.get(id)!)
  const met = [...seen].sort((a, b) => b[1].localeCompare(a[1])).slice(0, 3).map(([id]) => data.people.find(p => p.id === id)!)
  if (!met.length) return reply(u, BACK.metNobody(words), [], follow(u, data, now, { intent: 'reach' }, { intent: 'agenda' }))
  return reply(u, BACK.met(listOf(met.map(p => nameOf(data, p))), words), met.map(p => ({ type: 'someone' as const, personId: p.id })), follow(u, data, now, { intent: 'reach' }, { intent: 'known', people: [met[0].id] }, { intent: 'worked' }))
}

/** "the last one", "the second one": one meeting out of those that have ended. */
function which(u: Understood, nth: number, meetings: Meeting[], names: string, data: AppData, now: Date, next: string[]): Reply {
  const pick = meetings[nth > 0 ? nth - 1 : meetings.length + nth]
  if (!pick) return reply(u, names ? BACK.noMeeting(names) : BACK.none, [], next)
  const day = dayWord(new Date(pick.start), data, now, true), ordinal = nth > 0 ? BACK.ordinal[nth - 1] ?? String(nth) : `${BACK.ordinal[-nth - 1] ?? String(-nth)} from last`
  return reply(u, names ? nth === -1 ? BACK.lastMet(names, day) : BACK.nth(ordinal, day) : nth === -1 ? BACK.lastOne(day) : BACK.nth(ordinal, day), [agenda([pick])], next)
}

function withPeople(u: Understood, nth: number | undefined, people: Person[], span: Span | undefined, meetings: Meeting[], data: AppData, now: Date): Reply {
  const names = listOf(people.map(p => nameOf(data, p))), first = people[0]
  const more: (Question | null)[] = meetings.length ? [{ intent: 'open', people: [first.id] }, nth && nextMeeting(data, now, first.id) ? { intent: 'prep', people: [first.id] } : null, { intent: 'known', people: [first.id] }, { intent: 'worked' }]
    : [{ intent: 'person', people: [first.id], situation: 'ask' }, { intent: 'reach' }, { intent: 'agenda' }]
  const next = follow(u, data, now, ...more)
  if (!meetings.length) return reply(u, span ? BACK.never(names, spanText(span, data, now)) : BACK.noMeeting(names), [], next)
  if (nth) return which(u, nth, meetings, names, data, now, next)
  const words = span ? spanText(span, data, now) : '', last = meetings[meetings.length - 1], lastDay = dateWord(isoDate(new Date(last.start)), data, now)
  const text = meetings.length === 1 ? BACK.once(words, lastDay) : `${BACK.times(cap(numberWord(meetings.length)), words, names)} ${BACK.last(lastDay)}`
  return reply(u, meetings.length > 8 ? `${text} ${BACK.latestEight}` : text, [agenda(meetings)], next)
}

export const back: Answer = asked((u, data, now, zone) => {
  const unsure = whoIsMeant(u, data, now)
  if (unsure) return unsure
  if (u.what === 'goals') return goals({ ...u, intent: 'goals', horizon: u.when?.kind === 'month' ? 'month' : u.when?.kind === 'year' ? 'year' : 'week' }, data, now, zone)
  const span = u.when ?? (u.people.length || u.nth ? undefined : { kind: 'days' as const, from: isoDate(addDays(startOfDay(now), -7)), to: isoDate(now) })
  if (span && span.from > isoDate(now)) return reply(u, BACK.ahead, [], follow(u, data, now, { intent: 'agenda', when: span }, { intent: 'worked' }))
  const people = livePeople(u, data)
  const meetings = data.meetings.filter(m => ended(m, now) && (!span || inSpan(dayOf(m), span)) && people.every(p => m.attendeeIds.includes(p.id)))
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
  // "when did I last meet Dana" asks for the last one, also without the number.
  const nth = u.nth ?? (people.length && !u.when ? -1 : undefined)
  if (people.length) return withPeople(u, nth, people, span, meetings, data, now)
  if (nth) return which(u, nth, meetings, '', data, now, follow(u, data, now, { intent: 'worked' }, { intent: 'goals', horizon: 'week' }, { intent: 'reach' }))
  if (u.what === 'days') return reply(u, ratedText(data, span!, now) ?? BACK.noRating(spanText(span!, data, now)), [], follow(u, data, now, { intent: 'worked' }, { intent: 'goals', horizon: 'week' }, { intent: 'day', when: thisSpan(span!, data, now) }))
  if (u.what === 'people') return ofPeople(u, span!, meetings, data, now)
  return summary(u, span!, meetings, data, now)
})
