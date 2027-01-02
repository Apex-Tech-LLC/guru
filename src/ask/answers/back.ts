// Looking back: how often, when last, and how a time went. Only what is written down, and only meetings that have ended.
import { BACK } from '../../content/memory'
import { addDays, isoDate, startOfDay } from '../../engine/dates'
import { listOf } from '../../screens/me/say'
import type { AppData, Meeting, Person } from '../../types'
import { numberWord } from '../phrase'
import type { Answer, Reply, Span, Understood } from '../types'
import type { Question } from '../wording'
import { asked } from './asked'
import { finished, goals } from './goals'
import { cap, dateWord, inSpan, dayWord, follow, livePeople, nameOf, nextMeeting, reply, spanText, thisSpan } from './shared'
import { whoIsMeant } from './who'

const ended = (m: Meeting, now: Date): boolean => !m.cancelled && Date.parse(m.start) + m.minutes * 60000 <= now.getTime()
const dayOf = (m: Meeting): string => isoDate(new Date(m.start))

/** The days of the span on which the user rated, the last rating of a day counting. `matched` counts a partial one as half. */
function rating(data: AppData, span: Span, now: Date): { rated: number; matched: number; only: string | null } {
  const days = new Map<string, { rating: string; at: string }>()
  for (const p of data.pulses) {
    if (p.meetingId || !inSpan(p.date, span) || p.date > isoDate(now) || !['spot_on', 'mixed', 'off'].includes(p.rating)) continue
    if (!days.has(p.date) || p.at >= days.get(p.date)!.at) days.set(p.date, { rating: p.rating, at: p.at })
  }
  const all = [...days.values()]
  return { rated: all.length, only: all.length === 1 ? all[0].rating : null, matched: Math.floor(all.reduce((sum, d) => sum + (d.rating === 'spot_on' ? 1 : d.rating === 'mixed' ? .5 : 0), 0)) }
}

const ratedText = (data: AppData, span: Span, now: Date): string | null => {
  const { rated, matched, only } = rating(data, span, now)
  if (!rated) return null
  if (span.from === span.to && only) return BACK.dayWas[only as keyof typeof BACK.dayWas]
  return BACK.rated(numberWord(rated).toLowerCase(), rated === 1 ? 'day' : 'days', matched === rated ? BACK.matchedAll(rated) : matched === 0 ? BACK.matchedNone(rated) : BACK.matched(numberWord(matched).toLowerCase()))
}

const agenda = (meetings: Meeting[]) => ({ type: 'agenda' as const, items: meetings.slice(-8).map(m => ({ kind: 'meeting' as const, id: m.id, date: dayOf(m) })) })

/** ", and all went well." for the meetings that have an outcome; a full stop when none went well. */
function tailOf(meetings: Meeting[]): string {
  const told = meetings.filter(m => m.outcome), well = told.filter(m => m.outcome === 'well').length
  return told.length === meetings.length && well === meetings.length ? BACK.allWell(well) : well ? BACK.someWell(numberWord(well).toLowerCase()) : '.'
}

function summary(u: Understood, span: Span, words: string, meetings: Meeting[], data: AppData, now: Date): Reply {
  const n = meetings.length
  const first = n ? `${BACK.meetings(cap(numberWord(n)), words)}${tailOf(meetings)}` : null
  const second = u.what === 'meetings' ? null : ratedText(data, span, now)
  const text = [first, second, n > 8 && BACK.latestEight].filter(Boolean).join(' ') || BACK.nothing(words)
  const tone: Question[] = [{ intent: 'worked' }, { intent: 'goals', horizon: 'week' }, { intent: 'day', when: thisSpan(span, data, now) }]
  return reply(u, text, n ? [agenda(meetings)] : [], follow(u, data, now, ...tone))
}

function ofPeople(u: Understood, words: string, meetings: Meeting[], data: AppData, now: Date): Reply {
  const seen = new Map<string, string>()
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

/** The meetings of somebody in the time asked for, and all that have ended. */
interface Met { meetings: Meeting[]; every: Meeting[] }

function withPeople(u: Understood, nth: number | undefined, people: Person[], span: Span | undefined, { meetings, every }: Met, data: AppData, now: Date): Reply {
  const names = listOf(people.map(p => nameOf(data, p))), first = people[0], dayOfLast = (list: Meeting[]) => dateWord(dayOf(list[list.length - 1]), data, now)
  const more: (Question | null)[] = meetings.length ? [{ intent: 'open', people: [first.id] }, nth && nextMeeting(data, now, first.id) ? { intent: 'prep', people: [first.id] } : null, { intent: 'known', people: [first.id] }, { intent: 'worked' }]
    : [{ intent: 'person', people: [first.id], situation: 'ask' }, { intent: 'reach' }, { intent: 'agenda' }]
  const next = follow(u, data, now, ...more)
  if (!meetings.length) {
    const none = span ? BACK.never(names, spanText(span, data, now)) : BACK.noMeeting(names)
    return reply(u, every.length ? `${none} ${BACK.last(dayOfLast(every))}` : none, [], next)
  }
  if (nth) return which(u, nth, meetings, names, data, now, next)
  const n = meetings.length, overTime = [n > 8 && BACK.latestEight]
  if (!span) {
    const counted = n === 1 ? BACK.countedOnce(names, dayOfLast(meetings)) : BACK.counted(names, numberWord(n).toLowerCase())
    return reply(u, [`${counted}${tailOf(meetings)}`, n > 1 && BACK.last(dayOfLast(meetings)), ...overTime].filter(Boolean).join(' '), [agenda(meetings)], next)
  }
  const words = spanText(span, data, now), text = n === 1 ? BACK.once(words, dayOfLast(meetings)) : `${BACK.times(cap(numberWord(n)), words, names)} ${BACK.last(dayOfLast(meetings))}`
  return reply(u, [text, ...overTime].filter(Boolean).join(' '), [agenda(meetings)], next)
}

export const back: Answer = asked((u, data, now, zone) => {
  const unsure = whoIsMeant(u, data, now)
  if (unsure) return unsure
  if (u.what === 'goals' && u.when) return finished(u, u.when, data, now)
  if (u.what === 'goals') return goals({ ...u, intent: 'goals', horizon: u.when?.kind === 'month' ? 'month' : u.when?.kind === 'year' ? 'year' : 'week' }, data, now, zone)
  // Somebody may have been deleted since: only the people who are still there count.
  const people = livePeople(u, data), seven: Span = { kind: 'days', from: isoDate(addDays(startOfDay(now), -6)), to: isoDate(now) }
  const span = u.when ?? (people.length || u.nth ? undefined : seven)
  if (span && span.from > isoDate(now)) return reply(u, BACK.ahead, [], follow(u, data, now, { intent: 'agenda', when: span }, { intent: 'worked' }))
  const every = data.meetings.filter(m => ended(m, now) && people.every(p => m.attendeeIds.includes(p.id))).sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
  const meetings = span ? every.filter(m => inSpan(dayOf(m), span)) : every
  // "when did I last meet Dana" asks for the last one, also without the number; "how often" counts them.
  const nth = u.nth ?? (people.length && !u.when && u.what !== 'meetings' ? -1 : undefined)
  if (people.length) return withPeople(u, nth, people, u.when, { meetings, every }, data, now)
  if (nth) return which(u, nth, meetings, '', data, now, follow(u, data, now, { intent: 'worked' }, { intent: 'goals', horizon: 'week' }, { intent: 'reach' }))
  const wide = span ?? seven, words = u.when ? spanText(wide, data, now) : BACK.lastSeven
  if (u.what === 'days') return reply(u, ratedText(data, wide, now) ?? BACK.noRating(words), [], follow(u, data, now, { intent: 'worked' }, { intent: 'goals', horizon: 'week' }, { intent: 'day', when: thisSpan(wide, data, now) }))
  if (u.what === 'people') return ofPeople(u, words, meetings, data, now)
  return summary(u, wide, words, meetings, data, now)
})
