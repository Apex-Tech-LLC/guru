// The words and the decisions of the cards of Ask, without a screen: what a small line says, what "Saved" says, where a row may lead.
import { parseIsoDate, isoDate } from '../../engine/dates'
import { nextKeep } from '../../engine/keep'
import { firstName, possessive } from '../../engine/names'
import { parseHash, hrefOf } from '../../router'
import type { CalendarItem } from '../../services/calendarOut'
import { SHEET_NAMES, type SheetName } from '../../shell/sheets'
import type { AppData, ChatCard, ChatLink, ChatMessage, ChatPick, Draft, Horizon, KeepDate, Person } from '../../types'
import type { Format } from '../../lib/format'
import { formatOf } from '../../lib/format'
import { dayNumber } from '../../reading/shared'
import { listOf } from '../me/say'
import { callName } from '../people/support'

type DraftCard = Extract<ChatCard, { type: 'draft' }>

// ---------- where a row may lead ----------

export type Lead =
  | { kind: 'app'; href: string }
  | { kind: 'phone'; href: string }
  | { kind: 'web'; href: string }
  | { kind: 'sheet'; name: SheetName; id: string | null; values: Record<string, string> }
  | { kind: 'backup' }

/** What a row or a button may do. Everything that is not on this list is drawn as a plain row. One function decides, so that nothing else has to. */
export function leadsTo(link: ChatLink | undefined): Lead | null {
  if (!link) return null
  if ('act' in link) return link.act === 'backup' ? { kind: 'backup' } : null
  if ('sheet' in link) {
    const name = SHEET_NAMES.find(n => n === link.sheet)
    const values = link.values && typeof link.values === 'object' ? Object.entries(link.values).filter((e): e is [string, string] => typeof e[1] === 'string') : []
    return name ? { kind: 'sheet', name, id: typeof link.id === 'string' && link.id ? link.id : null, values: Object.fromEntries(values) } : null
  }
  const href = link.href
  if (typeof href !== 'string' || /[\s\u0000-\u001f]/.test(href)) return null
  if (href.startsWith('#/')) return hrefOf(parseHash(href)) === href ? { kind: 'app', href } : null
  if (/^(?:tel|sms|mailto):[^\s]+$/.test(href)) return { kind: 'phone', href }
  if (/^https:\/\/[^\s/][^\s]*$/.test(href)) return { kind: 'web', href }
  return null
}

// ---------- days ----------

/** "today", "tomorrow", "yesterday", else "Saturday, 9 January" (with the year when it is another one). */
export function dayWord(day: Date, now: Date, f: Format): string {
  const n = dayNumber(day) - dayNumber(now)
  return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : f.day(day, { weekday: true, year: day.getFullYear() !== now.getFullYear() })
}
export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

/** The quiet line where a new day begins in the conversation, by the id of the first message of each day. No line at all when everything shown is from today. */
export function dayLines(messages: Pick<ChatMessage, 'id' | 'at'>[], now: Date, f: Format): Map<string, string> {
  const lines = new Map<string, string>()
  let last = ''
  for (const message of messages) {
    const at = new Date(message.at), key = isoDate(at)
    if (key !== last) lines.set(message.id, capital(dayWord(at, now, f)))
    last = key
  }
  return messages.every(m => isoDate(new Date(m.at)) === isoDate(now)) ? new Map() : lines
}

// ---------- the page ----------

export const OFFLINE_LINE = 'Works offline. Ask about days, hours and people, or tell me what to write down.'
export const ONLINE_LINE = (service: string) => `Answers come from ${service}. Your notes go with the question.`
export const NO_INTERNET_LINE = 'You are offline, so GURU answers by itself.'
export const GONE_LINE = 'What stood here is gone.'

/** The heading above the starters. `about` is the person whose page led here. */
export const headingFor = (name: string, about: string | null): string =>
  about ? `What do you need to know about ${about}?` : name ? `What do you need to know, ${name}?` : 'What do you need to know?'
export const placeholderFor = (about: string | null): string => about ? `Ask about ${about}` : 'Ask GURU'

// ---------- a draft ----------

const HORIZON_WORD: Record<Horizon, string> = { week: 'this week', month: 'this month', year: 'this year', life: 'this chapter' }
const timesWord = (n: number) => `${n} ${n === 1 ? 'time' : 'times'} a week`
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
const findPerson = (data: AppData, id: string | undefined): Person | undefined => id ? data.people.find(p => p.id === id) : undefined
const at = (day: string, hour: string | undefined, f: Format, now: Date) => {
  const [h, m] = (hour ?? '12:00').split(':').map(Number), moment = parseIsoDate(day, h, m)
  return `${dayWord(moment, now, f)}${hour ? ` at ${f.time(moment)}` : ''}`
}
const monthDay = (month: number, day: number, f: Format, year?: number) => f.day(new Date(year ?? 2000, month - 1, day), year ? { year: true } : {})
/** "4 May, every year". A lunar date is written the way the sheet of the dates writes it. */
function keepText(d: Pick<KeepDate, 'calendar' | 'month' | 'day' | 'leap'>, f: Format, now: Date): string {
  const lunar = `${d.day} tháng ${d.month}${d.leap ? ' nhuận' : ''}`
  const next = nextKeep({ ...d, id: '', title: '', createdAt: '' }, now)
  if (next) return `${f.day(parseIsoDate(next), { weekday: true, year: true })}${d.calendar === 'lunar' ? `, ${lunar}` : ''}, every year`
  return `${d.calendar === 'lunar' ? lunar : monthDay(d.month, d.day, f)}, every year`
}

/** Who a meeting is with, as far as its title does not say it already: first names, and names that GURU does not know. */
function withWhom(draft: Extract<Draft, { kind: 'meeting' }>, data: AppData): string {
  const title = plain(draft.title)
  const names = [...draft.personIds.flatMap(id => { const p = findPerson(data, id); return p ? [callName(data.people, p)] : [] }), ...draft.names]
  return listOf(names.filter(name => !title.includes(plain(firstName(name)))))
}

/** The small line above the words of a draft. */
export function draftLine(draft: Draft, data: AppData, now: Date): string {
  const f = formatOf(data.settings), person = findPerson(data, 'personId' in draft ? draft.personId : undefined)
  switch (draft.kind) {
    case 'note': return person ? `Note for ${callName(data.people, person)}` : 'Your own note'
    case 'follow-up': return `Reminder${person ? ` about ${callName(data.people, person)}` : ''} ${draft.due ? `for ${at(draft.due, draft.at, f, now)}` : 'without a day'}`
    case 'meeting': {
      const start = new Date(draft.start), day = dayWord(start, now, f), who = withWhom(draft, data)
      return `Meeting${who ? ` with ${who}` : ''} ${/\d/.test(day) ? `on ${day}` : day}, ${f.range(start, new Date(+start + draft.minutes * 60000))}`
    }
    case 'goal': return `Goal for ${HORIZON_WORD[draft.horizon]}${draft.perWeek ? `, ${timesWord(draft.perWeek)}` : ''}`
    case 'date': return keepText(draft, f, now)
    case 'birthday': return `Birthday of ${person ? callName(data.people, person) : 'someone'}, ${monthDay(draft.month, draft.day, f, draft.year)}`
  }
}

/** "Show it again on 28 January". */
export const againLabel = (date: string, f: Format): string => `Show it again on ${f.day(parseIsoDate(date))}`

// ---------- a draft that was saved ----------

export interface Saved { title: string; sub: string; open: { sheet: SheetName; id: string | null; values?: Record<string, string> } | { href: string } }

/** The record that a saved draft made, as it is now. Null when it is gone. */
export function savedAs(draft: Draft, savedId: string | undefined, data: AppData, now: Date): Saved | null {
  const f = formatOf(data.settings)
  switch (draft.kind) {
    case 'note': {
      const own = data.notes.find(n => n.id === savedId), owner = data.people.find(p => p.notes.some(n => n.id === savedId)), note = own ?? owner?.notes.find(n => n.id === savedId)
      if (!note) return null
      return { title: note.text, sub: owner ? `Saved with ${callName(data.people, owner)}` : 'Saved in your notes', open: { sheet: 'note', id: note.id, values: owner ? { with: owner.id } : {} } }
    }
    case 'follow-up': {
      const own = data.reminders.find(x => x.id === savedId), owner = data.people.find(p => p.followUps.some(x => x.id === savedId)), item = own ?? owner?.followUps.find(x => x.id === savedId)
      if (!item) return null
      return { title: item.text, sub: item.due ? `Saved for ${at(item.due, item.at, f, now)}` : 'Saved without a day', open: { sheet: 'follow-up', id: item.id, values: owner ? { with: owner.id } : {} } }
    }
    case 'meeting': {
      const m = data.meetings.find(x => x.id === savedId)
      if (!m) return null
      const start = new Date(m.start), day = dayWord(start, now, f)
      return { title: m.title, sub: `Saved for ${day}, ${f.range(start, new Date(+start + m.minutes * 60000))}`, open: { sheet: 'prep', id: m.id } }
    }
    case 'goal': {
      const g = data.goals.find(x => x.id === savedId)
      return g ? { title: g.title, sub: `Saved for ${HORIZON_WORD[g.horizon]}`, open: { sheet: 'goal', id: g.id } } : null
    }
    case 'date': {
      const d = data.dates.find(x => x.id === savedId)
      return d ? { title: d.title, sub: `Saved for ${keepText(d, f, now)}`, open: { sheet: 'date', id: d.id } } : null
    }
    case 'birthday': {
      const p = findPerson(data, draft.personId)
      return p?.birth?.date || p?.birth?.monthDay ? { title: `${possessive(firstName(p.name))} birthday`, sub: `Saved with ${callName(data.people, p)}`, open: { href: `#/people/${encodeURIComponent(p.id)}` } } : null
    }
  }
}

/** What the toast says after "Save": the words of the sheet of that kind. */
export const SAVED_WORDS: Record<Draft['kind'], string> = {
  note: 'Note saved.', 'follow-up': 'Reminder saved.', meeting: 'Saved. Open it before you go in.', goal: 'Goal added.', date: 'Date saved.', birthday: 'Saved.',
}

// ---------- the calendar ----------

const enough = (from: Date, now: Date) => +from > +now
/** A meeting, or a reminder with an hour, that is still ahead can go to the calendar. */
export function canAddTo(draft: Draft, now: Date): boolean {
  if (draft.kind === 'meeting') return enough(new Date(draft.start), now)
  return draft.kind === 'follow-up' && !!draft.due && !!draft.at && enough(parseIsoDate(draft.due, ...draft.at.split(':').map(Number) as [number, number]), now)
}

/** The entry that GURU makes elsewhere for the same record, with the same `uid`, so that nothing stands twice in a calendar. Null for what is not ahead. */
export function calendarItem(draft: Draft, id: string, data: AppData, now: Date): CalendarItem | null {
  if (draft.kind === 'meeting') {
    const m = data.meetings.find(x => x.id === id)
    if (!m || m.source || !enough(new Date(m.start), now)) return null
    const start = new Date(m.start)
    return { uid: `meeting-${m.id}`, title: m.title, start, end: new Date(+start + m.minutes * 60000), place: m.place, alarms: [data.settings.remindBefore] }
  }
  if (draft.kind !== 'follow-up') return null
  const owner = data.people.find(p => p.followUps.some(x => x.id === id)), item = (owner?.followUps ?? data.reminders).find(x => x.id === id)
  if (!item?.due || !item.at) return null
  const start = parseIsoDate(item.due, ...item.at.split(':').map(Number) as [number, number])
  if (!enough(start, now)) return null
  return { uid: `follow-up-${item.id}-${item.due}`, title: owner ? `${firstName(owner.name)}: ${item.text}` : item.text, start, end: new Date(+start + 15 * 60000), alarms: [0] }
}

/** A time that GURU named can go to the calendar when the card has a title for it, it is still ahead and it is not a slow hour. */
export function pickItem(card: Extract<ChatCard, { type: 'dates' }>, pick: ChatPick, now: Date, remindBefore: number): CalendarItem | null {
  if (!card.title || !pick.start || !pick.end || pick.meetingId || pick.kind === 'careful' || !enough(new Date(pick.end), now)) return null
  return { uid: `ask-${pick.start}`, title: card.title, start: new Date(pick.start), end: new Date(pick.end), alarms: [remindBefore] }
}

/** A card that an open draft names a person of who is gone cannot be saved: it is left out. */
export const draftIsStranded = (card: DraftCard, data: AppData): boolean =>
  card.state === 'open' && 'personId' in card.draft && !!card.draft.personId && !findPerson(data, card.draft.personId)
