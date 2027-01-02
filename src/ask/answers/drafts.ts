// An `Understood` becomes a draft, and a draft with a change becomes the next one. Nothing is saved here: the card says "Save" and the page does the rest.
import { WRITE } from '../../content/say'
import { addDays, daysBetween, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { GOAL_LIMIT, canAddGoal } from '../../engine/goals'
import { nextKeep } from '../../engine/keep'
import { solarToLunar } from '../../engine/lunar'
import { possessive } from '../../engine/names'
import { birthMonthDay } from '../../engine/people'
import { formatOf } from '../../lib/format'
import type { AppData, ChatCard, Draft, Horizon, Person } from '../../types'
import { hourWord, numberWord } from '../phrase'
import type { Span, Understood } from '../types'
import { cap, daySpan, dayWord, nameOf } from './shared'
import { addRow } from './who'

type DraftOf<K extends Draft['kind']> = Extract<Draft, { kind: K }>
/** What the user would expect beside the draft: the sentence, and the rows that lead on. */
export interface Made { text: string; draft?: Draft; cards?: ChatCard[]; topic?: Partial<Understood> }

export const draftCard = (draft: Draft): ChatCard => ({ type: 'draft', draft, state: 'open' })
const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
export const HORIZON_GOES: Record<Horizon, string> = { week: 'the week', month: 'this month', year: 'this year', life: 'life' }
const HORIZON_OF: Record<Horizon, string> = { week: 'this week', month: 'this month', year: 'this year', life: 'life' }

// ---------- a day for a reminder ----------

/** The day a reminder comes up on. A longer time gives one day: its Monday, its Saturday or its first day; one that runs already gives tomorrow, or today when it ends today. */
export function dueFor(when: Span | undefined, now: Date): { due?: string; at?: string; over?: true } {
  const today = isoDate(now)
  if (!when) return {}
  if (when.to < today) return { over: true }
  if (when.kind === 'day') return { due: when.from, ...(when.at ? { at: when.at } : {}) }
  if (when.from <= today) return { due: when.to === today ? today : isoDate(addDays(startOfDay(now), 1)) }
  if (when.kind !== 'week') return { due: when.from }
  let day = parseIsoDate(when.from)
  while (day.getDay() !== 1 && isoDate(day) < when.to) day = addDays(day, 1)
  return { due: isoDate(day) }
}

/** Where the reminder will be: "You will see it tomorrow when you open GURU." */
export function seenWords(due: string, at: string | undefined, data: AppData, now: Date): string {
  const moment = at ? parseIsoDate(due, ...at.split(':').map(Number) as [number, number]) : null
  const ring = moment ? ` ${WRITE.cannotRing(hourWord(moment, data.settings))}` : ''
  return due === isoDate(now) ? `${WRITE.seenToday}${ring}` : `${WRITE.seen(dayWord(parseIsoDate(due), data, now, true))}${ring}`
}

// ---------- the kinds ----------

/** A person is named by the first of those still there, a name GURU does not know stands in front of the words. */
export function note(u: Understood, people: Person[], data: AppData, now: Date): Made {
  const text = u.text!.trim(), person = people[0], stranger = !person ? u.unknown[0] : undefined
  const words = stranger && !fold(text).includes(fold(stranger)) ? `${stranger}: ${text}` : text
  const day = u.when?.from
  const again = day && day > isoDate(now) ? { date: day, on: true } : undefined
  return {
    text: person ? WRITE.notePerson(nameOf(data, person)) : stranger ? WRITE.noteStranger(stranger) : WRITE.noteMine,
    draft: { kind: 'note', ...(person ? { personId: person.id } : {}), text: cap(words), ...(again ? { again } : {}) },
    topic: { people: person ? [person.id] : [] },
    ...(stranger ? { cards: [addRow(stranger)] } : {}),
  }
}

export function followUp(u: Understood, people: Person[], data: AppData, now: Date): Made {
  const person = people[0], { due, at, over } = dueFor(u.when, now), text = cap(u.text!.trim())
  const draft: DraftOf<'follow-up'> = { kind: 'follow-up', ...(person ? { personId: person.id } : {}), text, ...(due ? { due, ...(at ? { at } : {}) } : {}) }
  return {
    draft, topic: { people: person ? [person.id] : [], when: due ? daySpan(due, at) : undefined },
    text: due ? seenWords(due, at, data, now) : over ? WRITE.dayOver : WRITE.noDay,
  }
}

const FREQUENCY = /[\s,]*\b(?:about\s+)?(?:\d+|one|once|two|twice|three|four|five|six|seven)(?:\s+times?)?\s*(?:a|per|each|every)\s*week\b|[\s,]*\b(?:every\s+day|each\s+day|daily)\b/iu
/** A habit is called what is left without the words of how often. */
export function goalTitle(text: string, habit: boolean): string {
  const left = habit ? text.replace(FREQUENCY, '').trim() : text.trim()
  return cap(left || text.trim())
}

export function goal(u: Understood, data: AppData): Made {
  const horizon: Horizon = u.perWeek ? 'week' : u.horizon ?? 'week'
  if (!canAddGoal(data.goals, horizon)) return { text: WRITE.goalFull(numberWord(GOAL_LIMIT), HORIZON_OF[horizon]), topic: { horizon } }
  const draft: DraftOf<'goal'> = { kind: 'goal', horizon, title: goalTitle(u.text!, !!u.perWeek), ...(u.perWeek ? { perWeek: u.perWeek } : {}) }
  return { draft, text: `${WRITE.goalGoes(HORIZON_GOES[horizon])}${u.perWeek ? ` ${WRITE.goalTick}` : ''}`, topic: { horizon } }
}

/** The lunar day and month that a Western day falls on. */
function lunarOf(day: string): { month: number; day: number; leap?: true } {
  const [y, m, d] = day.split('-').map(Number), lunar = solarToLunar(d, m, y, 7)
  return { month: lunar.month, day: lunar.day, ...(lunar.leap ? { leap: true as const } : {}) }
}

/** "The next one is tomorrow, 8 January." and how far away it is. */
export function nextOne(draft: DraftOf<'date'>, data: AppData, now: Date): { text: string; day: string | null } {
  const day = nextKeep({ ...draft, id: '', createdAt: '' }, now)
  if (!day) return { text: WRITE.dateKept, day }
  const date = parseIsoDate(day), n = daysBetween(now, date)
  if (n === 0) return { text: WRITE.nextToday, day }
  const named = formatOf(data.settings).day(date, { year: date.getFullYear() !== now.getFullYear() })
  if (n === 1) return { text: WRITE.nextTomorrow(named), day }
  return { day, text: `${WRITE.nextOn(formatOf(data.settings).day(date, { weekday: true, year: date.getFullYear() !== now.getFullYear() }))} ${WRITE.away(n)}` }
}

/** A day to keep, in the Western or in the lunar calendar. */
export function date(u: Understood, people: Person[], data: AppData, now: Date): Made | null {
  if (!u.when) return null
  const person = people[0], from = u.when.from, [, month, day] = from.split('-').map(Number)
  const own = u.lunar ? lunarOf(from) : { month, day }
  const draft: DraftOf<'date'> = { kind: 'date', title: cap(u.text!.trim()), calendar: u.lunar ? 'lunar' : 'solar', ...own, ...(person ? { personId: person.id } : {}) }
  const next = nextOne(draft, data, now)
  return { draft, text: next.text, topic: { people: person ? [person.id] : [], ...(next.day ? { when: daySpan(next.day) } : {}) } }
}

/** A birthday is always the Western day; the year is the year of birth only when it lies before this year. */
export function birthday(u: Understood, person: Person, data: AppData, now: Date): Made | null {
  if (!u.when) return null
  const [y, month, day] = u.when.from.split('-').map(Number), year = y < now.getFullYear() ? y : undefined, name = nameOf(data, person)
  if (u.lunar) {
    const draft: DraftOf<'date'> = { kind: 'date', title: `${possessive(name)} birthday`, calendar: 'lunar', ...lunarOf(u.when.from), personId: person.id }
    const next = nextOne(draft, data, now)
    return { draft, text: next.text, topic: { people: [person.id], ...(next.day ? { when: daySpan(next.day) } : {}) } }
  }
  const draft: DraftOf<'birthday'> = { kind: 'birthday', personId: person.id, month, day, ...(year ? { year } : {}) }
  const had = birthMonthDay(person), format = formatOf(data.settings)
  const shown = (m: number, d: number) => format.day(new Date(2000, m - 1, d))
  const known = person.birth?.date ? Number(person.birth.date.slice(0, 4)) : undefined
  if (!had) return { draft, text: WRITE.keepBirthday(name), topic: { people: [person.id] } }
  const same = had.m === month && had.d === day
  if (same && (!year || year === known)) return { text: WRITE.haveAlready(shown(had.m, had.d), name), cards: [{ type: 'someone', personId: person.id }], topic: { people: [person.id] } }
  return { draft, topic: { people: [person.id] }, text: `${WRITE.have(shown(had.m, had.d), name)} ${same && !known ? WRITE.saveToAddYear : WRITE.saveToChange}` }
}

// ---------- a change ----------

/** What the draft was changed to, in a sentence that begins after "Done.". */
export interface Changed { draft: Draft; detail: string }

/** The goal list that would not take another goal for that time: a refusal, not a draft. */
export const full = (horizon: Horizon): string => WRITE.goalFull(numberWord(GOAL_LIMIT), HORIZON_OF[horizon])

export function changed(draft: Draft, u: Understood, people: Person[], data: AppData, now: Date): Changed | string | null {
  const person = people[0]
  switch (draft.kind) {
    case 'note': case 'follow-up': {
      if (u.when && draft.kind === 'follow-up') {
        const { due, at, over } = dueFor(u.when, now)
        if (!due || over) return null
        const keep = at ?? (draft.due ? draft.at : undefined)
        return { draft: { ...draft, due, ...(keep ? { at: keep } : { at: undefined }) }, detail: seenWords(due, keep, data, now) }
      }
      if (u.when && draft.kind === 'note') {
        const day = dueFor(u.when, now).due
        if (!day || day <= isoDate(now)) return null
        return { draft: { ...draft, again: { date: day, on: true } }, detail: WRITE.seenAgain(dayWord(parseIsoDate(day), data, now, true)) }
      }
      if (person && person.id !== draft.personId) return { draft: { ...draft, personId: person.id }, detail: WRITE.goesWith(nameOf(data, person)) }
      return null
    }
    case 'meeting': {
      if (u.minutes) return { draft: { ...draft, minutes: u.minutes }, detail: WRITE.takes(u.minutes) }
      const joined = people.filter(p => !draft.personIds.includes(p.id))
      if (!joined.length) return null
      return { draft: { ...draft, personIds: [...draft.personIds, ...joined.map(p => p.id)] }, detail: WRITE.joins(joined.map(p => nameOf(data, p))) }
    }
    case 'goal': {
      if (!u.horizon || u.horizon === draft.horizon) return null
      if (!canAddGoal(data.goals, u.horizon)) return full(u.horizon)
      const { perWeek: _habit, ...rest } = draft
      return { draft: { ...rest, horizon: u.horizon, ...(u.horizon === 'week' && draft.perWeek ? { perWeek: draft.perWeek } : {}) }, detail: WRITE.goalGoes(HORIZON_GOES[u.horizon]) }
    }
    case 'date': {
      if (!u.when) return null
      const [, month, day] = u.when.from.split('-').map(Number), own = draft.calendar === 'lunar' ? lunarOf(u.when.from) : { month, day }
      const { leap: _leap, ...rest } = draft
      const next: DraftOf<'date'> = { ...rest, ...own }
      return { draft: next, detail: nextOne(next, data, now).text }
    }
    case 'birthday': {
      if (!u.when) return null
      const [y, month, day] = u.when.from.split('-').map(Number), year = y < now.getFullYear() ? y : undefined
      const { year: _year, ...rest } = draft
      return { draft: { ...rest, month, day, ...(year ? { year } : {}) }, detail: WRITE.itIs(formatOf(data.settings).day(new Date(2000, month - 1, day))) }
    }
  }
}
