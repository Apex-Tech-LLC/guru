// What every answer of Ask has to hold, whoever wrote it, and the world it is tested in. Used by all tests in this folder.
import { readFileSync } from 'node:fs'
import { expect, vi } from 'vitest'
import { contextOf, openDraft, topicOf } from '../../../src/ask/context'
import type { AskContext, Reply, Understood } from '../../../src/ask/types'
import { understand } from '../../../src/ask/understand'
import { parseIsoDate } from '../../../src/engine/dates'
import { framingFor, hasRomanceWording } from '../../../src/engine/framing'
import { firstName } from '../../../src/engine/names'
import { isIcon } from '../../../src/parts/icons'
import { dayReading } from '../../../src/reading/day'
import { hrefOf, parseHash } from '../../../src/router'
import { SHEET_NAMES, type SheetName } from '../../../src/shell/sheets'
import { normalise, validDay, validHour } from '../../../src/state/store'
import type { AppData, ChatCard, ChatLink, ChatMessage, Draft, Person, Role } from '../../../src/types'
import { checkText } from '../reading/check'

// ---------- the world of the tests ----------

/** The day of the drawings: Thursday 7 January 2027, 2:08 pm in Los Angeles. */
export const NOW = new Date('2027-01-07T14:08:00-08:00')
export const ZONE = 'America/Los_Angeles'

/** For `beforeEach`: the clock of Los Angeles and the region of the drawings ("7 January", 12 hours, weeks from Sunday). Afterwards: `vi.restoreAllMocks()` and `vi.unstubAllEnvs()`. */
export function inLosAngeles(locale = 'en-IN'): void {
  vi.stubEnv('TZ', ZONE)
  const Format = Intl.DateTimeFormat
  vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(((own?: string | string[], options?: Intl.DateTimeFormatOptions) => new Format(own ?? locale, options)) as typeof Format)
}

/** What Sam, the made-up user of the drawings, has saved. */
export function sam(change: (data: AppData) => void = () => {}): AppData {
  const data = normalise(JSON.parse(readFileSync('docs/leaf/prototype/user.json', 'utf8')))
  change(data)
  return data
}

type Row = [id: string, name: string, role?: Role]
/** The two sets of people of the question tables. Set b has the Vietnamese names and the names that are also words. */
export const PEOPLE: Record<'a' | 'b' | 'c', Row[]> = {
  c: [['dana', 'Dana Whitfield', 'boss'], ['minh', 'Minh Tran'], ['minh-pham', 'Minh Pham'], ['priya', 'Priya Natarajan'], ['alex', 'Alex Romero'], ['linh', 'Linh Pham'], ['mom', 'Mom'], ['will', 'Will Chen'], ['may', 'May Lee']],
  a: [['dana', 'Dana Whitfield', 'boss'], ['minh', 'Minh Tran'], ['priya', 'Priya Natarajan'], ['alex', 'Alex Romero'], ['linh', 'Linh Pham'], ['mom', 'Mom'], ['will', 'Will Chen'], ['may', 'May Lee']],
  b: [['dana', 'Dana Whitfield', 'boss'], ['an', 'An Nguyễn'], ['my', 'My Lê'], ['me', 'Mẹ'], ['tuan', 'Tuấn Trần'], ['thu', 'Thu Hà'], ['son', 'Sơn Phạm'], ['long', 'Long Vũ'], ['mai', 'Mai Hoàng'], ['sang', 'Sang Đỗ'],
    ['thang', 'Thắng Bùi'], ['van', 'Vân Anh'], ['bill', 'Bill Carter'], ['art', 'Art Lopez'], ['mark', 'Mark Olsen'], ['grace', 'Grace Kim'], ['june', 'June Park']],
}
/** What a line of the question tables is read against: nobody's page, weeks from Monday, the month first ("1/15"). `last` is what the line before was understood as. */
export function tableContext(set: 'a' | 'b' | 'c', last: Understood | null = null): AskContext {
  const people: Person[] = PEOPLE[set].map(([id, name, role = 'friend']) => ({ id, name, role, circle: 'active', followUps: [], notes: [], manual: [], createdAt: '2026-01-01T12:00:00.000Z' }))
  return { now: NOW, people, dayFirst: false, waking: [7, 22], workHours: [9, 17], workdays: [1, 2, 3, 4, 5], busy: [], last, about: null }
}

/** The data as it is stored after this question and this answer. */
export function talked(data: AppData, question: string, reply: Reply): AppData {
  const at = NOW.toISOString(), id = `message-${data.chat.length}`
  const messages: ChatMessage[] = [
    { id: `${id}-question`, at, from: 'user', text: question },
    { id, at, from: 'guru', text: reply.text, cards: reply.cards, replies: reply.replies, topic: reply.topic },
  ]
  return { ...data, chat: [...data.chat, ...JSON.parse(JSON.stringify(messages))] }
}

/** `understand` is written by another package: until it knows a plain question, next questions cannot be checked. */
export const understands = (): boolean => understand('How is tomorrow?', tableContext('a')).intent !== 'lost'

// ---------- the words ----------

/** What the user typed or imported. It is shown as it is, so the rules for GURU's own words do not apply to it. */
export function ownWords(data: AppData, topic: Understood): string[] {
  const lines = (owner: Pick<Person, 'notes' | 'followUps'>) => [...owner.notes, ...owner.followUps].map(x => x.text)
  const all = [
    data.profile.name, topic.text, topic.place, ...topic.unknown, ...lines({ notes: data.notes, followUps: data.reminders }),
    ...data.people.flatMap(p => [p.name, firstName(p.name), p.org, p.title, p.lives?.name, p.birthSource, ...p.manual, ...lines(p)]),
    ...data.meetings.flatMap(m => [m.title, m.goal, m.place]), ...data.goals.map(g => g.title), ...data.dates.map(d => d.title),
    ...data.reviews.flatMap(r => [r.went_well, r.got_in_way, r.next_focus]),
    // The name of the AI service, which is also a sign.
    topic.intent === 'help' ? 'Gemini' : undefined,
  ]
  return [...new Set(all.filter((x): x is string => !!x?.trim()))].sort((a, b) => b.length - a.length)
}
/** GURU's own sentence: the user's words stand there as X. */
export function guruOnly(text: string, own: string[]): string {
  return own.reduce((rest, words) => rest.replace(new RegExp(`(?<![\\p{L}\\p{N}])${words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu'), 'X'), text)
}
/** Everyday words that only look like words from astrology. */
export const EVERYDAY = /\b(?:to sign|sign then|sign something|full moon|mov(?:e|ing) house)\b/gi
function wordsOf(card: ChatCard): string[] {
  switch (card.type) {
    case 'day': case 'words': return [card.text]
    case 'someone': return card.text === undefined ? [] : [card.text]
    case 'dates': return card.picks.flatMap(pick => pick.text === undefined ? [] : [pick.text])
    case 'rows': return card.items.flatMap(item => item.sub === undefined ? [item.title] : [item.title, item.sub])
    case 'calls': return card.items.map(item => item.label)
    default: return []
  }
}

// ---------- the cards ----------

/** The sheets that open one record of the user. */
const RECORDS: Partial<Record<SheetName, 'people' | 'meetings' | 'goals' | 'dates'>> = {
  person: 'people', reach: 'people', meeting: 'meetings', prep: 'meetings', debrief: 'meetings', goal: 'goals', date: 'dates',
}
function checkLink(link: ChatLink, data: AppData): void {
  if ('act' in link) expect(link.act).toBe('backup')
  else if ('sheet' in link) {
    expect(SHEET_NAMES, 'a card opens a sheet that exists').toContain(link.sheet)
    const records = RECORDS[link.sheet as SheetName]
    if (records && link.id) expect(data[records].map(x => x.id), `the sheet ${link.sheet} opens something that is there`).toContain(link.id)
  } else if (link.href.startsWith('#')) {
    const route = parseHash(link.href)
    expect(hrefOf(route), 'an address of the app is one it knows').toBe(link.href)
    if (route.name === 'people' && route.id) expect(data.people.map(p => p.id)).toContain(route.id)
  } else expect(link.href, 'a card leads only to safe addresses').toMatch(/^(?:tel:|sms:|mailto:|https:\/\/)\S+$/)
}
function checkDraft(draft: Draft, data: AppData): void {
  const people = data.people.map(p => p.id)
  if ('personId' in draft && draft.personId !== undefined) expect(people).toContain(draft.personId)
  switch (draft.kind) {
    case 'note':
      expect(draft.text.trim()).not.toBe('')
      if (draft.again) expect(validDay(draft.again.date)).toBe(true)
      break
    case 'follow-up':
      expect(draft.text.trim()).not.toBe('')
      if (draft.due !== undefined) expect(validDay(draft.due)).toBe(true)
      if (draft.at !== undefined) expect(draft.due !== undefined && validHour(draft.at), 'an hour stands beside its day').toBe(true)
      break
    case 'meeting':
      expect(draft.title.trim()).not.toBe('')
      expect(Number.isFinite(Date.parse(draft.start)) && draft.minutes > 0).toBe(true)
      for (const id of draft.personIds) expect(people).toContain(id)
      for (const name of draft.names) expect(name.trim()).not.toBe('')
      break
    case 'goal':
      expect(draft.title.trim()).not.toBe('')
      if (draft.perWeek !== undefined) expect(draft.horizon === 'week' && draft.perWeek >= 1 && draft.perWeek <= 7, 'a habit is a goal of the week').toBe(true)
      break
    case 'date':
      expect(draft.title.trim()).not.toBe('')
      expect(draft.month >= 1 && draft.month <= 12 && draft.day >= 1 && draft.day <= (draft.calendar === 'lunar' ? 30 : 31)).toBe(true)
      break
    case 'birthday':
      expect(validDay(`${draft.year ?? 2000}-${String(draft.month).padStart(2, '0')}-${String(draft.day).padStart(2, '0')}`)).toBe(true)
  }
}
function checkCard(card: ChatCard, data: AppData, now: Date): void {
  const people = data.people.map(p => p.id), meetings = data.meetings.map(m => m.id)
  const followUps = (personId?: string) => personId === undefined ? data.reminders : data.people.find(p => p.id === personId)?.followUps ?? []
  const notes = (personId?: string) => personId === undefined ? data.notes : data.people.find(p => p.id === personId)?.notes ?? []
  if ('personId' in card && card.personId !== undefined) expect(people).toContain(card.personId)
  switch (card.type) {
    case 'day': {
      expect(validDay(card.date)).toBe(true)
      const day = dayReading(data, parseIsoDate(card.date), now)
      expect([card.level, card.text], 'a day says in Ask what its leaf says').toEqual([day.level, day.say])
      break
    }
    case 'dates':
      expect(card.picks.length).toBeGreaterThan(0)
      for (const pick of card.picks) {
        expect(validDay(pick.date)).toBe(true)
        if (pick.start !== undefined || pick.end !== undefined) expect(Date.parse(pick.end!), 'a time starts before it ends').toBeGreaterThan(Date.parse(pick.start!))
        if (pick.meetingId !== undefined) expect(meetings).toContain(pick.meetingId)
      }
      break
    case 'someone': break
    case 'prep': expect(meetings).toContain(card.meetingId); break
    case 'goal-list': if (card.goalId !== undefined) expect(data.goals.map(g => g.id)).toContain(card.goalId); break
    case 'moon-date': expect(validDay(card.date)).toBe(true); break
    case 'agenda':
      expect(card.items.length > 0 && card.items.length <= 8, 'one to eight rows, then a link').toBe(true)
      for (const item of card.items) {
        expect(validDay(item.date)).toBe(true)
        const there = item.kind === 'meeting' ? meetings : item.kind === 'birthday' ? people : item.kind === 'date' ? data.dates.map(d => d.id) : followUps(item.personId).map(f => f.id)
        expect(there, `the ${item.kind} is there`).toContain(item.id)
      }
      break
    case 'notes':
      expect(card.items.length).toBeGreaterThan(0)
      for (const item of card.items) expect(notes(item.personId).map(n => n.id)).toContain(item.id)
      break
    case 'words':
      // A private note never goes into a message to somebody.
      for (const text of [...data.notes, ...data.reminders, ...data.people.flatMap(p => [...p.notes, ...p.followUps])].map(x => x.text)) expect(card.text).not.toContain(text)
      break
    case 'rows':
      expect(card.items.length).toBeGreaterThan(0)
      for (const item of card.items) {
        if (item.icon !== undefined) expect(isIcon(item.icon), `there is an icon "${item.icon}"`).toBe(true)
        if (item.to) checkLink(item.to, data)
      }
      break
    case 'calls':
      expect(card.items.length).toBeGreaterThan(0)
      for (const item of card.items) expect(item.href).toMatch(/^(?:tel:|sms:|https:\/\/)\S+$/)
      break
    case 'draft':
      expect(card.state, 'nothing is saved before "Save"').toBe('open')
      checkDraft(card.draft, data)
      break
    default: expect.fail(`GURU no longer makes cards of the kind "${card.type}"`)
  }
}

// ---------- the answer ----------

/**
 * `astro`: an answer about charts may use their words. `sentences`: the most sentences of the text, three unless an answer needs more (danger, health).
 * `data` is what the answer was made from, with the conversation before it.
 */
export function checkReply(reply: Reply, data: AppData, now: Date = NOW, { astro = false, sentences = 3 }: { astro?: boolean; sentences?: number } = {}): void {
  const own = ownWords(data, reply.topic), said = [reply.text, ...reply.cards.flatMap(wordsOf)]
  for (const text of said) checkText(guruOnly(text, own).replace(EVERYDAY, 'X'), astro)
  // The next questions are the user's words: "What is my rising sign?" may stand there.
  for (const text of reply.replies) checkText(guruOnly(text, own), true)
  expect(guruOnly(reply.text, own).match(/[.?](?=\s|$)/g)?.length ?? 0, `at most ${sentences} sentences: ${reply.text}`).toBeLessThanOrEqual(sentences)
  for (const card of reply.cards) checkCard(card, data, now)

  // Work stays work.
  const about = new Set([...reply.topic.people, ...reply.cards.flatMap(card => 'personId' in card && card.personId ? [card.personId] : [])])
  if (data.people.some(p => about.has(p.id) && framingFor(p.role) === 'workplace')) for (const text of [...said, ...reply.replies]) expect(hasRomanceWording(guruOnly(text, own)), text).toBe(false)

  // The topic is stored with the answer: what it holds must still be there after that.
  const after = talked(data, 'A question', reply)
  expect(topicOf(after.chat[after.chat.length - 1]), 'the topic survives being stored').toEqual(JSON.parse(JSON.stringify(reply.topic)))
  if (reply.act) expect(openDraft(data), 'there is a draft to act on').not.toBeNull()

  expect(reply.replies.length, 'at most three next questions').toBeLessThanOrEqual(3)
  expect(new Set(reply.replies).size, 'no next question twice').toBe(reply.replies.length)
  if (!understands()) return
  for (const next of reply.replies) {
    const u = understand(next, contextOf(after, now))
    expect(['lost', 'not-mine', 'upset', 'danger', 'health'], `GURU understands its own next question "${next}"`).not.toContain(u.intent)
    expect([...u.unknown, ...u.unsure.map(x => x.name)], `every name in "${next}" is clear`).toEqual([])
  }
}
