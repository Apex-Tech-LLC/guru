// The talk files: conversations with Ask, word for word. docs/leaf/ASK.md, section 11, explains how they are written.
import { readdirSync, readFileSync } from 'node:fs'
import type { Ability, Guess, Span, Understood } from '../../../src/ask/types'
import { isoDate } from '../../../src/engine/dates'
import type { AppData, ChatCard, ChatLink, Draft, Person, Role } from '../../../src/types'
import { NOW, ZONE, sam } from './check'

export interface Turn {
  line: number
  question: string
  meant: string
  text: string
  cards: string[]
  act?: string
  replies: string[]
}
export interface Talk {
  file: string
  world: string
  turns: Turn[]
}

const FOLDER = 'tests/unit/ask/talks'

export function readTalks(): Talk[] {
  const talks: Talk[] = []
  for (const file of readdirSync(FOLDER)
    .filter((name) => name.endsWith('.txt'))
    .sort()) {
    let world = 'sam'
    readFileSync(`${FOLDER}/${file}`, 'utf8')
      .split(/\r?\n/)
      .forEach((raw, i) => {
        if (!raw.trim() || raw.startsWith('#')) return
        const sign = raw.slice(0, raw.indexOf(' ')),
          rest = raw.slice(sign.length + 1)
        const talk = talks[talks.length - 1],
          turn = talk?.file === file ? talk.turns[talk.turns.length - 1] : undefined
        const next: Turn = { line: i + 1, question: rest, meant: '', text: '', cards: [], replies: [] }
        if (sign === '@') world = rest
        else if (sign === '?') talks.push({ file, world, turns: [next] })
        else if (!turn) throw new Error(`${file}:${i + 1} belongs to no question`)
        else if (sign === '??') talk.turns.push(next)
        else if (sign === '=') turn.meant = rest
        else if (sign === '>') turn.text = rest
        else if (sign === '+') turn.cards.push(rest)
        else if (sign === '') turn.cards.push(raw)
        else if (sign === '!') turn.act = rest
        else if (sign === '-') turn.replies = rest.split(' | ')
        else throw new Error(`${file}:${i + 1} cannot be read`)
      })
  }
  return talks
}

const WHEN =
  /^(?:(day|days|weekend|week|month|year):)?(\d{4}-\d\d-\d\d)(?:\.\.(\d{4}-\d\d-\d\d))?(?:T(\d\d:\d\d))?(?:\+(\d+))?(?:\/(morning|midday|afternoon|evening))?$/
function spanOf(value: string): Span {
  const found = WHEN.exec(value)
  if (!found) throw new Error(`"${value}" is no time`)
  const [, kind, from, to = from, at, minutes, part] = found
  return {
    kind: (kind ?? (to === from ? 'day' : 'days')) as Span['kind'],
    from,
    to,
    ...(at ? { at } : {}),
    ...(minutes ? { minutes: Number(minutes) } : {}),
    ...(part ? { part: part as Span['part'] } : {}),
  }
}

/** The fields of a `=` line that may hold anything: `text=*`. */
export const freeIn = (line: string): string[] =>
  [...line.replace(/ text="(.*)"$/, '').matchAll(/(\w+)=\*/g)].map((found) => found[1])

/** `best-time:ask`: an ability and the word that names its question. */
const DETAIL: Partial<Record<Ability, keyof Guess>> = {
  'best-time': 'purpose',
  'good-time': 'purpose',
  person: 'situation',
  say: 'message',
  rate: 'pick',
}
function guessOf(value: string): Guess {
  const [intent, detail] = value.split(':') as [Ability, string | undefined]
  return { intent, ...(detail ? { [DETAIL[intent] ?? 'topic']: detail } : {}) }
}

/** The `=` line. A name that belongs to several people gets their ids from the data. */
export function meantOf(line: string, data: AppData): Understood {
  const [, head, text] = /^(.*?)(?: text="(.*)")?$/.exec(line)!,
    [intent, ...fields] = head.split(' ')
  const meant: Record<string, unknown> = { intent, people: [], unknown: [], unsure: [] }
  for (const field of fields) {
    const [key, value] = field.split('=')
    if (value === '*') continue
    meant[key] =
      value === undefined
        ? true
        : key === 'when'
          ? spanOf(value)
          : key === 'people' || key === 'unknown'
            ? value.split(',')
            : key === 'unsure'
              ? [{ name: value, ids: data.people.filter((p) => p.name.split(' ').includes(value)).map((p) => p.id) }]
              : key === 'near'
                ? value.split(',').map(guessOf)
                : ['nth', 'perWeek', 'minutes'].includes(key)
                  ? Number(value)
                  : value
  }
  if (text !== undefined) meant.text = text
  return meant as unknown as Understood
}

const person = (id: string, name: string, role: Role): Person => ({
  id,
  name,
  role,
  circle: 'active',
  manual: [],
  notes: [],
  followUps: [],
  createdAt: NOW.toISOString(),
})
const WORLDS: Record<string, (d: AppData) => void> = {
  sam: () => {},
  'no-birthday': (d) => {
    delete d.profile.birth
  },
  'no-time': (d) => {
    const birth = d.profile.birth!
    delete birth.time
    delete birth.timeWindow
    birth.timeTier = 'not_public'
  },
  'no-people': (d) => {
    d.people = []
    d.meetings = []
    for (const date of d.dates) delete date.personId
  },
  new: (d) => {
    d.profile.name = ''
    delete d.profile.birth
    d.people = []
    d.meetings = []
    d.goals = []
    d.dates = []
    d.pulses = []
    d.reviews = []
  },
  kim: (d) => {
    d.people.push(person('kim', 'Kim Ngo', 'coworker'))
  },
  'two-minhs': (d) => {
    d.people.push(person('minh-pham', 'Minh Pham', 'friend'))
  },
  ai: (d) => {
    d.settings.ai = { kind: 'gemini', key: 'made-up-key-7Kd2', model: 'gemini-flash-latest' }
  },
}
export function worldOf(words: string): { data: AppData; now: Date; zone: string } {
  let now = NOW,
    zone = ZONE
  const data = sam()
  for (const word of words.split(' ')) {
    if (word.startsWith('now=')) now = new Date(word.slice(4))
    else if (word.startsWith('zone=')) zone = word.slice(5)
    else if (WORLDS[word]) WORLDS[word](data)
    else throw new Error(`there is no world "${word}"`)
  }
  return { data, now, zone }
}

const two = (n: number) => String(n).padStart(2, '0')
const clock = (iso: string) => {
  const d = new Date(iso)
  return `${two(d.getHours())}:${two(d.getMinutes())}`
}
const word = (value: string | undefined) => (value === undefined ? '' : ` ${value}`)
const quoted = (value: string | undefined) => (value === undefined ? '' : ` "${value}"`)
function target(to: ChatLink): string {
  if ('act' in to) return `act ${to.act}`
  if ('href' in to) return to.href
  return [
    'sheet',
    to.sheet,
    ...(to.id ? [to.id] : []),
    ...Object.entries(to.values ?? {}).map(([key, value]) => `${key}=${value}`),
  ].join(' ')
}
function draftLine(d: Draft): string {
  switch (d.kind) {
    case 'note':
      return `note${word(d.personId)}${quoted(d.text)}${d.again ? ` again ${d.again.date} ${d.again.on ? 'on' : 'off'}` : ''}`
    case 'follow-up':
      return `follow-up${word(d.personId)}${quoted(d.text)}${word(d.due)}${word(d.at)}`
    case 'meeting':
      return `meeting${quoted(d.title)} ${isoDate(new Date(d.start))} ${clock(d.start)}+${d.minutes}${d.personIds.map(word).join('')}${d.names.map(quoted).join('')}${d.place ? ` at${quoted(d.place)}` : ''}`
    case 'goal':
      return `goal ${d.horizon}${quoted(d.title)}${d.perWeek ? ` perWeek ${d.perWeek}` : ''}`
    case 'date':
      return `date ${d.calendar}${d.leap ? ' leap' : ''} ${d.month}-${d.day}${quoted(d.title)}${word(d.personId)}`
    case 'birthday':
      return `birthday ${d.personId} ${d.year ? `${d.year}-` : ''}${d.month}-${d.day}`
  }
}
/** A card the way the talk files write it. */
export function lines(card: ChatCard): string[] {
  switch (card.type) {
    case 'day':
      return [`day ${card.date} level ${card.level}`]
    case 'dates':
      return [
        `dates ${card.purpose ?? '-'}${word(card.personId)}${quoted(card.title)}`,
        ...card.picks.map(
          (pick) =>
            `  ${pick.date}${pick.start ? ` ${clock(pick.start)}-${clock(pick.end!)}` : ''}${word(pick.kind)}${quoted(pick.text)}${word(pick.meetingId)}`,
        ),
      ]
    case 'someone':
      return [`someone ${card.personId}${quoted(card.text)}`]
    case 'prep':
      return [`prep ${card.meetingId}`]
    case 'goal-list':
      return [`goal-list ${card.horizon}${word(card.goalId)}`]
    case 'moon-date':
      return [`moon-date ${card.date}`]
    case 'agenda':
      return [
        'agenda',
        ...card.items.map(
          (item) => `  ${item.date} ${item.kind} ${item.id}${item.kind === 'follow-up' ? word(item.personId) : ''}`,
        ),
      ]
    case 'notes':
      return ['notes', ...card.items.map((item) => `  ${item.id}${word(item.personId)}`)]
    case 'words':
      return [`words${word(card.personId)}${quoted(card.text)}`]
    case 'rows':
      return [
        'rows',
        ...card.items.map(
          (item) =>
            `  ${item.icon ? `[${item.icon}] ` : ''}${item.title}${item.sub ? ` | ${item.sub}` : ''}${item.to ? ` -> ${target(item.to)}` : ''}`,
        ),
      ]
    case 'calls':
      return ['calls', ...card.items.map((item) => `  ${item.label} -> ${item.href}`)]
    case 'draft':
      return [`draft ${draftLine(card.draft)}`]
    default:
      return [`an old card: ${card.type}`]
  }
}
