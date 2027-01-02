// A time that GURU recommended becomes the draft of a meeting: the one the user named, or the first that is neither planned nor over.
import { WRITE } from '../../content/say'
import { isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { formatOf } from '../../lib/format'
import { hourOf } from '../../reading/times'
import type { AppData } from '../../types'
import { hourWord } from '../phrase'
import type { Reply, Understood } from '../types'
import type { Question } from '../wording'
import { draftCard } from './drafts'
import { exactShared } from './good'
import { draftOf, fit, type Meet, sentencesOf, spotOf, topicOf } from './meeting'
import { cap, daySpan, dayWord, follow, livePeople, offerHours, personQuestion, reply, rowsCard, titleFor } from './shared'
import { betterTimes, judge } from './verdict'

type Offer = NonNullable<Understood['offered']>[number]
const M = WRITE.meeting
/** A day recommended without an hour is a date, with a length of a whole day. */
const dayOnly = (o: Offer): boolean => /^\d{4}-\d\d-\d\d$/.test(o.at)

/** Where an offered time lies: its start and length, or for a day alone the best free time of that day in the hours of what takes place. */
function placeOf(o: Offer, u: Understood, data: AppData, now: Date): { start: Date; minutes: number; chosen: boolean } | null {
  if (!dayOnly(o)) return { start: new Date(o.at), minutes: o.minutes, chosen: false }
  const day = parseIsoDate(o.at), person = livePeople(u, data)[0]
  const { good, easier } = betterTimes(data, now, day, offerHours(u, data, person)), part = good[0] ?? easier
  return part ? { start: part.start, minutes: Math.min(60, Math.round((+part.end - +part.start) / 60000)), chosen: true } : null
}

/** Planned (a meeting stands there now), or over. */
function unusable(o: Offer, data: AppData, now: Date): 'planned' | 'over' | null {
  if (dayOnly(o)) return isoDate(parseIsoDate(o.at)) < isoDate(now) ? 'over' : null
  if (new Date(Date.parse(o.at) + o.minutes * 60000) <= now) return 'over'
  return o.meetingId || hourOf(data, new Date(o.at), o.minutes, now).taken ? 'planned' : null
}

const whenWords = (o: Offer, data: AppData, now: Date): string => {
  const start = dayOnly(o) ? parseIsoDate(o.at) : new Date(o.at)
  return dayOnly(o) ? cap(dayWord(start, data, now)) : `${cap(dayWord(start, data, now))} at ${hourWord(start, data.settings)}`
}

/** "Tap the line below": a recommended time without anything to call it opens the sheet with what is known. */
function sheetRow(m: Omit<Meet, 'title'>): Reply['cards'][number] {
  return rowsCard({ icon: 'plan', title: WRITE.addRow.meeting, to: { sheet: 'meeting', values: { at: m.start.toISOString(), minutes: String(m.minutes), ...(m.people.length ? { with: m.people.join(',') } : {}) } } })
}

const nextAfter = (u: Understood, m: Meet, data: AppData, now: Date): (Question | null)[] => {
  const when = daySpan(startOfDay(m.start)), person = m.people.length === 1 && !m.unknown.length ? personQuestion({ ...u, people: m.people }, data, now) : null
  if (!person) return [{ intent: 'day', when }, { intent: 'agenda', when }]
  return [person, u.purpose === 'ask' || u.purpose === 'hard-talk' ? { intent: 'person', people: m.people, situation: 'disagree' } : { intent: 'agenda', when }]
}

export function saveRecommended(u: Understood, data: AppData, now: Date): Reply {
  const offered = u.offered ?? [], wanted = u.nth === -1 ? offered.length - 1 : (u.nth ?? 1) - 1
  const first = offered[wanted] as Offer | undefined, mine = first ? unusable(first, data, now) : null
  const pick = (first && !mine && placeOf(first, u, data, now) ? first : null) ?? offered.find(o => !unusable(o, data, now) && placeOf(o, u, data, now))
  if (!pick) return reply(u, M.allGone, [], follow(u, data, now, { intent: 'other', of: u.of }))
  const place = placeOf(pick, u, data, now)!, people = livePeople(u, data).map(p => p.id)
  const better = hourOf(data, place.start, place.minutes, now).kind
  const minutes = better === 'best' || better === 'good' ? place.minutes : Math.min(place.minutes, 60)
  const title = titleFor(u, data), base = { start: place.start, minutes, people, unknown: u.unknown }
  const lead = [...u.nth && mine && first ? [(mine === 'planned' ? M.plannedAlready : M.overAlready)(whenWords(first, data, now))] : [],
    ...place.chosen ? [M.noHour(formatOf(data.settings).time(place.start))] : []]
  if (!title) return reply(u, WRITE.tapToWrite, [sheetRow(base)], follow(u, data, now, { intent: 'agenda', when: daySpan(startOfDay(place.start)) }, { intent: 'help' }))
  const m: Meet = { ...base, title }, both = exactShared(u, data, now, place.start, minutes)
  const v = judge(data, now, spotOf(m, data), { kind: place.chosen ? 'chosen' : 'named' })
  const text = both ? fit([...lead.map((l): [string, number] => [l, 0]), [lead.length && !place.chosen ? M.bothAt(cap(dayWord(place.start, data, now)), formatOf(data.settings).range(place.start, new Date(+place.start + minutes * 60000))) : M.both, 0]]) : sentencesOf(lead, v, m)
  const topic = { ...u, intent: 'meeting' as const, ...topicOf(m), offered: undefined, nth: undefined, of: undefined }
  return { text, cards: [draftCard(draftOf(m))], topic, replies: follow(topic, data, now, ...nextAfter(u, m, data, now)) }
}

