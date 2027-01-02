// Writing down. An answer that writes has one draft card and nothing beside it that is not true before and after "Save".
import { WRITE } from '../../content/say'
import { addDays, daysBetween, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { firstName, possessive } from '../../engine/names'
import type { AppData, ChatCard, Draft } from '../../types'
import { draftState } from '../cards'
import { openDraft } from '../context'
import type { Answer, Answers, Reply, Understood, WriteIntent } from '../types'
import type { Question } from '../wording'
import { asked } from './asked'
import { birthday, changed, date, draftCard, followUp, goal, note, type Made } from './drafts'
import { say } from './message'
import { daySpan, dayWord, fold, either, follow, livePeople, nameOf, reply, rowsCard } from './shared'
import { newMeeting } from './meeting'
import { saveRecommended } from './recommend'
import { anotherTime, changeMeeting, type Moved } from './moves'
import { addRow, whoIsMeant } from './who'

const today = (now: Date): Question => ({ intent: 'agenda', when: daySpan(isoDate(now)) })

// ---------- what follows each kind ----------

/** A day that is near is asked about as what is planned, a day that is far as "that day". */
function dayChips(due: string | undefined, now: Date): Question[] {
  if (!due) return [today(now), { intent: 'agenda', when: daySpan(isoDate(addDays(startOfDay(now), 1))) }]
  const n = daysBetween(now, parseIsoDate(due)), when = daySpan(due)
  if (n <= 1) return [{ intent: 'agenda', when }, { intent: 'day', when }]
  return n <= 6 ? [{ intent: 'day', when }, { intent: 'agenda', when }] : [dayAsked(due, now), { intent: 'agenda' }]
}

/** "How is that day?" is for a day that is more than six days away; a nearer one is named. */
const dayAsked = (day: string, now: Date): Question => ({ intent: 'day', when: daySpan(day), ...(daysBetween(now, parseIsoDate(day)) > 6 ? { again: true as const } : {}) })

function nextAfter(draft: Draft, u: Understood, data: AppData, now: Date): (Question | null)[] {
  switch (draft.kind) {
    case 'note': {
      const person = data.people.find(p => p.id === draft.personId)
      if (person) return [{ intent: 'person', people: [person.id], situation: 'ask' }, { intent: 'best-time', people: [person.id] }, { intent: 'reach' }]
      return u.unknown.length ? [{ intent: 'reach' }, { intent: 'birthday' }, { intent: 'known' }] : [today(now), { intent: 'reach' }, { intent: 'known' }]
    }
    case 'follow-up':
      return draft.personId ? [{ intent: 'open', people: [draft.personId] }, { intent: 'prep', people: [draft.personId] }] : dayChips(draft.due, now)
    case 'goal': return goalChips(draft.horizon, data, now)
    case 'date': {
      const day = u.when?.from
      return [day ? dayAsked(day, now) : { intent: 'agenda' }, draft.calendar === 'lunar' ? { intent: 'when-is', topic: 'tet' } : { intent: 'birthday' }]
    }
    case 'birthday': {
      const person = data.people.find(p => p.id === draft.personId)
      return person?.birth?.date || person?.birth?.monthDay
        ? [{ intent: 'birthday', people: [draft.personId] }, { intent: 'birthday' }]
        : [{ intent: 'birthday' }, { intent: 'person', people: [draft.personId], situation: 'ask' }]
    }
    case 'meeting': return []
  }
}

function goalChips(horizon: Understood['horizon'], data: AppData, now: Date): (Question | null)[] {
  if (horizon !== 'week') return [{ intent: 'goals', horizon }, { intent: 'goals', horizon: 'week' }]
  return [{ intent: 'goals', horizon }, either(data, now, { intent: 'worked', topic: 'hours' }, { intent: 'day', when: daySpan(isoDate(now)) })]
}

/** The draft card and the cards that lead on, the sentence, and the next questions. */
function finish(u: Understood, made: Made, candidates: (Question | null)[], data: AppData, now: Date): Reply {
  const topic: Understood = { ...u, ...made.topic }
  return { text: made.text, topic, cards: [...(made.draft ? [draftCard(made.draft)] : []), ...(made.cards ?? [])], replies: follow(topic, data, now, ...candidates) }
}

const ROW_ICON = { note: 'note', 'follow-up': 'bell', meeting: 'plan', goal: 'goal', date: 'plan' } as const
type Kind = keyof typeof ROW_ICON

/** Without words there is nothing to draft. */
function noText(u: Understood, kind: Kind, data: AppData, now: Date): Reply {
  const person = livePeople(u, data)[0], next = follow(u, data, now, today(now), { intent: 'help' })
  // The sheet opens with what is known: the person, or the time of a goal; a birthday without its day is the page of the person.
  const row = kind === 'date' && u.what === 'birthday' && person ? { icon: 'gift', title: WRITE.birthdayRow(possessive(nameOf(data, person))), to: { sheet: 'person', id: person.id, values: { field: 'birthday' } } }
    : { icon: ROW_ICON[kind], title: WRITE.addRow[kind], to: { sheet: kind, ...known(kind, u, person?.id) } }
  return reply(u, WRITE.tapToWrite, [rowsCard(row)], next)
}

const known = (kind: Kind, u: Understood, personId: string | undefined): { values?: Record<string, string> } =>
  kind === 'goal' ? u.horizon ? { values: { for: u.horizon } } : {} : personId ? { values: { with: personId } } : {}

/** Somebody who has to be asked about first, or the words that the draft is made of. */
function written(u: Understood, data: AppData, now: Date, kind: Kind, make: () => Made | null): Reply {
  const unsure = whoIsMeant(u, data, now)
  if (unsure) return unsure
  const made = u.text?.trim() ? make() : null
  if (!made) return noText(u, kind, data, now)
  return finish(u, made, made.next ?? (made.draft ? nextAfter(made.draft, { ...u, ...made.topic }, data, now) : goalChips(made.topic?.horizon, data, now)), data, now)
}

// ---------- the kinds that are not a meeting ----------

const noteAnswer: Answer = (u, data, now) => written(u, data, now, 'note', () => note(u, livePeople(u, data), data, now))
const followUpAnswer: Answer = (u, data, now) => written(u, data, now, 'follow-up', () => followUp(u, livePeople(u, data), data, now))
const goalAnswer: Answer = (u, data, now) => written(u, data, now, 'goal', () => goal(u, data))

const dateAnswer: Answer = (u, data, now) => {
  if (u.what !== 'birthday') return written(u, data, now, 'date', () => date(u, livePeople(u, data), data, now))
  const person = livePeople(u, data)[0], name = u.unknown[0]
  if (!person && name && !u.unsure.length) return reply(u, WRITE.strangerBirthday(name), [addRow(name)], follow(u, data, now, { intent: 'reach' }, { intent: 'known' }, today(now)))
  const unsure = whoIsMeant(u, data, now, 1)
  if (unsure) return unsure
  const made = birthday(u, person, data, now)
  if (!made) return noText(u, 'date', data, now)
  return finish(u, made, made.draft ? nextAfter(made.draft, { ...u, ...made.topic }, data, now) : [{ intent: 'birthday', people: [person.id] }, { intent: 'birthday' }], data, now)
}

/** The draft of a meeting from a line; "Another time" moves the draft that is open. */
const meetingAnswer: Answer = (u, data, now, zone) => {
  if (u.intent !== 'other') return written(u, data, now, 'meeting', () => newMeeting(u, data, now))
  const open = openDraft(data)
  return open?.draft.kind === 'meeting' ? replaced(u, anotherTime(open.draft, data, now), data, now) : change({ ...u, intent: 'change' }, data, now, zone)
}

const personAnswer: Answer = (u, data, now) => {
  const name = u.unknown[0] ?? u.text?.trim(), there = name ? data.people.filter(p => fold(p.name) === fold(name) || fold(firstName(p.name)) === fold(name)) : []
  const people = livePeople(u, data), known = people[0] ?? there[0]
  if (!people.length && there.length > 1) return whoIsMeant({ ...u, unsure: [{ name: name!, ids: there.map(p => p.id) }] }, data, now)!
  if (known) return reply(u, WRITE.personKnown(nameOf(data, known)), [{ type: 'someone', personId: known.id }], follow(u, data, now, { intent: 'person', people: [known.id], situation: 'ask' }, { intent: 'birthday', people: [known.id] }, { intent: 'reach' }), { people: [known.id] })
  return reply(u, name ? WRITE.personNew : WRITE.personNoName, [addRow(name)], follow(u, data, now, { intent: 'birthday' }, { intent: 'reach' }))
}

// ---------- rating a day ----------

function rateAnswer(u: Understood, data: AppData, now: Date): Reply {
  const day = !u.when ? isoDate(now) : u.when.to > isoDate(now) ? u.when.kind === 'day' ? u.when.to : isoDate(now) : u.when.to
  const first = u.pick === 'worst' ? WRITE.rateSorry : WRITE.rateGood, topic = { when: daySpan(day) }
  const next = follow({ ...u, ...topic }, data, now, { intent: 'day', when: daySpan(isoDate(addDays(startOfDay(now), 1))) }, { intent: 'worked' })
  if (day > isoDate(now)) return reply(u, WRITE.rateAhead, [], next, topic)
  if (!data.profile.birth) return reply(u, first, [], next, topic)
  const word = dayWord(parseIsoDate(day), data, now), before = data.pulses.filter(p => !p.meetingId && p.date === day).sort((a, b) => b.at.localeCompare(a.at))[0]
  const row = rowsCard({ icon: 'check', title: before ? WRITE.rateChangeRow(word) : WRITE.rateRow(word), to: { sheet: 'rate', id: day } })
  return reply(u, `${first} ${before ? WRITE.rated[before.rating] : WRITE.rateAsk(word)}`, [row], next, topic)
}

// ---------- save, drop and change ----------

/** The sheet that changes what a draft has made. */
const sheetOf = (draft: Draft, savedId?: string): { sheet: string; id: string } | null =>
  draft.kind === 'birthday' ? { sheet: 'person', id: draft.personId } : savedId ? { sheet: draft.kind, id: savedId } : null

/** The newest draft of the last ten messages that was saved and is still there. */
function savedRow(data: AppData): ChatCard | null {
  for (const message of data.chat.slice(-10).reverse()) {
    for (const card of [...(message.cards ?? [])].reverse()) {
      const to = card.type === 'draft' && card.state === 'saved' && draftState(data, card) === 'saved' ? sheetOf(card.draft, card.savedId) : null
      if (card.type === 'draft' && to) return rowsCard({ icon: 'edit', title: WRITE.changeRow[card.draft.kind], to })
    }
  }
  return null
}

function nothing(u: Understood, what: keyof typeof WRITE.nothing, data: AppData, now: Date): Reply {
  const row = what === 'change' ? savedRow(data) : null
  return reply(u, row ? WRITE.savedAlready : WRITE.nothing[what], row ? [row] : [], follow(u, data, now, today(now), { intent: 'help' }))
}

const save: Answer = (u, data, now) => {
  if (u.of === 'best-time' || u.of === 'good-time') return u.offered?.length ? saveRecommended(u, data, now) : nothing(u, 'save', data, now)
  return openDraft(data) ? { ...reply(u, WRITE.saved), act: 'save-draft' } : nothing(u, 'save', data, now)
}
const drop: Answer = (u, data, now) => openDraft(data) ? { ...reply(u, WRITE.notSaved), act: 'drop-draft' } : nothing(u, 'drop', data, now)

const INTENT: Record<Draft['kind'], Understood['intent']> = { note: 'note', 'follow-up': 'follow-up', meeting: 'meeting', goal: 'goal', date: 'date', birthday: 'date' }
/** What a draft means as a question, so that the next line ("make it Friday") builds on it. */
function meaning(draft: Draft, u: Understood, data: AppData): Understood {
  const base: Understood = { intent: INTENT[draft.kind], people: [], unknown: [], unsure: [] }, there = (id?: string) => id && data.people.some(p => p.id === id) ? [id] : []
  switch (draft.kind) {
    case 'note': return { ...base, text: draft.text, people: there(draft.personId), ...(draft.again ? { when: daySpan(draft.again.date) } : {}) }
    case 'follow-up': return { ...base, text: draft.text, people: there(draft.personId), ...(draft.due ? { when: daySpan(draft.due, draft.at) } : {}) }
    case 'goal': return { ...base, text: draft.title, horizon: draft.horizon, ...(draft.perWeek ? { perWeek: draft.perWeek } : {}) }
    case 'date': return { ...base, text: draft.title, people: there(draft.personId), ...(draft.calendar === 'lunar' ? { lunar: true as const } : {}), ...(u.when ? { when: u.when } : {}) }
    case 'birthday': return { ...base, what: 'birthday', people: there(draft.personId) }
    case 'meeting': return { ...base, text: draft.title, people: draft.personIds }
  }
}

/** The draft that replaces the open one, the way it was moved, and what follows. */
const replaced = (u: Understood, m: Moved, data: AppData, now: Date): Reply =>
  ({ text: m.text, cards: [draftCard(m.draft), ...m.cards], topic: { intent: 'meeting', people: [], unknown: [], unsure: [], ...m.topic }, act: 'replace-draft', replies: follow(u, data, now, ...m.next) })

const change: Answer = (u, data, now, zone) => {
  if (u.tone && (u.message || u.of === 'say')) return say({ ...u, intent: 'say' }, data, now, zone)
  const open = openDraft(data)
  if (!open) return nothing(u, 'change', data, now)
  const unsure = whoIsMeant(u, data, now)
  if (unsure) return unsure
  if (open.draft.kind === 'meeting') {
    const moved = changeMeeting(open.draft, u, livePeople(u, data), data, now)
    return !moved || typeof moved === 'string' ? reply(u, moved ?? WRITE.cannotChange, [], follow(u, data, now, today(now), { intent: 'help' })) : replaced(u, moved, data, now)
  }
  const result = changed(open.draft, u, livePeople(u, data), data, now)
  if (!result || typeof result === 'string') return reply(u, result ?? WRITE.cannotChange, [], follow(u, data, now, today(now), { intent: 'help' }))
  const topic = meaning(result.draft, u, data)
  return { text: result.same ? result.detail : WRITE.done(result.detail), cards: [draftCard(result.draft)], topic, act: 'replace-draft', replies: follow(topic, data, now, ...nextAfter(result.draft, topic, data, now)) }
}

export const write: Answers<WriteIntent> = {
  note: asked(noteAnswer), 'follow-up': asked(followUpAnswer), meeting: asked(meetingAnswer, { other: true }), goal: asked(goalAnswer), date: asked(dateAnswer), 'new-person': asked(personAnswer),
  rate: asked(rateAnswer), say: asked(say, { other: true }), change: asked(change), save: asked(save), drop: asked(drop),
}
