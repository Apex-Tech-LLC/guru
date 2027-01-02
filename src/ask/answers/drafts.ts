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
import type { Question } from '../wording'
import { cap, daySpan, dayWord, fold, nameOf } from './shared'
import { addRow } from './who'

type DraftOf<K extends Draft['kind']> = Extract<Draft, { kind: K }>
/** What the user would expect beside the draft: the sentence, and the rows that lead on. */
export interface Made { text: string; draft?: Draft; cards?: ChatCard[]; topic?: Partial<Understood>; /** the next questions, when the draft does not have the usual ones */ next?: (Question | null)[] }

export const draftCard = (draft: Draft): ChatCard => ({ type: 'draft', draft, state: 'open' })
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
/** "3 lần một tuần", "3 buổi/tuần", "tuần 3 lần", "mỗi ngày", "hằng ngày": read without marks. */
const DIGIT = '(?:\\d+|mot|hai|ba|bon|nam|sau|bay)', TIMES = '(?:lan|buoi|bua)'
const VIETNAMESE = new RegExp(`[\\s,]*\\b(?:${DIGIT}\\s*${TIMES}\\s*(?:/|(?:trong\\s+)?(?:mot|moi|1)\\s+)\\s*tuan|(?:moi\\s+)?tuan\\s*${DIGIT}\\s*${TIMES}|(?:moi|hang|tung)\\s+ngay)\\b`)

/** The text without what the pattern finds in its folded form. The words that stay keep their marks and capitals. */
function without(text: string, pattern: RegExp): string {
  const chars = [...text.normalize('NFC')], parts = chars.map(fold), found = pattern.exec(parts.join(''))
  if (!found) return text
  const owner = parts.flatMap((part, i) => [...part].map(() => i))
  return chars.slice(0, owner[found.index]).join('') + chars.slice(owner[found.index + found[0].length - 1] + 1).join('')
}

/** A habit is called what is left without the words of how often. */
export function goalTitle(text: string, habit: boolean): string {
  const left = habit ? without(text.replace(FREQUENCY, ''), VIETNAMESE).trim() : text.trim()
  return cap(left || text.trim())
}

export function goal(u: Understood, data: AppData): Made {
  const horizon: Horizon = u.perWeek ? 'week' : u.horizon ?? 'week'
  if (!canAddGoal(data.goals, horizon)) return { text: full(horizon), topic: { horizon } }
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

/** What the draft was changed to, in sentences that begin after "Done.". `same`: everything that was asked for stood there already. */
export interface Changed { draft: Draft; detail: string; same?: true }

/** One field of a draft that the line changes, and what it says about it. */
interface Step<D extends Draft> { patch: Partial<D>; detail: string }

/**
 * Every field that was asked for and differs is applied; the sentence says each of them. `asked`: a field that says something on its own was there,
 * so that nothing to change is "It says that already". A person does not count: the line may only carry the one from the answer before.
 */
function settle<D extends Draft>(draft: D, asked: boolean, steps: Step<D>[]): Changed | null {
  if (steps.length) return { draft: Object.assign({}, draft, ...steps.map(s => s.patch)), detail: steps.map(s => s.detail).join(' ') }
  return asked ? { draft, detail: WRITE.saysAlready, same: true } : null
}

/** The goal list that would not take another goal for that time: a refusal, not a draft. */
export const full = (horizon: Horizon): string => WRITE.goalFull(numberWord(GOAL_LIMIT), HORIZON_OF[horizon])

/** "once", "twice", "three times": how often a habit is done in a week. */
const oftenWord = (n: number): string => n === 1 ? 'once' : n === 2 ? 'twice' : `${numberWord(n).toLowerCase()} times`

export function changed(draft: Draft, u: Understood, people: Person[], data: AppData, now: Date): Changed | string | null {
  const person = people[0], withPerson = (id: string | undefined): Step<Extract<Draft, { personId?: string }>>[] => person && person.id !== id ? [{ patch: { personId: person.id }, detail: WRITE.goesWith(nameOf(data, person)) }] : []
  switch (draft.kind) {
    case 'follow-up': {
      const { due, at, over } = dueFor(u.when, now), keep = at ?? draft.at, moved = !!due && !over
      if (over) return WRITE.changeOver
      return settle(draft, moved, [
        ...moved && (due !== draft.due || keep !== draft.at) ? [{ patch: { due, at: keep }, detail: seenWords(due!, keep, data, now) }] : [],
        ...withPerson(draft.personId),
      ])
    }
    case 'note': {
      const { due: day, over } = dueFor(u.when, now), moved = !!day && day > isoDate(now)
      if (over) return WRITE.changeOver
      return settle(draft, moved, [
        ...moved && draft.again?.date !== day ? [{ patch: { again: { date: day!, on: true } }, detail: WRITE.seenAgain(dayWord(parseIsoDate(day!), data, now, true)) }] : [],
        ...withPerson(draft.personId),
      ])
    }
    case 'meeting': {
      const joined = people.filter(p => !draft.personIds.includes(p.id))
      return settle(draft, !!u.minutes, [
        ...u.minutes && u.minutes !== draft.minutes ? [{ patch: { minutes: u.minutes }, detail: WRITE.takes(u.minutes) }] : [],
        ...joined.length ? [{ patch: { personIds: [...draft.personIds, ...joined.map(p => p.id)] }, detail: WRITE.joins(joined.map(p => nameOf(data, p))) }] : [],
      ])
    }
    case 'goal': {
      const horizon = u.perWeek ? 'week' : u.horizon ?? draft.horizon
      if (horizon !== draft.horizon && !canAddGoal(data.goals, horizon)) return full(horizon)
      const habit = u.perWeek && u.perWeek !== draft.perWeek
      return settle(draft, !!u.horizon || !!u.perWeek, [
        ...horizon !== draft.horizon ? [{ patch: { horizon, ...(horizon === 'week' ? {} : { perWeek: undefined }) }, detail: WRITE.goalGoes(HORIZON_GOES[horizon]) }] : [],
        ...habit ? [{ patch: { perWeek: u.perWeek }, detail: WRITE.often(oftenWord(u.perWeek!)) }] : [],
      ])
    }
    case 'date': {
      const [, month, day] = u.when?.from.split('-').map(Number) ?? [], own: { month: number; day: number; leap?: true } | null = u.when ? draft.calendar === 'lunar' ? lunarOf(u.when.from) : { month, day } : null
      const moved = own && (own.month !== draft.month || own.day !== draft.day || !!own.leap !== !!draft.leap)
      return settle(draft, !!own, [
        ...moved ? [{ patch: { month: own.month, day: own.day, leap: own.leap }, detail: nextOne({ ...draft, ...own, leap: own.leap }, data, now).text }] : [],
        ...withPerson(draft.personId),
      ])
    }
    case 'birthday': {
      if (!u.when) return null
      const [y, month, day] = u.when.from.split('-').map(Number), year = y < now.getFullYear() ? y : undefined
      return settle(draft, true, month !== draft.month || day !== draft.day || year !== draft.year
        ? [{ patch: { month, day, year: year ?? undefined }, detail: WRITE.itIs(formatOf(data.settings).day(new Date(2000, month - 1, day))) }] : [])
    }
  }
}
