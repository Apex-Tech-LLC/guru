// One thing to do in the same words wherever it stands in a list: Today, "Notes and reminders", an answer of Ask.
import { isoDate, parseIsoDate } from '../engine/dates'
import { firstName } from '../engine/names'
import { formatOf, type Format } from '../lib/format'
import type { AppData, FollowUp, Person } from '../types'
import { cap } from './shared'

/** `personId` is null for a reminder of the user's own. `sub` is null when there is nothing to say under the text. */
export interface ToDoRow { id: string; personId: string | null; text: string; sub: string | null; done: boolean; late: boolean }

/** A row says what it said before it was ticked on Today (`onToday`: no "today"), under a heading that names the day (`onDay`: only the hour) and where it is asked to (`keepWords`). */
interface Words { onToday?: boolean; onDay?: boolean; keepWords?: boolean }

export function toDoRow(item: FollowUp, person: Pick<Person, 'id' | 'name'> | null, now: Date, f: Format, words: Words = {}): ToDoRow {
  const when = whenOf(item, now, f, words)
  return {
    id: item.id, personId: person?.id ?? null, text: item.text, done: !!item.doneAt, late: !item.doneAt && !!item.due && item.due < isoDate(now),
    sub: person ? [firstName(person.name), when].filter(Boolean).join(', ') : cap(when) || null,
  }
}

function whenOf(item: FollowUp, now: Date, f: Format, { onToday = false, onDay = false, keepWords = false }: Words): string {
  if (item.doneAt && !(onToday || onDay || keepWords)) return `done ${f.relative(new Date(item.doneAt), now)}`
  if (!item.due) return 'no day'
  const today = isoDate(now), [hour, minute] = (item.at ?? '12:00').split(':').map(Number), moment = parseIsoDate(item.due, hour, minute)
  if (onDay) return item.at ? f.time(moment) : ''
  if (item.due < today) return `since ${f.relative(moment, now).replace(/^on /, '')}`
  if (item.due === today && onToday) return item.at ? f.time(moment) : ''
  return `${f.relative(moment, now)}${item.at ? ` at ${f.time(moment)}` : ''}`
}

interface Owned { item: FollowUp; person: Person | null }
const everything = (data: AppData): Owned[] => [
  ...data.reminders.map(item => ({ item, person: null })),
  ...data.people.flatMap(person => person.followUps.map(item => ({ item, person }))),
].filter(x => x.item.text.trim())

const written = (a: FollowUp, b: FollowUp) => a.createdAt.localeCompare(b.createdAt)
/** An hour comes before no hour, then the earlier hour, then the order in which they were written. */
const byHour = (a: FollowUp, b: FollowUp) => +!a.at - +!b.at || (a.at ?? '').localeCompare(b.at ?? '') || written(a, b)
const rowOf = ({ item, person }: Owned, now: Date, f: Format, words: Words) => toDoRow(item, person, now, f, words)

/** Today's own order: what is due today by its hour, then the late ones, the newest day first. Ticking moves nobody. */
function todayFirst(today: string) {
  return (a: FollowUp, b: FollowUp) => +(b.due === today) - +(a.due === today) || (a.due === today ? byHour(a, b) : b.due!.localeCompare(a.due!) || byHour(a, b))
}

/** The list of Today: what is due today or late and still open, and what was ticked today from that list. `more` counts the open ones that stay out of the first five. */
export function toDo(data: AppData, now: Date): { rows: ToDoRow[]; more: number } {
  const today = isoDate(now), f = formatOf(data.settings), rows: ToDoRow[] = []
  const list = everything(data).filter(({ item }) => !!item.due && item.due <= today && (!item.doneAt || isoDate(new Date(item.doneAt)) === today)).sort((a, b) => todayFirst(today)(a.item, b.item))
  let open = 0, more = 0
  for (const x of list) {
    if (!x.item.doneAt && open === 5) { more++; continue }
    if (!x.item.doneAt) open++
    else if (more) continue
    rows.push(rowOf(x, now, f, { onToday: true }))
  }
  return { rows, more }
}

/** Everything that is due on one day, done or not, for the page of that day. The day is named by the heading above. */
export function dueOn(data: AppData, date: string, now: Date): ToDoRow[] {
  const f = formatOf(data.settings)
  return everything(data).filter(({ item }) => item.due === date).sort((a, b) => byHour(a.item, b.item)).map(x => rowOf(x, now, f, { onDay: true }))
}

export interface Mine { open: ToDoRow[]; notes: { id: string; text: string; when: string }[]; done: ToDoRow[] }

/**
 * What the sheet "Notes and reminders" shows. `keep` holds what was ticked while the sheet stood open: it stays among the open ones, in its place.
 */
export function mine(data: AppData, now: Date, keep: ReadonlySet<string> = new Set()): Mine {
  const f = formatOf(data.settings), today = isoDate(now), list = everything(data)
  const stays = ({ item }: Owned) => !item.doneAt || keep.has(item.id)
  const dated = list.filter(x => stays(x) && x.item.due).sort((a, b) => a.item.due!.localeCompare(b.item.due!) || byHour(a.item, b.item))
  const undated = list.filter(x => stays(x) && !x.item.due).sort((a, b) => written(b.item, a.item))
  const done = list.filter(x => !stays(x)).sort((a, b) => b.item.doneAt!.localeCompare(a.item.doneAt!)).slice(0, 20)
  const yesterday = isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  const dayOf = (at: Date) => isoDate(at) === today ? 'Today' : isoDate(at) === yesterday ? 'Yesterday' : f.day(at, { year: at.getFullYear() !== now.getFullYear() })
  return {
    open: [...dated, ...undated].map(x => rowOf(x, now, f, { keepWords: true })),
    notes: [...data.notes].filter(n => n.text.trim()).sort((a, b) => b.at.localeCompare(a.at)).map(n => ({ id: n.id, text: n.text, when: dayOf(new Date(n.at)) })),
    done: done.map(x => rowOf(x, now, f, {})),
  }
}
