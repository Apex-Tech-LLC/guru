// What a question is read against: the user's people and hours, and the conversation so far.
import type { AppData, ChatMessage, Draft, Purpose } from '../types'
import type { Situation } from '../content/people'
import { addDays } from '../engine/dates'
import { framingFor } from '../engine/framing'
import { activityMinutes } from '../engine/sentence/activity'
import { readSentence, type Sentence, type SentenceInput } from '../engine/sentence'
import { formatOf } from '../lib/format'
import { hoursOf } from '../reading/day'
import { validDay, validHour } from '../state/store'
import { draftState, readCard } from './cards'
import { ABILITIES, type Ability, type AskContext, type Guess, type Intent, type Span, type Understood } from './types'

/** What the sentence reader has to know about the user. Weeks start on the day on which they start in Plan. */
export function sentenceInput(data: AppData, now: Date): SentenceInput {
  const format = formatOf(data.settings), { waking, workHours, workdays } = data.settings
  return {
    now, people: data.people, dayFirst: format.dayFirst, weekStart: format.weekStart, waking, workHours, workdays,
    busy: data.meetings.filter(m => !m.cancelled).map(m => ({ start: new Date(m.start), end: new Date(Date.parse(m.start) + m.minutes * 60000) })),
  }
}

/** How long a line takes that does not say: an hour for a meal, for an evening out and for time with friends or family (with several people, when nobody is from work); else half an hour. Somebody GURU does not know changes nothing. */
function usualMinutes(line: string, read: Sentence, data: AppData): number | undefined {
  if (read.said.minutes) return undefined
  const kept = read.attendeeIds.length > 0 && read.attendeeIds.every(id => framingFor(data.people.find(p => p.id === id)?.role) !== 'workplace')
  return kept || (activityMinutes(line, data.settings.waking) ?? 0) >= 60 ? 60 : undefined
}

/** One typed line as a meeting. Without an hour in it, the good hours of its days decide: that day is read first, then the line once more. */
export function readLine(line: string, data: AppData, now: Date): Sentence {
  const first = readSentence(line, sentenceInput(data, now)), minutes = usualMinutes(line, first, data)
  const input = { ...sentenceInput(data, now), ...(minutes ? { minutes } : {}) }
  if (first.said.time) return minutes ? readSentence(line, input) : first
  const days = [first.start, ...(first.said.day ? [] : [addDays(now, 1)])]
  return readSentence(line, { ...input, windows: days.flatMap(day => hoursOf(data, day, now).windows) })
}

const WHATS = ['meetings', 'goals', 'days', 'people', 'birthday', 'mine'] as const
const MESSAGES = ['no', 'later', 'late', 'sorry', 'thanks', 'bad-news', 'ask', 'congrats', 'comfort', 'check-in', 'birthday'] as const
const HORIZONS = ['week', 'month', 'year', 'life'] as const
const PARTS = ['morning', 'midday', 'afternoon', 'evening'] as const
const SPANS = ['day', 'days', 'weekend', 'week', 'month', 'year'] as const
const PURPOSES: readonly Purpose[] = ['ask', 'hard-talk', 'first-meeting', 'sign', 'launch', 'travel', 'together', 'start', 'finish']
const SITUATIONS: readonly Situation[] = ['ask', 'bad-news', 'quiet', 'disagree', 'thanks', 'cares']

type Loose = Record<string, unknown>
const loose = (value: unknown): Loose => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Loose : {}
const oneOf = <T extends string>(value: unknown, list: readonly T[]): T | undefined => list.find(item => item === value)
const words = (value: unknown): string | undefined => typeof value === 'string' && value.trim() ? value : undefined
const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && !!item) : []
const list = (value: unknown): Loose[] => Array.isArray(value) ? value.map(loose) : []
const count = (value: unknown, from: number, to: number): number | undefined => Number.isInteger(value) && Number(value) >= from && Number(value) <= to ? Number(value) : undefined
const length = (value: unknown): number | undefined => typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined

function spanOf(value: unknown): Span | undefined {
  const s = loose(value), kind = oneOf(s.kind, SPANS)
  if (!kind || !validDay(s.from) || !validDay(s.to) || s.from > s.to) return undefined
  return { kind, from: s.from, to: s.to, ...known({ at: s.from === s.to && validHour(s.at) ? s.at : undefined, minutes: length(s.minutes), part: oneOf(s.part, PARTS) }) }
}
/** Only the fields that hold something. */
function known<T extends object>(fields: T): Partial<T> {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as Partial<T>
}

/** What decides which question of an ability was meant. */
const details = (t: Loose): Omit<Guess, 'intent'> => known({
  purpose: oneOf(t.purpose, PURPOSES), situation: oneOf(t.situation, SITUATIONS), topic: words(t.topic), message: oneOf(t.message, MESSAGES), pick: oneOf(t.pick, ['best', 'worst'] as const),
})

/** The topic of a stored message. A file from elsewhere can hold anything, so every field is checked; a topic without a known intent is none. */
export function topicOf(message: ChatMessage | undefined): Understood | null {
  const t = loose(message?.topic), intent = oneOf(t.intent, [...ABILITIES, 'why', 'other'] as readonly Intent[])
  if (!intent) return null
  const offered = list(t.offered).flatMap(o => {
    const at = words(o.at), minutes = length(o.minutes)
    return at && minutes && Number.isFinite(Date.parse(at)) ? [{ at, minutes, ...known({ meetingId: words(o.meetingId) }) }] : []
  })
  const shown = strings(t.shown), nth = count(t.nth, -1, 50)
  const near = list(t.near).flatMap(g => { const ability = oneOf(g.intent, ABILITIES); return ability ? [{ intent: ability, ...details(g) }] : [] }).slice(0, 3)
  return {
    intent, people: strings(t.people), unknown: strings(t.unknown),
    unsure: list(t.unsure).flatMap(x => words(x.name) ? [{ name: String(x.name), ids: strings(x.ids) }] : []),
    ...details(t),
    ...known({
      of: oneOf(t.of, ABILITIES) as Ability | undefined, when: spanOf(t.when), text: words(t.text), unit: oneOf(t.unit, ['hour', 'day'] as const), nth: nth || undefined,
      next: t.next === true || undefined, what: oneOf(t.what, WHATS), tone: oneOf(t.tone, ['short', 'soft'] as const),
      horizon: oneOf(t.horizon, HORIZONS), perWeek: count(t.perWeek, 1, 7), minutes: length(t.minutes), place: words(t.place),
      lunar: t.lunar === true || undefined, doubt: t.doubt === true || undefined, done: t.done === true || undefined,
      offered: offered.length ? offered : undefined, shown: shown.length ? shown : undefined, near: near.length ? near : undefined,
    }),
  }
}

/** The newest message from GURU, or none. */
export function lastAnswer(data: AppData): ChatMessage | undefined {
  return [...data.chat].reverse().find(message => message.from === 'guru')
}

/** Everything `understand` may use. `about` is the person whose page led here; it goes when that person is gone. */
export function contextOf(data: AppData, now: Date, about: string | null = null): AskContext {
  return { ...sentenceInput(data, now), last: topicOf(lastAnswer(data)), about: about !== null && data.people.some(p => p.id === about) ? about : null }
}

/** The draft that "save it", "cancel that" and "make it 45 minutes" are about: the newest open one among the last ten messages. */
export function openDraft(data: AppData): { messageId: string; card: number; draft: Draft } | null {
  for (const message of data.chat.slice(-10).reverse()) {
    const cards = Array.isArray(message.cards) ? message.cards : []
    for (let card = cards.length - 1; card >= 0; card--) {
      const found = readCard(cards[card])
      if (found?.type === 'draft' && draftState(data, found) === 'open') return { messageId: message.id, card, draft: found.draft }
    }
  }
  return null
}
