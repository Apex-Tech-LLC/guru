// A card of the conversation and the sheet that it opens.
// The sheet gets the place of the card (`card` in its values), never the words on it: an address stays in the browser's history, and many browsers copy their history to other devices.
import { commit, validDay, validHour, validMoment } from '../state/store'
import type { AppData, ChatCard, ChatLink, ChatPick, Draft, Horizon, Purpose } from '../types'

type DraftCard = Extract<ChatCard, { type: 'draft' }>

/** The place of a card: its message and its number there. */
export const cardRef = (messageId: string, card: number): string => `${messageId}.${card}`

const rawCardAt = (data: AppData, ref: string | undefined): unknown => {
  const dot = ref?.lastIndexOf('.') ?? -1
  if (!ref || dot < 1 || !/^\d+$/.test(ref.slice(dot + 1))) return null
  const cards = data.chat.find(message => message.id === ref.slice(0, dot))?.cards
  return Array.isArray(cards) ? cards[Number(ref.slice(dot + 1))] : null
}

/** The card at that place, or null when the message or the card is gone or cannot be read. */
export function cardAt(data: AppData, ref: string | undefined): ChatCard | null {
  return readCard(rawCardAt(data, ref))
}

/** How a draft card stands now. One that was saved and then taken back with "Undo" is open again. */
export function draftState(data: AppData, { draft, state, savedId }: DraftCard): DraftCard['state'] {
  if (state !== 'saved') return state
  const person = draft.kind === 'birthday' ? data.people.find(p => p.id === draft.personId) : undefined
  const there = draft.kind === 'birthday'
    ? !!(person?.birth?.date || person?.birth?.monthDay)
    : [data.notes, data.reminders, data.meetings, data.goals, data.dates, ...data.people.flatMap(p => [p.notes, p.followUps])].some(list => list.some(item => item.id === savedId))
  return there ? 'saved' : 'open'
}

/** What a sheet opened with "Change" starts from: the draft of that card, as long as it is open. */
export function draftAt(data: AppData, ref: string | undefined): Draft | null {
  const card = cardAt(data, ref)
  return card?.type === 'draft' && draftState(data, card) === 'open' ? card.draft : null
}

/** The sheet has saved what the card proposed: from now on the card says so and leads there. Call it after the save, so that "Undo" opens the card again. */
export function settleDraft(ref: string | undefined, savedId: string): void {
  if (!ref) return
  commit(data => {
    const card = rawCardAt(data, ref)
    if (readCard(card)?.type === 'draft') Object.assign(card as object, { state: 'saved', savedId })
  })
}

/** Inside a change: the draft card at that place is not wanted any more (`dropped`) or has been put aside for a newer one (`changed`). */
export function retireDraft(data: AppData, ref: string, state: 'dropped' | 'changed'): void {
  const card = rawCardAt(data, ref)
  if (readCard(card)?.type === 'draft') Object.assign(card as object, { state })
}

/** "Show it again on 28 January" of a note card: the switch writes its answer into the card, so that "Save" and "Change" start from it. */
export function showAgain(ref: string, on: boolean): void {
  commit(data => {
    const card = rawCardAt(data, ref), found = readCard(card)
    if (found?.type === 'draft' && found.draft.kind === 'note' && found.draft.again) Object.assign((card as { draft: { again: object } }).draft.again, { on })
  })
}

// ---------- reading a card ----------
// A restored backup can hold anything. `readCard` gives a card whose every field has its type, or null; nothing is drawn without it.
// A wrong optional field is left out, a wrong item of a list is left out, and a card that is left with nothing to say is none.

type Loose = Record<string, unknown>
const loose = (value: unknown): Loose => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Loose : {}
const oneOf = <T extends string>(value: unknown, list: readonly T[]): T | undefined => list.find(item => item === value)
const str = (value: unknown): string | undefined => typeof value === 'string' && value.trim() ? value : undefined
const day = (value: unknown): string | undefined => validDay(value) ? value : undefined
const moment = (value: unknown): string | undefined => validMoment(value) ? value : undefined
const int = (value: unknown, from: number, to: number): number | undefined => Number.isInteger(value) && (value as number) >= from && (value as number) <= to ? value as number : undefined
const items = (value: unknown): Loose[] => Array.isArray(value) ? value.map(loose) : []
const known = <T extends object>(fields: T): Partial<T> => Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) as Partial<T>

const HORIZONS = ['week', 'month', 'year', 'life'] as const satisfies readonly Horizon[]
const PURPOSES = ['ask', 'hard-talk', 'first-meeting', 'sign', 'launch', 'travel', 'together', 'start', 'finish'] as const satisfies readonly Purpose[]
const KINDS = ['best', 'good', 'even', 'careful'] as const
const AGENDA = ['meeting', 'birthday', 'date', 'follow-up'] as const
const OLD = ['verify', 'pick-date', 'brief', 'lunar', 'person', 'facts'] as const
/** Cards of version 1: their text stays in the conversation, they are not drawn. */
export const isOldCard = (card: ChatCard): boolean => (OLD as readonly string[]).includes(card.type)

function readPick(value: Loose): ChatPick | null {
  const date = day(value.date)
  if (!date) return null
  const start = moment(value.start), end = moment(value.end)
  const timed = !!start && !!end && Date.parse(end) > Date.parse(start)
  return { date, ...known({ start: timed ? start : undefined, end: timed ? end : undefined, kind: oneOf(value.kind, KINDS), text: str(value.text), meetingId: str(value.meetingId) }) }
}

export function readDraft(value: unknown): Draft | null {
  const d = loose(value), personId = str(d.personId), text = str(d.text)
  switch (d.kind) {
    case 'note': {
      const again = loose(d.again), date = day(again.date)
      return text ? { kind: 'note', text, ...known({ personId, again: date ? { date, on: again.on === true } : undefined }) } : null
    }
    case 'follow-up': {
      const due = day(d.due), at = due && validHour(d.at) ? d.at : undefined
      return text ? { kind: 'follow-up', text, ...known({ personId, due, at }) } : null
    }
    case 'meeting': {
      const title = str(d.title), start = moment(d.start), minutes = typeof d.minutes === 'number' && d.minutes > 0 && Number.isFinite(d.minutes) ? d.minutes : undefined
      const list = (v: unknown) => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x.trim()) : []
      return title && start && minutes ? { kind: 'meeting', title, start, minutes, personIds: list(d.personIds), names: list(d.names), ...known({ place: str(d.place) }) } : null
    }
    case 'goal': {
      const horizon = oneOf(d.horizon, HORIZONS), title = str(d.title)
      return horizon && title ? { kind: 'goal', horizon, title, ...known({ perWeek: int(d.perWeek, 1, 7) }) } : null
    }
    case 'date': {
      const title = str(d.title), calendar = oneOf(d.calendar, ['solar', 'lunar'] as const), month = int(d.month, 1, 12), dayOf = int(d.day, 1, calendar === 'lunar' ? 30 : 31)
      return title && calendar && month && dayOf ? { kind: 'date', title, calendar, month, day: dayOf, ...known({ leap: d.leap === true ? true : undefined, personId }) } : null
    }
    case 'birthday': {
      const month = int(d.month, 1, 12), dayOf = int(d.day, 1, 31), year = int(d.year, 1900, 2200)
      return personId && month && dayOf ? { kind: 'birthday', personId, month, day: dayOf, ...known({ year }) } : null
    }
    default: return null
  }
}

function readLink(value: unknown): ChatLink | undefined {
  const l = loose(value)
  if (typeof l.href === 'string') return { href: l.href }
  if (l.act === 'backup') return { act: 'backup' }
  if (typeof l.sheet === 'string' && l.sheet) {
    const values = Object.fromEntries(Object.entries(loose(l.values)).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
    return { sheet: l.sheet, ...known({ id: str(l.id), values: Object.keys(values).length ? values : undefined }) }
  }
  return undefined
}

const list = <T>(rows: (T | null)[]): T[] => rows.filter((row): row is T => row !== null)

/** The card as it is stored, made sure of; null when it cannot be drawn. */
export function readCard(value: unknown): ChatCard | null {
  const c = loose(value), personId = str(c.personId)
  switch (c.type) {
    case 'day': {
      const date = day(c.date), level = int(c.level, 0, 4), text = str(c.text)
      return date && level !== undefined && text ? { type: 'day', date, level: level as 0 | 1 | 2 | 3 | 4, text } : null
    }
    case 'dates': {
      const picks = list(items(c.picks).map(readPick))
      return picks.length ? { type: 'dates', picks, ...known({ purpose: oneOf(c.purpose, PURPOSES), personId, title: str(c.title) }) } : null
    }
    case 'someone': return personId ? { type: 'someone', personId, ...known({ text: str(c.text) }) } : null
    case 'prep': return str(c.meetingId) ? { type: 'prep', meetingId: c.meetingId as string } : null
    case 'goal-list': {
      const horizon = oneOf(c.horizon, HORIZONS)
      return horizon ? { type: 'goal-list', horizon, ...known({ goalId: str(c.goalId) }) } : null
    }
    case 'moon-date': return day(c.date) ? { type: 'moon-date', date: c.date as string } : null
    case 'agenda': {
      const rows = list(items(c.items).map(item => {
        const kind = oneOf(item.kind, AGENDA), id = str(item.id), date = day(item.date)
        return kind && id && date ? { kind, id, date, ...known({ personId: str(item.personId) }) } : null
      })).slice(0, 8)
      return rows.length ? { type: 'agenda', items: rows } : null
    }
    case 'notes': {
      const rows = list(items(c.items).map(item => str(item.id) ? { id: item.id as string, ...known({ personId: str(item.personId) }) } : null))
      return rows.length ? { type: 'notes', items: rows } : null
    }
    case 'words': return str(c.text) ? { type: 'words', text: c.text as string, ...known({ personId }) } : null
    case 'rows': {
      const rows = list(items(c.items).map(item => {
        const title = str(item.title)
        return title ? { title, ...known({ icon: str(item.icon), sub: str(item.sub), to: readLink(item.to) }) } : null
      }))
      return rows.length ? { type: 'rows', items: rows } : null
    }
    case 'calls': {
      const rows = list(items(c.items).map(item => str(item.label) && str(item.href) ? { label: item.label as string, href: item.href as string } : null))
      return rows.length ? { type: 'calls', items: rows } : null
    }
    case 'draft': {
      const draft = readDraft(c.draft), state = oneOf(c.state, ['open', 'saved', 'dropped', 'changed'] as const)
      return draft && state ? { type: 'draft', draft, state, ...known({ savedId: str(c.savedId) }) } : null
    }
    default: {
      const old = oneOf(c.type, OLD)
      return old ? { type: old, data: null } : null
    }
  }
}
