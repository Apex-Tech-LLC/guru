// The words of the cards of Ask, and where a row may lead.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatOf } from '../../../src/lib/format'
import { SHEET_NAMES } from '../../../src/shell/sheets'
import { againLabel, calendarItem, canAddTo, dayLines, dayWord, draftLine, leadsTo, pickItem, savedAs, SAVED_WORDS, draftIsStranded } from '../../../src/screens/ask/cardText'
import type { AppData, ChatCard, Draft } from '../../../src/types'
import { NOW, inLosAngeles } from './check'
import { fakePerson } from '../data/helpers'

beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

const at = (text: string) => new Date(text)
const data = (): AppData => ({
  version: 2, rev: 0, profile: { name: 'Sam' }, people: [{ ...fakePerson('linh'), name: 'Linh Example' }, { ...fakePerson('alex'), name: 'Alex Example' }], meetings: [], goals: [], reviews: [], pulses: [], inbox: [], chat: [], dates: [], notes: [], reminders: [],
  settings: { readingStyle: 'plain', tradition: 'western', clock: '12', waking: [7, 22], workdays: [1, 2, 3, 4, 5], workHours: [9, 17], lunar: false, calendarApp: 'ask', remindBefore: 30, morning: { on: false, kinds: [] }, seen: {} },
} as AppData)
const f = () => formatOf(data().settings)
/** The app keeps a number and its "am" or "to" together with a space that does not break. */
const plain = (text: string | undefined) => text?.replaceAll('\u00a0', ' ')

describe('where a row may lead', () => {
  it.each([
    ['#/today', { kind: 'app', href: '#/today' }], ['#/today/2027-01-09', { kind: 'app', href: '#/today/2027-01-09' }], ['#/people/linh', { kind: 'app', href: '#/people/linh' }], ['#/ask', { kind: 'app', href: '#/ask' }],
    ['tel:988', { kind: 'phone', href: 'tel:988' }], ['sms:988', { kind: 'phone', href: 'sms:988' }], ['mailto:help@example.test', { kind: 'phone', href: 'mailto:help@example.test' }],
    ['https://example.test/help', { kind: 'web', href: 'https://example.test/help' }],
  ])('takes %s', (href, lead) => expect(leadsTo({ href })).toEqual(lead))

  it.each([
    'javascript:alert(1)', 'JavaScript:alert(1)', ' javascript:alert(1)', 'data:text/html,<script>1</script>', 'http://example.test', 'HTTP://example.test', '//example.test/x', 'ftp://example.test', 'file:///etc/passwd', 'blob:https://example.test/1',
    '#/unknown', '#/today/extra/path', '#today', '#', 'today', '', 'https://', 'https:// space.test', 'https://example.test/a b', 'tel:', 'tel: 988', 'https://example.test/\u0007', '#/today\nx', 'vbscript:x',
  ])('leaves %j as a plain row', href => expect(leadsTo({ href })).toBeNull())

  it('takes each sheet that the app has, with its id and its text values, and no other', () => {
    for (const name of SHEET_NAMES) expect(leadsTo({ sheet: name }), name).toEqual({ kind: 'sheet', name, id: null, values: {} })
    expect(leadsTo({ sheet: 'prep', id: 'm1', values: { a: 'b', c: 3 as never } })).toEqual({ kind: 'sheet', name: 'prep', id: 'm1', values: { a: 'b' } })
    for (const sheet of ['nothing', '', 'Prep', '__proto__', 'constructor']) expect(leadsTo({ sheet }), sheet).toBeNull()
  })

  it('takes the backup and nothing else that acts', () => {
    expect(leadsTo({ act: 'backup' })).toEqual({ kind: 'backup' })
    expect(leadsTo({ act: 'erase' } as never)).toBeNull()
  })
  it('takes nothing as no row to lead anywhere', () => { expect(leadsTo(undefined)).toBeNull(); expect(leadsTo({} as never)).toBeNull(); expect(leadsTo({ href: 4 } as never)).toBeNull() })
})

describe('days', () => {
  it('says today, tomorrow and yesterday, else the day, with the year when it is another one', () => {
    expect(dayWord(at('2027-01-07T20:00:00-08:00'), NOW, f())).toBe('today')
    expect(dayWord(at('2027-01-08T10:00:00-08:00'), NOW, f())).toBe('tomorrow')
    expect(dayWord(at('2027-01-06T10:00:00-08:00'), NOW, f())).toBe('yesterday')
    expect(dayWord(at('2027-01-09T10:00:00-08:00'), NOW, f())).toBe('Saturday, 9 January')
    expect(dayWord(at('2028-01-09T10:00:00-08:00'), NOW, f())).toBe('Sunday, 9 January 2028')
  })
  it('puts a line where a new day begins, and none when everything is from today', () => {
    const made = (id: string, when: string) => ({ id, at: at(when).toISOString() })
    expect(dayLines([made('a', '2027-01-07T10:00:00-08:00'), made('b', '2027-01-07T11:00:00-08:00')], NOW, f()).size).toBe(0)
    const lines = dayLines([made('a', '2027-01-04T10:00:00-08:00'), made('b', '2027-01-04T11:00:00-08:00'), made('c', '2027-01-06T10:00:00-08:00'), made('d', '2027-01-07T10:00:00-08:00')], NOW, f())
    expect([...lines]).toEqual([['a', 'Monday, 4 January'], ['c', 'Yesterday'], ['d', 'Today']])
  })
})

describe('the small line of a draft', () => {
  const line = (draft: Draft, change: (d: AppData) => void = () => {}) => { const d = data(); change(d); return plain(draftLine(draft, d, NOW)) }
  it('a note', () => {
    expect(line({ kind: 'note', personId: 'linh', text: 'x' })).toBe('Note for Linh')
    expect(line({ kind: 'note', text: 'x' })).toBe('Your own note')
    expect(line({ kind: 'note', personId: 'gone', text: 'x' })).toBe('Your own note')
  })
  it('a reminder', () => {
    expect(line({ kind: 'follow-up', text: 'x', due: '2027-01-08', at: '10:00' })).toBe('Reminder for tomorrow at 10 am')
    expect(line({ kind: 'follow-up', personId: 'linh', text: 'x', due: '2027-01-15' })).toBe('Reminder about Linh for Friday, 15 January')
    expect(line({ kind: 'follow-up', text: 'x' })).toBe('Reminder without a day')
    expect(line({ kind: 'follow-up', personId: 'linh', text: 'x', due: '2027-01-07', at: '17:30' })).toBe('Reminder about Linh for today at 5:30 pm')
  })
  it('a meeting, with a person only when the title does not name them', () => {
    expect(line({ kind: 'meeting', title: 'Lunch', start: at('2027-01-09T12:00:00-08:00').toISOString(), minutes: 60, personIds: [], names: [] })).toBe('Meeting on Saturday, 9 January, 12 to 1 pm')
    expect(line({ kind: 'meeting', title: 'Lunch', start: at('2027-01-08T16:00:00-08:00').toISOString(), minutes: 30, personIds: [], names: [] })).toBe('Meeting tomorrow, 4 to 4:30 pm')
    expect(line({ kind: 'meeting', title: 'Lunch', start: at('2027-01-08T16:00:00-08:00').toISOString(), minutes: 30, personIds: ['alex'], names: [] })).toBe('Meeting with Alex tomorrow, 4 to 4:30 pm')
    expect(line({ kind: 'meeting', title: 'Lunch with Alex', start: at('2027-01-08T16:00:00-08:00').toISOString(), minutes: 30, personIds: ['alex'], names: [] })).toBe('Meeting tomorrow, 4 to 4:30 pm')
    expect(line({ kind: 'meeting', title: 'Coffee', start: at('2027-01-08T16:00:00-08:00').toISOString(), minutes: 30, personIds: ['alex', 'linh'], names: ['Dana'] })).toBe('Meeting with Alex, Linh and Dana tomorrow, 4 to 4:30 pm')
  })
  it('a goal', () => {
    expect(line({ kind: 'goal', horizon: 'month', title: 'x' })).toBe('Goal for this month')
    expect(line({ kind: 'goal', horizon: 'week', title: 'x', perWeek: 3 })).toBe('Goal for this week, 3 times a week')
    expect(line({ kind: 'goal', horizon: 'week', title: 'x', perWeek: 1 })).toBe('Goal for this week, 1 time a week')
  })
  it('a date, the way the sheet writes it, every year', () => {
    expect(line({ kind: 'date', title: 'x', calendar: 'solar', month: 5, day: 4 })).toMatch(/every year$/)
    expect(line({ kind: 'date', title: 'x', calendar: 'solar', month: 5, day: 4 })).toContain('4 May')
    expect(line({ kind: 'date', title: 'Tết', calendar: 'lunar', month: 1, day: 1 })).toContain('1 tháng 1')
    expect(line({ kind: 'date', title: 'x', calendar: 'lunar', month: 3, day: 5, leap: true })).toContain('nhuận')
  })
  it('a birthday, with the year only when there is one', () => {
    expect(line({ kind: 'birthday', personId: 'linh', month: 5, day: 4 })).toBe('Birthday of Linh, 4 May')
    expect(line({ kind: 'birthday', personId: 'linh', month: 5, day: 4, year: 1990 })).toBe('Birthday of Linh, 4 May 1990')
  })
  it('the switch of a note says the day', () => { expect(againLabel('2027-01-28', f())).toBe('Show it again on 28 January') })
})

describe('what a saved draft says', () => {
  const made = (change: (d: AppData) => void) => { const d = data(); change(d); return d }
  it('a note, with a person and for oneself', () => {
    const d = made(x => { x.people[0].notes.push({ id: 'n1', at: NOW.toISOString(), text: 'Keys', kind: 'note' }); x.notes.push({ id: 'n2', at: NOW.toISOString(), text: 'Own', kind: 'note' }) })
    expect(savedAs({ kind: 'note', personId: 'linh', text: 'Keys' }, 'n1', d, NOW)).toEqual({ title: 'Keys', sub: 'Saved with Linh', open: { sheet: 'note', id: 'n1', values: { with: 'linh' } } })
    expect(savedAs({ kind: 'note', text: 'Own' }, 'n2', d, NOW)).toMatchObject({ title: 'Own', sub: 'Saved in your notes', open: { sheet: 'note', id: 'n2' } })
  })
  it('a reminder: with an hour today, tomorrow and later, with no hour, with no day, with and without a person', () => {
    const d = made(x => {
      x.people[0].followUps.push({ id: 'a', text: 'Call', due: '2027-01-07', at: '17:00', createdAt: NOW.toISOString() }, { id: 'b', text: 'Write', due: '2027-01-08', createdAt: NOW.toISOString() })
      x.reminders.push({ id: 'c', text: 'Bank', due: '2027-01-08', at: '10:00', createdAt: NOW.toISOString() }, { id: 'd', text: 'Later', due: '2027-01-15', createdAt: NOW.toISOString() }, { id: 'e', text: 'Some day', createdAt: NOW.toISOString() })
    })
    const sub = (id: string) => plain(savedAs({ kind: 'follow-up', text: '' }, id, d, NOW)?.sub)
    expect(sub('a')).toBe('Saved for today at 5 pm')
    expect(sub('b')).toBe('Saved for tomorrow')
    expect(sub('c')).toBe('Saved for tomorrow at 10 am')
    expect(sub('d')).toBe('Saved for Friday, 15 January')
    expect(sub('e')).toBe('Saved without a day')
    expect(savedAs({ kind: 'follow-up', text: '' }, 'a', d, NOW)?.open).toEqual({ sheet: 'follow-up', id: 'a', values: { with: 'linh' } })
    expect(savedAs({ kind: 'follow-up', text: '' }, 'c', d, NOW)?.open).toEqual({ sheet: 'follow-up', id: 'c', values: {} })
  })
  it('a meeting, a goal, a date and a birthday', () => {
    const d = made(x => {
      x.meetings.push({ id: 'm', title: 'Lunch', start: at('2027-01-09T12:00:00-08:00').toISOString(), minutes: 60, attendeeIds: [] })
      x.goals.push({ id: 'g', horizon: 'week', title: 'Swim', status: 'active', createdAt: NOW.toISOString() } as never)
      x.dates.push({ id: 'k', title: 'Tết', calendar: 'solar', month: 2, day: 6, createdAt: NOW.toISOString() })
      x.people[0].birth = { monthDay: '05-04' }
    })
    expect(plain(savedAs({ kind: 'meeting' } as never, 'm', d, NOW)?.sub)).toBe('Saved for Saturday, 9 January, 12 to 1 pm')
    expect(savedAs({ kind: 'meeting' } as never, 'm', d, NOW)).toMatchObject({ title: 'Lunch', open: { sheet: 'prep', id: 'm' } })
    expect(savedAs({ kind: 'goal' } as never, 'g', d, NOW)).toEqual({ title: 'Swim', sub: 'Saved for this week', open: { sheet: 'goal', id: 'g' } })
    expect(savedAs({ kind: 'date' } as never, 'k', d, NOW)).toMatchObject({ title: 'Tết', open: { sheet: 'date', id: 'k' } })
    expect(savedAs({ kind: 'birthday', personId: 'linh', month: 5, day: 4 }, 'linh', d, NOW)).toEqual({ title: "Linh's birthday", sub: 'Saved with Linh', open: { href: '#/people/linh' } })
  })
  it('nothing when what was saved is gone', () => {
    for (const draft of [{ kind: 'note', text: 'x' }, { kind: 'follow-up', text: 'x' }, { kind: 'meeting' }, { kind: 'goal' }, { kind: 'date' }, { kind: 'birthday', personId: 'linh', month: 5, day: 4 }] as Draft[]) expect(savedAs(draft, 'gone', data(), NOW), draft.kind).toBeNull()
  })
  it('uses the words of the sheet of each kind for the toast', () => {
    expect(SAVED_WORDS).toEqual({ note: 'Note saved.', 'follow-up': 'Reminder saved.', meeting: 'Saved. Open it before you go in.', goal: 'Goal added.', date: 'Date saved.', birthday: 'Saved.' })
  })
})

describe('the calendar', () => {
  const lunch = (start: string): Draft => ({ kind: 'meeting', title: 'Lunch', start: at(start).toISOString(), minutes: 60, personIds: [], names: [] })
  it('offers a meeting or a reminder with an hour that is still ahead', () => {
    expect(canAddTo(lunch('2027-01-09T12:00:00-08:00'), NOW)).toBe(true)
    expect(canAddTo(lunch('2027-01-07T10:00:00-08:00'), NOW)).toBe(false)
    expect(canAddTo({ kind: 'follow-up', text: 'x', due: '2027-01-08', at: '10:00' }, NOW)).toBe(true)
    expect(canAddTo({ kind: 'follow-up', text: 'x', due: '2027-01-07', at: '10:00' }, NOW)).toBe(false)
    expect(canAddTo({ kind: 'follow-up', text: 'x', due: '2027-01-08' }, NOW)).toBe(false)
    expect(canAddTo({ kind: 'note', text: 'x' }, NOW)).toBe(false)
    expect(canAddTo({ kind: 'goal', horizon: 'week', title: 'x' }, NOW)).toBe(false)
  })
  it('makes the entry of a meeting with the uid of its prep, and of a reminder with a first name in front', () => {
    const d = data()
    d.meetings.push({ id: 'm', title: 'Lunch', start: at('2027-01-09T12:00:00-08:00').toISOString(), minutes: 60, attendeeIds: [], place: 'Cafe' })
    d.meetings.push({ id: 'c', title: 'Imported', start: at('2027-01-09T12:00:00-08:00').toISOString(), minutes: 60, attendeeIds: [], source: { calendar: 'x', uid: 'y', seen: { title: 'Imported', start: at('2027-01-09T12:00:00-08:00').toISOString(), minutes: 60 } } })
    d.people[0].followUps.push({ id: 'f', text: 'Call', due: '2027-01-08', at: '10:00', createdAt: NOW.toISOString() })
    d.reminders.push({ id: 'r', text: 'Bank', due: '2027-01-08', at: '10:00', createdAt: NOW.toISOString() }, { id: 'past', text: 'Old', due: '2027-01-07', at: '09:00', createdAt: NOW.toISOString() })
    const meeting = calendarItem(lunch('2027-01-09T12:00:00-08:00'), 'm', d, NOW)
    expect(meeting).toMatchObject({ uid: 'meeting-m', title: 'Lunch', place: 'Cafe', alarms: [30] })
    expect(+meeting!.end - +meeting!.start).toBe(3600000)
    expect(calendarItem(lunch('2027-01-09T12:00:00-08:00'), 'c', d, NOW), 'a meeting from a calendar is not sent back').toBeNull()
    const own = calendarItem({ kind: 'follow-up', text: 'Bank' }, 'r', d, NOW), about = calendarItem({ kind: 'follow-up', text: 'Call' }, 'f', d, NOW)
    expect(own).toMatchObject({ uid: 'follow-up-r-2027-01-08', title: 'Bank', alarms: [0] })
    expect(about).toMatchObject({ uid: 'follow-up-f-2027-01-08', title: 'Linh: Call', alarms: [0] })
    expect(+own!.end - +own!.start).toBe(15 * 60000)
    expect(calendarItem({ kind: 'follow-up', text: 'Old' }, 'past', d, NOW)).toBeNull()
    expect(calendarItem({ kind: 'follow-up', text: 'x' }, 'missing', d, NOW)).toBeNull()
    expect(calendarItem({ kind: 'note', text: 'x' }, 'x', d, NOW)).toBeNull()
  })
  it('offers an hour that GURU named only with a title, ahead, and not a slow one', () => {
    const card = (pick: object, title: string | undefined = 'Ask Dana'): Extract<ChatCard, { type: 'dates' }> => ({ type: 'dates', title, picks: [{ date: '2027-01-09', start: at('2027-01-09T15:00:00-08:00').toISOString(), end: at('2027-01-09T16:00:00-08:00').toISOString(), ...pick }] })
    const item = (c: Extract<ChatCard, { type: 'dates' }>) => pickItem(c, c.picks[0], NOW, 20)
    expect(item(card({ kind: 'best' }))).toMatchObject({ title: 'Ask Dana', alarms: [20], uid: `ask-${at('2027-01-09T15:00:00-08:00').toISOString()}` })
    expect(item(card({ kind: 'careful' }))).toBeNull()
    expect(item(card({}, ''))).toBeNull()
    expect(item(card({ meetingId: 'm' }))).toBeNull()
    expect(item(card({ start: undefined, end: undefined }))).toBeNull()
    expect(item(card({ start: at('2027-01-05T15:00:00-08:00').toISOString(), end: at('2027-01-05T16:00:00-08:00').toISOString() }))).toBeNull()
  })
  it('leaves out a draft about somebody who is gone, only while it is open', () => {
    const open = (state: 'open' | 'saved'): Extract<ChatCard, { type: 'draft' }> => ({ type: 'draft', state, draft: { kind: 'note', personId: 'gone', text: 'x' } })
    expect(draftIsStranded(open('open'), data())).toBe(true)
    expect(draftIsStranded(open('saved'), data())).toBe(false)
    expect(draftIsStranded({ type: 'draft', state: 'open', draft: { kind: 'note', personId: 'linh', text: 'x' } }, data())).toBe(false)
    expect(draftIsStranded({ type: 'draft', state: 'open', draft: { kind: 'note', text: 'x' } }, data())).toBe(false)
  })
})
