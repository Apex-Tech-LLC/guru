// The hour of a meeting that was written down, moved: to an hour or a day that the user named, or to another good time.
import { WRITE } from '../../content/say'
import { isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { formatOf } from '../../lib/format'
import { hourOf, workWeek } from '../../reading/times'
import type { AppData, ChatCard, Draft, Person } from '../../types'
import type { Understood } from '../types'
import type { Question } from '../wording'
import { changed } from './drafts'
import { chipsOf, draftOf, fit, meetOf, spotOf, strangersOf, topicOf, type Meet, type Shape } from './meeting'
import { dayWord, isWork } from './shared'
import { anotherHour, judge, type Verdict } from './verdict'

type MeetingDraft = Extract<Draft, { kind: 'meeting' }>
/** A meeting that was moved or changed: the draft, what to say, and the next questions. `topic` is the meeting as a question. */
export interface Moved { draft: Draft; text: string; cards: ChatCard[]; topic: Partial<Understood>; next: (Question | null)[] }

/** "Done." is the first of the sentences that must be said to fall away, when there are more than three. */
const DONE = WRITE.done('').trim()
const sameDay = (a: Date, b: Date): boolean => isoDate(a) === isoDate(b)

/** The day of the new time with the hour of the old one, or the hour that was named. */
function movedTo(u: Understood, old: Date): Date | null {
  const when = u.when
  if (!when || when.from !== when.to) return null
  const day = startOfDay(parseIsoDate(when.from)), [hour, minute] = when.at ? when.at.split(':').map(Number) : [old.getHours(), old.getMinutes()]
  day.setHours(hour, minute, 0, 0)
  return day
}

const moved = (m: Meet, v: Verdict, text: string, shape: Shape, data: AppData, now: Date): Moved =>
  ({ draft: draftOf(m), text, cards: [], topic: topicOf(m), next: chipsOf(m, v, shape, data, now) })

/** What the line changes about a draft of a meeting. Null when it has nothing to say about one: then "Tap “Change” to do that." */
export function changeMeeting(draft: MeetingDraft, u: Understood, people: Person[], data: AppData, now: Date): Moved | string | null {
  const minutes = u.minutes ?? u.when?.minutes, old = meetOf(draft), start = movedTo(u, old.start)
  const result = changed(draft, { ...u, ...(minutes ? { minutes } : {}) }, people, data, now)
  if (typeof result === 'string') return result
  const next: Meet = { ...old, start: start ?? old.start, ...(result?.draft.kind === 'meeting' ? { minutes: result.draft.minutes, people: result.draft.personIds } : {}) }
  const judged = (how: Parameters<typeof judge>[3]) => judge(data, now, spotOf(next, data), how)
  if (!start || +start === +old.start) {
    if (!result && !start) return null
    const detail = result?.detail ?? WRITE.saysAlready
    return moved(next, judged({ kind: 'named' }), result && !result.same ? WRITE.done(detail) : detail, 'named', data, now)
  }
  const v = judged({ kind: 'changed', before: { start: old.start, kind: hourOf(data, old.start, old.minutes, now).kind } })
  const details = result && !result.same ? [result.detail] : []
  const text = fit([[DONE, 0.5], ...details.map((d): [string, number] => [d, 1]), [v.hour, 0], [v.better?.text, 2], [v.next, 1], [strangersOf(next), 0]])
  return moved(next, v, text, u.when?.at && sameDay(old.start, start) ? 'hour' : 'named', data, now)
}

/** The next good hour of the day, and after the last one the first good hour of the days after. */
export function anotherTime(draft: MeetingDraft, data: AppData, now: Date): Moved {
  const old = meetOf(draft), people = old.people.flatMap(id => data.people.filter(p => p.id === id))
  const start = anotherHour(data, now, spotOf(old, data), people.some(isWork) ? workWeek(data.settings) : null)
  if (!start) return moved(old, judge(data, now, spotOf(old, data), { kind: 'named' }), WRITE.meeting.noOther, 'chosen', data, now)
  const next: Meet = { ...old, start }, at = formatOf(data.settings).time(start)
  const before = { start: old.start, kind: hourOf(data, old.start, old.minutes, now).kind }
  const v = judge(data, now, spotOf(next, data), { kind: 'changed', before })
  const when = sameDay(old.start, start) ? `at ${at}` : `${dayWord(start, data, now, true)} at ${at}`
  return moved(next, v, fit([[DONE, 0.5], [WRITE.meeting.itIs(when), 0], [v.hour, 0], [v.better?.text, 2], [v.next, 1], [strangersOf(next), 0]]), 'chosen', data, now)
}

