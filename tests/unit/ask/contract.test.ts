// What the parts of Ask share: the table of abilities, the memory of a conversation, the words for times, and the check itself.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ANSWERS, answer } from '../../../src/ask/answer'
import { contextOf, openDraft, readLine, sentenceInput, topicOf } from '../../../src/ask/context'
import { hourWord, momentOf, spanWords } from '../../../src/ask/phrase'
import { ABILITIES, type Reply, type Span, type Understood } from '../../../src/ask/types'
import { DANGER, HEALTH, countryOf } from '../../../src/content/talk'
import { formatOf } from '../../../src/lib/format'
import { dayReading } from '../../../src/reading/day'
import type { AppData, ChatMessage } from '../../../src/types'
import { checkText } from '../reading/check'
import { NOW, checkReply, inLosAngeles, sam, talked } from './check'

beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

const meant = (over: Partial<Understood> = {}): Understood => ({ intent: 'day', people: [], unknown: [], unsure: [], ...over })
const reply = (over: Partial<Reply> = {}): Reply => ({ text: 'Today is a strong day.', cards: [], replies: [], topic: meant(), ...over })
const plain = (text: string) => text.replaceAll('\u00a0', ' ')
const stored = (topic: unknown): ChatMessage => ({ id: 'a', at: NOW.toISOString(), from: 'guru', text: 'An answer', topic: topic as Understood })

describe('the table of abilities', () => {
  it('passes the people and unknown names of a writing request through to its own ability', () => {
    const data = sam(), note = vi.spyOn(ANSWERS, 'note').mockReturnValue(reply()), u = meant({ intent: 'note', people: ['dana'], unknown: ['Tom'], text: 'Tom will send Dana the dates' })
    answer(u, data, NOW)
    expect(note).toHaveBeenCalledWith(u, data, NOW, expect.any(String))
  })
  it('has exactly one place for every intent', () => {
    expect(new Set(ABILITIES).size).toBe(ABILITIES.length)
    expect(Object.keys(ANSWERS).sort()).toEqual([...ABILITIES].sort())
    for (const ability of ABILITIES) expect(typeof ANSWERS[ability], ability).toBe('function')
  })

  it('sends "why?" and "another one" to the ability that gave the answer before', () => {
    const data = sam(), day = vi.spyOn(ANSWERS, 'day').mockReturnValue(reply({ text: 'From day' })), lost = vi.spyOn(ANSWERS, 'lost').mockReturnValue(reply({ text: 'From lost' }))
    const help = vi.spyOn(ANSWERS, 'help').mockReturnValue(reply({ text: 'From help' }))
    expect(answer(meant({ intent: 'why', of: 'day' }), data, NOW).text).toBe('From day')
    expect(answer(meant({ intent: 'other', of: 'day' }), data, NOW).text).toBe('From day')
    expect(answer(meant({ intent: 'why' }), data, NOW).text).toBe('From help')
    expect(answer(meant({ intent: 'why', of: 'agenda' }), data, NOW).text).toBe('From help')
    expect(help).toHaveBeenLastCalledWith(expect.objectContaining({ intent: 'help', topic: 'about' }), data, NOW, expect.any(String))
    expect(answer(meant({ intent: 'other' }), data, NOW).text).toBe('From lost')
    // A statement that changes the subject keeps its own intent.
    expect(answer(meant({ intent: 'day', of: 'lost' }), data, NOW, 'Asia/Ho_Chi_Minh').text).toBe('From day')
    expect(day).toHaveBeenLastCalledWith(expect.anything(), data, NOW, 'Asia/Ho_Chi_Minh')
    expect(lost).toHaveBeenCalledTimes(1)
  })
})

describe('the memory of a conversation', () => {
  const full: Understood = {
    intent: 'why', of: 'best-time', people: ['dana'], unknown: ['Tom'], unsure: [{ name: 'Mai', ids: ['a', 'b'] }],
    when: { kind: 'day', from: '2027-01-11', to: '2027-01-11', at: '15:00', minutes: 45, part: 'afternoon' }, purpose: 'ask', situation: 'bad-news',
    text: 'sign the lease', topic: 'tet', pick: 'worst', unit: 'hour', nth: -1, next: true, what: 'meetings', message: 'check-in', tone: 'soft', horizon: 'month', perWeek: 3,
    minutes: 45, place: 'Blue Cafe', lunar: true, doubt: true, done: true, offered: [{ at: '2027-01-12T14:50:00', minutes: 60, meetingId: 'm1' }, { at: '2027-01-13', minutes: 1440 }], shown: ['linh'],
  }

  it('keeps every field of a topic', () => {
    expect(topicOf(stored(full))).toEqual(full)
    expect(topicOf(stored(meant()))).toEqual(meant())
  })

  it('drops what a damaged or foreign file holds, field by field', () => {
    for (const topic of [undefined, null, 'day', 4, [], {}, { intent: 'fortune' }, { intent: ['day'] }]) expect(topicOf(stored(topic)), JSON.stringify(topic)).toBeNull()
    expect(topicOf(undefined)).toBeNull()
    expect(topicOf(stored({
      intent: 'day', of: 'nothing', people: ['dana', 4, null, ''], unknown: 'Tom', unsure: [null, { name: 3, ids: [] }, { name: 'Mai', ids: ['a', 2] }], when: { kind: 'day', from: '2027-02-30', to: '2027-02-30' },
      purpose: 'win', situation: {}, text: '  ', topic: 7, pick: 'first', unit: 'week', nth: 0, next: 'yes', what: 'x', message: 'x', tone: 'x', horizon: 'x', perWeek: 9, minutes: -3, place: [], lunar: 1, doubt: 'true', done: null,
      offered: [{ at: 'soon', minutes: 30 }, { at: '2027-01-12', minutes: 0 }, null], shown: [{}],
    }))).toEqual({ intent: 'day', people: ['dana'], unknown: [], unsure: [{ name: 'Mai', ids: ['a'] }] })
  })

  it('keeps an hour only on a single day and never a span that ends before it starts', () => {
    expect(topicOf(stored({ ...meant(), when: { kind: 'days', from: '2027-01-11', to: '2027-01-12', at: '15:00' } }))?.when).toEqual({ kind: 'days', from: '2027-01-11', to: '2027-01-12' })
    expect(topicOf(stored({ ...meant(), when: { kind: 'day', from: '2027-01-11', to: '2027-01-11', at: '25:00', part: 'night' } }))?.when).toEqual({ kind: 'day', from: '2027-01-11', to: '2027-01-11' })
    expect(topicOf(stored({ ...meant(), when: { kind: 'days', from: '2027-01-12', to: '2027-01-11' } }))?.when).toBeUndefined()
  })

  it('takes the last answer, not the question after it, and a person only while that person is there', () => {
    const data = talked(sam(), 'How is Monday?', reply({ topic: meant({ when: { kind: 'day', from: '2027-01-11', to: '2027-01-11' } }) }))
    data.chat.push({ id: 'next', at: NOW.toISOString(), from: 'user', text: 'And Tuesday?' })
    expect(contextOf(data, NOW).last?.when?.from).toBe('2027-01-11')
    expect(contextOf(sam(), NOW).last).toBeNull()
    expect(contextOf(data, NOW, 'linh').about).toBe('linh')
    expect(contextOf(data, NOW, 'nobody').about).toBeNull()
  })

  it('finds the newest open draft among the last ten messages', () => {
    const draft = (text: string, savedId?: string): Reply => reply({ cards: [{ type: 'day', date: '2027-01-07', level: 3, text: 'Strong day' }, { type: 'draft', draft: { kind: 'note', text }, ...(savedId ? { state: 'saved', savedId } : { state: 'open' }) }] })
    let data: AppData = talked(talked(sam(), 'One', draft('First')), 'Two', draft('Second'))
    expect(openDraft(sam())).toBeNull()
    expect(openDraft(data)).toMatchObject({ messageId: data.chat[3].id, card: 1, draft: { kind: 'note', text: 'Second' } })
    data = talked(data, 'Three', draft('Third', data.people.find(p => p.id === 'linh')!.notes[0].id))
    expect(openDraft(data)).toMatchObject({ draft: { text: 'Second' } })
    for (let i = 0; i < 4; i++) data = talked(data, 'How is today?', reply())
    expect(openDraft(data)).toBeNull()
  })
})

describe('what the sentence reader is told', () => {
  it('starts weeks where Plan starts them and leaves cancelled meetings out', () => {
    const data = sam(d => { d.meetings.find(m => m.id === 'm1')!.cancelled = true }), input = sentenceInput(data, NOW)
    expect(input.weekStart).toBe(formatOf(data.settings).weekStart)
    expect(input.dayFirst).toBe(true)
    expect(input.busy?.some(b => b.start.getTime() === Date.parse(data.meetings.find(m => m.id === 'm1')!.start))).toBe(false)
    expect(input.busy).toHaveLength(data.meetings.length - 1)
  })

  it('puts a meeting without an hour into a good hour of its day', () => {
    const data = sam(), read = readLine('Coffee with Priya tomorrow', data, NOW)
    expect(read.attendeeIds).toEqual(['priya'])
    expect(read.said).toMatchObject({ day: true, time: false })
    expect([read.start.getFullYear(), read.start.getMonth(), read.start.getDate()]).toEqual([2027, 0, 8])
    const pricing = data.meetings.find(m => m.id === 'm2')!, start = Date.parse(pricing.start)
    expect(read.start.getTime() + read.minutes * 60000 <= start || read.start.getTime() >= start + pricing.minutes * 60000, 'not on top of another meeting').toBe(true)
    expect(readLine('Coffee with Priya tomorrow at 4', data, NOW).start.getHours()).toBe(16)
  })
})

describe('the words for a time', () => {
  const words = (span: Partial<Span> & { from: string }, now = NOW) => plain(spanWords({ kind: 'day', to: span.from, ...span }, sam(), now))

  it('names a day as a friend would', () => {
    expect(words({ from: '2027-01-07' })).toBe('today')
    expect(words({ from: '2027-01-06' })).toBe('yesterday')
    expect(words({ from: '2027-01-11' })).toBe('on Monday')
    expect(words({ from: '2027-01-17' })).toBe('on 17 January')
    expect(words({ from: '2028-01-17' })).toBe('on 17 January 2028')
  })

  it('names an hour and a part of a day', () => {
    expect(words({ from: '2027-01-08', at: '15:00' })).toBe('tomorrow at 3 pm')
    expect(words({ from: '2027-01-17', at: '09:30' })).toBe('on 17 January at 9:30 am')
    expect(words({ from: '2027-01-07', part: 'afternoon' })).toBe('this afternoon')
    expect(words({ from: '2027-01-08', part: 'morning' })).toBe('tomorrow morning')
    expect(words({ from: '2027-01-11', part: 'evening' })).toBe('on Monday evening')
    expect(words({ from: '2027-01-17', part: 'morning' })).toBe('on the morning of 17 January')
    expect(words({ from: '2027-01-07', part: 'midday' })).toBe('around noon today')
    expect(words({ from: '2027-01-17', part: 'midday' })).toBe('around noon on 17 January')
  })

  it('names weekends and weeks by where they stand, with weeks from Sunday', () => {
    const weekend = (from: string, to: string) => words({ kind: 'weekend', from, to }), week = (from: string, to: string) => words({ kind: 'week', from, to })
    expect(weekend('2027-01-09', '2027-01-10')).toBe('this weekend')
    expect(weekend('2027-01-16', '2027-01-17')).toBe('next weekend')
    expect(weekend('2027-01-02', '2027-01-03')).toBe('last weekend')
    expect(weekend('2027-01-23', '2027-01-24')).toBe('on the weekend of 23 January')
    // On a Sunday the weekend that is running is the one from yesterday.
    expect(words({ kind: 'weekend', from: '2027-01-09', to: '2027-01-10' }, new Date(2027, 0, 10, 9))).toBe('this weekend')
    expect(week('2027-01-03', '2027-01-09')).toBe('this week')
    expect(week('2027-01-10', '2027-01-16')).toBe('next week')
    expect(week('2026-12-27', '2027-01-02')).toBe('last week')
    expect(week('2027-01-17', '2027-01-23')).toBe('from 17 to 23 January')
  })

  it('names spans of days, months and years', () => {
    expect(words({ kind: 'days', from: '2027-01-11', to: '2027-01-17' })).toBe('from 11 to 17 January')
    expect(words({ kind: 'days', from: '2027-01-28', to: '2027-02-03' })).toBe('from 28 January to 3 February')
    expect(words({ kind: 'days', from: '2026-12-28', to: '2027-01-03' })).toBe('from 28 December 2026 to 3 January 2027')
    expect(words({ kind: 'month', from: '2027-01-01', to: '2027-01-31' })).toBe('this month')
    expect(words({ kind: 'month', from: '2027-03-01', to: '2027-03-31' })).toBe('in March')
    expect(words({ kind: 'month', from: '2028-03-01', to: '2028-03-31' })).toBe('in March 2028')
    expect(words({ kind: 'year', from: '2027-01-01', to: '2027-12-31' })).toBe('this year')
    expect(words({ kind: 'year', from: '2028-01-01', to: '2028-12-31' })).toBe('in 2028')
  })

  it('puts the month first where that is usual', () => {
    vi.restoreAllMocks(); inLosAngeles('en-US')
    expect(words({ from: '2027-01-17', part: 'morning' })).toBe('on the morning of January 17')
    expect(words({ kind: 'days', from: '2027-01-11', to: '2027-01-17' })).toBe('from January 11 to 17')
    expect(words({ kind: 'days', from: '2028-01-11', to: '2028-01-17' })).toBe('from January 11 to 17, 2028')
  })

  it('knows the moment of a span with an hour', () => {
    expect(momentOf({ kind: 'day', from: '2027-01-08', to: '2027-01-08', at: '15:30' })).toEqual(new Date(2027, 0, 8, 15, 30))
    expect(momentOf({ kind: 'day', from: '2027-01-08', to: '2027-01-08', part: 'morning' })).toBeNull()
  })

  it('says an hour the short way', () => {
    const at = (hour: number, minute: number, clock: '12' | '24' = '12') => hourWord(new Date(2027, 0, 8, hour, minute), { clock })
    expect([at(15, 0), at(15, 30), at(0, 5), at(15, 0, '24')]).toEqual(['3', '3:30', '12:05', '15:00'])
  })
})

describe('the check that every answer goes through', () => {
  const data = () => sam(d => {
    d.notes.push({ id: 'n1', at: NOW.toISOString(), text: 'The blue suitcase is at my sister’s' })
    d.reminders.push({ id: 'r1', text: 'Call the bank', due: '2027-01-08', at: '09:00', createdAt: NOW.toISOString() })
  })
  const pick = { date: '2027-01-12', start: '2027-01-12T14:50:00-08:00', end: '2027-01-12T15:50:00-08:00', kind: 'good' as const, text: 'Good for both of you' }

  it('lets a good answer with every kind of card pass', () => {
    checkReply(reply({
      text: 'You meet Dana today at 3\u00a0pm, and that is your best hour. Ask then.',
      cards: [
        { type: 'day', date: '2027-01-07', level: 3, text: dayReading(data(), NOW, NOW).say }, { type: 'dates', purpose: 'ask', personId: 'dana', title: 'Talk with Dana', picks: [pick, { date: '2027-01-07', meetingId: 'm1' }] },
        { type: 'someone', personId: 'linh', text: '35 days since you talked' }, { type: 'prep', meetingId: 'm1' }, { type: 'goal-list', horizon: 'week', goalId: 'walk' }, { type: 'moon-date', date: '2027-02-06' },
        { type: 'agenda', items: [{ kind: 'meeting', id: 'm1', date: '2027-01-07' }, { kind: 'birthday', id: 'dana', date: '2027-01-08' }, { kind: 'date', id: 'grandfather', date: '2027-01-17' }, { kind: 'follow-up', id: 'r1', date: '2027-01-08' }] },
        { type: 'notes', items: [{ id: 'n1' }] }, { type: 'words', text: 'Hi Linh, how have you been?', personId: 'linh' },
        { type: 'rows', items: [{ icon: 'bell', title: 'Your mornings', sub: 'Off', to: { sheet: 'calendar-out' } }, { title: 'Dana', to: { href: '#/people/dana' } }, { title: 'This week', to: { href: '#/plan/week/2027-01-07' } }] },
        { type: 'calls', items: [{ label: 'Call 988', href: 'tel:988' }, { label: 'Find a helpline', href: 'https://findahelpline.com/' }] },
        { type: 'draft', state: 'open', draft: { kind: 'note', personId: 'linh', text: 'Keys on the 28th', again: { date: '2027-01-28', on: true } } },
      ],
      replies: ['How is Monday?', 'What is my rising sign?'], topic: meant({ intent: 'best-time', people: ['dana'], offered: [{ at: pick.start, minutes: 60 }] }),
    }), data())
  })

  it('lets everyday words pass that only look like chart words', () => {
    checkReply(reply({ text: 'Your best time to sign is on Sunday, 17 January. Sign then. The next full moon is on 22 January.' }), data())
  })

  it('leaves the user’s own words alone', () => {
    const own = sam(d => { d.goals[0].title = 'Embrace the universe!' })
    checkReply(reply({ text: 'You wrote “Embrace the universe!” as a goal for the week.', topic: meant({ intent: 'goals', text: 'sign the lease, unlock the door!' }), replies: ['When should I sign the lease, unlock the door!'] }), own)
  })

  it('stops what must not reach the screen', () => {
    const bad: [string, Partial<Reply>][] = [
      ['a banned word', { text: 'Trust the universe today.' }], ['chart words', { text: 'Your Moon is in the tenth house.' }], ['no text', { text: ' ' }], ['four sentences', { text: 'One. Two. Three. Four.' }],
      ['a hole in the text', { text: 'Today is undefined.' }], ['four next questions', { replies: ['How is today?', 'How is Monday?', 'How is Tuesday?', 'How is Friday?'] }], ['a question twice', { replies: ['How is Monday?', 'How is Monday?'] }],
      ['a person who is gone', { cards: [{ type: 'someone', personId: 'nobody' }] }], ['a meeting that is gone', { cards: [{ type: 'prep', meetingId: 'nothing' }] }], ['a day that does not exist', { cards: [{ type: 'moon-date', date: '2027-02-30' }] }],
      ['a time that ends before it starts', { cards: [{ type: 'dates', picks: [{ ...pick, end: pick.start }] }] }], ['no times at all', { cards: [{ type: 'dates', picks: [] }] }], ['a day that says something else than its leaf', { cards: [{ type: 'day', date: '2027-01-07', level: 3, text: 'Strong day' }] }],
      ['nine rows', { cards: [{ type: 'agenda', items: Array.from({ length: 9 }, () => ({ kind: 'meeting' as const, id: 'm1', date: '2027-01-07' })) }] }],
      ['a follow-up of somebody else', { cards: [{ type: 'agenda', items: [{ kind: 'follow-up', id: 'r1', date: '2027-01-08', personId: 'dana' }] }] }],
      ['a private note in a message', { cards: [{ type: 'words', text: 'Hi, The blue suitcase is at my sister’s' }] }], ['an icon that does not exist', { cards: [{ type: 'rows', items: [{ icon: 'constructor', title: 'Today' }] }] }],
      ['a sheet that does not exist', { cards: [{ type: 'rows', items: [{ title: 'Today', to: { sheet: 'nowhere' } }] }] }], ['an address the app does not know', { cards: [{ type: 'rows', items: [{ title: 'Today', to: { href: '#/somewhere' } }] }] }],
      ['an unsafe link', { cards: [{ type: 'rows', items: [{ title: 'Today', to: { href: 'javascript:alert(1)' } }] }] }], ['an old card', { cards: [{ type: 'brief', data: {} }] }],
      ['a draft that says it is saved', { cards: [{ type: 'draft', state: 'saved', draft: { kind: 'note', text: 'Keys' } }] }], ['an hour without a day', { cards: [{ type: 'draft', state: 'open', draft: { kind: 'follow-up', text: 'Call', at: '09:00' } }] }],
      ['a birthday that does not exist', { cards: [{ type: 'draft', state: 'open', draft: { kind: 'birthday', personId: 'minh', month: 2, day: 30 } }] }],
      ['romance at work', { text: 'Dana is full of romance today.', topic: meant({ people: ['dana'] }) }], ['saving without a draft', { act: 'save-draft' }],
      ['a topic that cannot be stored', { topic: meant({ when: { kind: 'day', from: '2027-01-08', to: '2027-01-07' } }) }],
    ]
    for (const [what, over] of bad) expect(() => checkReply(reply(over), data()), what).toThrow()
    checkReply(reply(), data())
  })
})

describe('the fixed texts', () => {
  it('names the numbers of the country that the device is in', () => {
    expect(['America/Los_Angeles', 'America/Indiana/Knox', 'Pacific/Honolulu', 'America/Toronto', 'Asia/Saigon', 'Europe/Berlin', 'America/Mexico_City', 'UTC'].map(countryOf))
      .toEqual(['us', 'us', 'us', 'ca', 'vn', 'elsewhere', 'elsewhere', 'elsewhere'])
    for (const advice of [...Object.values(DANGER).flatMap(x => Object.values(x)), ...Object.values(HEALTH)]) {
      checkText(advice.text)
      for (const call of advice.calls) { checkText(call.label); expect(call.href).toMatch(/^(?:tel:\+?\d+|sms:\d+(?:\?&body=\w+)?|https:\/\/findahelpline\.com\/[\w/-]*)$/) }
      if (advice.text.includes('988')) expect(advice.calls.map(c => c.href)).toContain('tel:988')
    }
  })
})
