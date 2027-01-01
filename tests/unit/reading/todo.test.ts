import { describe, expect, it } from 'vitest'
import { formatOf } from '../../../src/lib/format'
import { toDoRow } from '../../../src/reading/todo'
import type { FollowUp } from '../../../src/types'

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
