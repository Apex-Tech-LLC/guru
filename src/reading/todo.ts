// One thing to do in the same words wherever it stands in a list: Today, "Notes and reminders", an answer of Ask.
import { isoDate, parseIsoDate } from '../engine/dates'
import { firstName } from '../engine/names'
import type { Format } from '../lib/format'
import type { FollowUp, Person } from '../types'
import { cap } from './shared'

/** `personId` is null for a reminder of the user's own. `sub` is null when there is nothing to say under the text. */
export interface ToDoRow { id: string; personId: string | null; text: string; sub: string | null; done: boolean; late: boolean }

/** On Today itself (`onToday`) the word "today" says nothing, and a row that was just ticked keeps its words. */
export function toDoRow(item: FollowUp, person: Pick<Person, 'id' | 'name'> | null, now: Date, f: Format, { onToday = false } = {}): ToDoRow {
  const when = whenOf(item, now, f, onToday)
  return {
    id: item.id, personId: person?.id ?? null, text: item.text, done: !!item.doneAt, late: !item.doneAt && !!item.due && item.due < isoDate(now),
    sub: person ? [firstName(person.name), when].filter(Boolean).join(', ') : cap(when) || null,
  }
}

function whenOf(item: FollowUp, now: Date, f: Format, onToday: boolean): string {
  if (item.doneAt && !onToday) return `done ${f.relative(new Date(item.doneAt), now)}`
  if (!item.due) return 'no day'
  const today = isoDate(now), [hour, minute] = (item.at ?? '12:00').split(':').map(Number), moment = parseIsoDate(item.due, hour, minute)
  if (item.due < today) return `since ${f.relative(moment, now).replace(/^on /, '')}`
  if (item.due === today && onToday) return item.at ? f.time(moment) : ''
  return `${f.relative(moment, now)}${item.at ? ` at ${f.time(moment)}` : ''}`
}
