// Words for a message: what GURU offers to send, in the tone the user chose. They invent nothing: no reason, no minutes, nothing the user wrote about that person.
import { MESSAGE, LATE_FOR, SAY, SHORT_MESSAGES, type Wordings } from '../../content/say'
import { pick } from '../../content/pick'
import { MESSAGES } from '../../content/prep'
import { isoDate } from '../../engine/dates'
import { firstName } from '../../engine/names'
import { dayNumber } from '../../reading/shared'
import { listOf } from '../../screens/me/say'
import type { AppData, Person } from '../../types'
import { hourWord } from '../phrase'
import type { Answer, Reply, Understood } from '../types'
import { whoIsMeant } from './who'
import { cap, follow, livePeople, isWork, nextMeeting } from './shared'

interface Wording { id: string; text: string }
type Kind = keyof Wordings
type Made = Record<Kind, Wording> & { rest: Wording[] }

const SOFT_CHECK_IN = { personal: 'message-reach-out-personal-06', work: 'words-445c4bbb2a166996' }

/** The words of one kind of message. Work or personal follows the role; without a person it is personal. */
function wordings(u: Understood, people: Person[], data: AppData, now: Date): Made | null {
  const message = u.message!, lens = people.length && people.some(isWork) ? 'work' : 'personal'
  const seed = `${data.profile.birth?.date ?? 'guru'}messages-${people[0]?.id ?? ''}`
  const one = (id: string, text: string): Wording => ({ id, text })
  if (message === 'birthday' || message === 'check-in') {
    const pool = MESSAGES[message === 'birthday' ? 'birthday' : 'reach-out'][lens], plain = pick(pool, seed, dayNumber(now))
    const soft = message === 'birthday' ? pool[(pool.findIndex(x => x.id === plain.id) + 1) % pool.length] : pool.find(x => x.id === SOFT_CHECK_IN[lens])!
    return {
      plain, short: one(`${message}-short`, SHORT_MESSAGES[message]), soft,
      rest: pool.filter(x => x.id !== plain.id && x.id !== soft.id),
    }
  }
  const own = SAY[message][lens], late = message === 'late' && people.length === 1 && isWork(people[0]) && !u.unknown.length ? lateFor(people[0], data, now) : null
  if (late) return { plain: one('late-for-plain', LATE_FOR.plain(late)), short: one('late-for-short', LATE_FOR.short(late)), soft: one('late-for-soft', LATE_FOR.soft(late)), rest: [] }
  return { plain: one(`${message}-${lens}-plain`, own.plain), short: one(`${message}-${lens}-short`, own.short), soft: one(`${message}-${lens}-soft`, own.soft), rest: [] }
}

/** The hour of the meeting with that person that runs or comes next today: "3". */
function lateFor(person: Person, data: AppData, now: Date): string | null {
  const next = nextMeeting(data, now, person.id)
  return next && isoDate(new Date(next.start)) === isoDate(now) ? hourWord(new Date(next.start), data.settings) : null
}

/** "{name}" is the first name. Without one it goes together with its comma, and the first letter is a capital. */
export function fill(text: string, names: string[]): string {
  if (names.length) return text.replaceAll('{name}', listOf(names))
  return cap(text.replace(/,\s*\{name\}/, '').replace(/^\{name\},\s*/, '').replace(/\s*\{name\}/, ''))
}

const order = (made: Made): Wording[] => {
  const seen = new Set<string>()
  return [made.plain, made.short, made.soft, ...made.rest].filter(x => !seen.has(x.id) && !!seen.add(x.id))
}

/** The tone of the words that stand there: none for the plain ones. */
const toneOf = (made: Made, wording: Wording): 'soft' | 'short' | undefined => wording.id === made.short.id ? 'short' : wording.id === made.soft.id ? 'soft' : undefined

function offer(u: Understood, people: Person[], data: AppData, now: Date, made: Made, wording: Wording, text: string, shown: string[]): Reply {
  const names = [...people.map(p => firstName(p.name)), ...u.unknown]
  const only = people.length === 1 && !u.unknown.length ? people[0] : undefined
  const standing = toneOf(made, wording), tones = (['soft', 'short'] as const).filter(tone => tone !== standing)
  const meeting = u.message === 'late' && only && lateFor(only, data, now) !== null
  const topic: Understood = { ...u, intent: 'say', people: people.map(p => p.id), shown }
  delete topic.of
  delete topic.tone
  if (standing) topic.tone = standing
  const asks = tones.map(tone => ({ intent: 'change' as const, tone }))
  return {
    text, topic, cards: [{ type: 'words', text: fill(wording.text, names), ...(only ? { personId: only.id } : {}) }],
    replies: follow(topic, data, now, ...(meeting ? [asks[0], { intent: 'prep' as const, people: [only.id] }] : asks)),
  }
}

/** Words for a message, or "another one" when `u.intent` is `other`. */
export const say: Answer = (u, data, now) => {
  const asked = whoIsMeant(u, data, now)
  if (asked) return asked
  const people = livePeople(u, data)
  if (!u.message) {
    const topic: Understood = { ...u, intent: 'say', people: people.map(p => p.id) }
    return { text: MESSAGE.about, cards: [], topic, replies: follow(topic, data, now, ...(['no', 'later', 'thanks'] as const).map(message => ({ intent: 'say' as const, message, people: topic.people }))) }
  }
  const made = wordings(u, people, data, now)!, list = order(made), shown = u.shown ?? []
  if (u.intent !== 'other') {
    const wording = made[u.tone ?? 'plain']
    return offer(u, people, data, now, made, wording, u.tone === 'soft' ? MESSAGE.softer : u.tone === 'short' ? MESSAGE.shorter : MESSAGE.here, [...shown, wording.id])
  }
  const next = list.find(x => !shown.includes(x.id))
  return next ? offer(u, people, data, now, made, next, MESSAGE.another, [...shown, next.id]) : offer(u, people, data, now, made, list[0], MESSAGE.allShown, [list[0].id])
}
