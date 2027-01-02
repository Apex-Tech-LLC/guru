import { describe, expect, it } from 'vitest'
import { formatOf } from '../../../src/lib/format'
import { dueOn, mine, toDo, toDoRow } from '../../../src/reading/todo'
import { emptyData } from '../../../src/state/store'
import type { AppData, FollowUp, Person } from '../../../src/types'

const now = new Date(2027, 0, 7, 14, 8), f = formatOf({ clock: '12' }, 'en-IN')
const dana = { id: 'dana', name: 'Dana Whitfield' }
const item = (extra: Partial<FollowUp> = {}): FollowUp => ({ id: 'x', text: 'Send the revised dates', createdAt: new Date(2027, 0, 1, 9).toISOString(), ...extra })
const doneAt = (day: number) => new Date(2027, 0, day, 9).toISOString()
const plain = (words: string | null) => words?.replace(/\u00a0/g, ' ') ?? null

describe('a thing to do in a list', () => {
  it.each<[string, Partial<FollowUp>, string, string, string | null]>([
    // what it is,        the record,                                        with Dana,                  your own,              your own, on Today
    ['late',              { due: '2027-01-05' },                             'Dana, since 5 January',     'Since 5 January',     'Since 5 January'],
    ['late by a day',     { due: '2027-01-06', at: '09:00' },                'Dana, since yesterday',     'Since yesterday',     'Since yesterday'],
    ['late by a year',    { due: '2026-12-30' },                             'Dana, since 30 December 2026', 'Since 30 December 2026', 'Since 30 December 2026'],
    ['due today',         { due: '2027-01-07' },                             'Dana, today',               'Today',               null],
    ['today, with hour',  { due: '2027-01-07', at: '09:00' },                'Dana, today at 9 am',       'Today at 9 am',       '9 am'],
    ['tomorrow',          { due: '2027-01-08', at: '10:30' },                'Dana, tomorrow at 10:30 am', 'Tomorrow at 10:30 am', 'Tomorrow at 10:30 am'],
    ['this week',         { due: '2027-01-10' },                             'Dana, on Sunday',           'On Sunday',           'On Sunday'],
    ['later',             { due: '2027-01-28' },                             'Dana, on 28 January',       'On 28 January',       'On 28 January'],
    ['without a day',     {},                                                'Dana, no day',              'No day',              'No day'],
    ['done today',        { due: '2027-01-05', doneAt: doneAt(7) },          'Dana, done today',          'Done today',          'Since 5 January'],
    ['done before',       { doneAt: doneAt(5) },                             'Dana, done on 5 January',   'Done on 5 January',   'No day'],
  ])('%s', (_, extra, withDana, own, onToday) => {
    expect(plain(toDoRow(item(extra), dana, now, f).sub)).toBe(withDana)
    expect(plain(toDoRow(item(extra), null, now, f).sub)).toBe(own)
    expect(plain(toDoRow(item(extra), null, now, f, { onToday: true }).sub)).toBe(onToday)
  })

  it('names only the person when there is nothing else to say on Today', () => {
    expect(toDoRow(item({ due: '2027-01-07' }), dana, now, f, { onToday: true }).sub).toBe('Dana')
  })

  it('keeps what the user typed, and says what is late and what is done', () => {
    const typed = toDoRow(item({ text: 'gọi cho mẹ!!', due: '2027-01-06' }), { id: 'me', name: 'mẹ' }, now, f)
    expect(typed).toEqual({ id: 'x', personId: 'me', text: 'gọi cho mẹ!!', sub: 'mẹ, since yesterday', done: false, late: true })
    expect(toDoRow(item({ due: '2027-01-06', doneAt: doneAt(7) }), null, now, f)).toMatchObject({ personId: null, done: true, late: false })
  })
})

const person = (id: string, name: string, followUps: FollowUp[]): Person => ({ id, name, role: 'coworker', circle: 'active', notes: [], manual: [], followUps, createdAt: now.toISOString() })
const reminder = (id: string, text: string, extra: Partial<FollowUp> = {}): FollowUp => ({ id, text, createdAt: new Date(2027, 0, 1, 9, Number(id.replace(/\D/g, '')) || 0).toISOString(), ...extra })
/** The day as the reader's own region writes it. */
const jan = (n: number) => formatOf({ clock: '12' }).day(new Date(2027, 0, n))
const texts = (rows: { text: string }[]) => rows.map(r => r.text)
function data(own: FollowUp[], theirs: FollowUp[] = []): AppData {
  const d = emptyData()
  d.settings.clock = '12'
  d.reminders = own; d.people = [person('dana', 'Dana Whitfield', theirs)]
  return d
}

describe('the list of Today', () => {
  it('puts what is due today first, by its hour, then the late ones with the newest day first', () => {
    const list = toDo(data(
      [reminder('a1', 'Own late', { due: '2027-01-03' }), reminder('a2', 'Own at ten', { due: '2027-01-07', at: '10:00' }), reminder('a3', 'Own without hour', { due: '2027-01-07' }), reminder('a4', 'Own tomorrow', { due: '2027-01-08' }), reminder('a5', 'Own without day')],
      [reminder('b1', 'Dana at nine', { due: '2027-01-07', at: '09:00' }), reminder('b2', 'Dana late', { due: '2027-01-06' })]), now)
    expect(texts(list.rows)).toEqual(['Dana at nine', 'Own at ten', 'Own without hour', 'Dana late', 'Own late'])
    expect(list.rows.map(r => plain(r.sub))).toEqual(['Dana, 9 am', '10 am', null, 'Dana, since yesterday', `Since ${jan(3)}`])
    expect(list.more).toBe(0)
  })

  it('shows what was ticked today in its place, and leaves out what was ticked before today or is due later', () => {
    const list = toDo(data([
      reminder('a1', 'Ticked today', { due: '2027-01-07', at: '09:00', doneAt: doneAt(7) }), reminder('a2', 'Open', { due: '2027-01-07', at: '11:00' }),
      reminder('a3', 'Ticked yesterday', { due: '2027-01-06', doneAt: doneAt(6) }), reminder('a4', 'Ticked today, due later', { due: '2027-01-09', doneAt: doneAt(7) }),
    ]), now)
    expect(list.rows.map(r => [r.text, r.done])).toEqual([['Ticked today', true], ['Open', false]])
    expect(plain(list.rows[0].sub)).toBe('9 am')
  })

  it('shows five open reminders and counts the rest, and ticking the first changes nobody\'s place', () => {
    const seven = Array.from({ length: 7 }, (_, i) => reminder(`a${i + 1}`, `Reminder ${i + 1}`, { due: '2027-01-07', at: `0${i + 1}:00` }))
    const before = toDo(data(seven), now)
    expect(texts(before.rows)).toEqual(['Reminder 1', 'Reminder 2', 'Reminder 3', 'Reminder 4', 'Reminder 5'])
    expect(before.more).toBe(2)
    seven[0] = { ...seven[0], doneAt: doneAt(7) }
    const after = toDo(data(seven), now)
    expect(after.rows.map(r => [r.text, r.done])).toEqual([['Reminder 1', true], ['Reminder 2', false], ['Reminder 3', false], ['Reminder 4', false], ['Reminder 5', false], ['Reminder 6', false]])
    expect(after.more).toBe(1)
  })

  it('is empty when nothing is due', () => {
    expect(toDo(data([reminder('a1', 'Later', { due: '2027-01-09' }), reminder('a2', 'No day')]), now)).toEqual({ rows: [], more: 0 })
  })
})

describe('the list of another day', () => {
  it('has everything due on that day, done or not, by the hour, and says only the person and the hour', () => {
    const rows = dueOn(data(
      [reminder('a1', 'Own evening', { due: '2027-01-08', at: '18:30' }), reminder('a2', 'Own done', { due: '2027-01-08', doneAt: doneAt(7) }), reminder('a3', 'Other day', { due: '2027-01-09' })],
      [reminder('b1', 'Dana morning', { due: '2027-01-08', at: '09:00' })]), '2027-01-08', now)
    expect(rows.map(r => [r.text, plain(r.sub), r.done])).toEqual([['Dana morning', 'Dana, 9 am', false], ['Own evening', '6:30 pm', false], ['Own done', null, true]])
    expect(dueOn(data([]), '2027-01-08', now)).toEqual([])
  })
})

describe('what the sheet of your own notes and reminders needs', () => {
  const list = () => data(
    [reminder('a1', 'Own tomorrow', { due: '2027-01-08', at: '10:00' }), reminder('a2', 'Own without day, old', { createdAt: '2027-01-02T09:00:00.000Z' }), reminder('a3', 'Own without day, new', { createdAt: '2027-01-06T09:00:00.000Z' })],
    [reminder('b1', 'Dana late', { due: '2027-01-05' }), reminder('b2', 'Dana on Sunday', { due: '2027-01-10' })])
  it('has every open one by day and hour, then those without a day, the newest first, in the words of the list', () => {
    const { open } = mine(list(), now)
    expect(texts(open)).toEqual(['Dana late', 'Own tomorrow', 'Dana on Sunday', 'Own without day, new', 'Own without day, old'])
    expect(open.map(r => plain(r.sub))).toEqual([`Dana, since ${jan(5)}`, 'Tomorrow at 10 am', 'Dana, on Sunday', 'No day', 'No day'])
  })
  it('has the last 20 done ones, the latest first, and none of them open', () => {
    const many = Array.from({ length: 25 }, (_, i) => reminder(`a${i + 1}`, `Done ${i + 1}`, { doneAt: new Date(2027, 0, 1, 9, i).toISOString() }))
    const { done, open } = mine(data(many), now)
    expect(open).toEqual([])
    expect(done).toHaveLength(20)
    expect(done[0].text).toBe('Done 25')
    expect(done.at(-1)!.text).toBe('Done 6')
    expect(done[0].sub).toBe(`Done on ${jan(1)}`)
  })
  it('keeps what was ticked while the sheet is open among the open ones, in its place and with its old words', () => {
    const d = list(); d.people[0].followUps[0] = { ...d.people[0].followUps[0], doneAt: doneAt(7) }
    expect(texts(mine(d, now).open)).not.toContain('Dana late')
    const kept = mine(d, now, new Set(['b1']))
    expect(kept.open.map(r => [r.text, r.done])[0]).toEqual(['Dana late', true])
    expect(plain(kept.open[0].sub)).toBe(`Dana, since ${jan(5)}`)
    expect(kept.done).toEqual([])
  })
  it('has your own notes, the newest first, with their day, and not the notes about people', () => {
    const d = list()
    d.notes = [{ id: 'n1', at: new Date(2027, 0, 4, 9).toISOString(), text: 'The plumber said to wait.' }, { id: 'n2', at: new Date(2027, 0, 6, 9).toISOString(), text: 'Yesterday\'s note' }]
    d.people[0].notes = [{ id: 'n3', at: new Date(2027, 0, 5, 9).toISOString(), text: 'About Dana' }]
    expect(mine(d, now).notes.map(n => [n.text, n.when])).toEqual([['Yesterday\'s note', 'Yesterday'], ['The plumber said to wait.', jan(4)]])
  })
})
