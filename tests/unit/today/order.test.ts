import { describe, expect, it, vi } from 'vitest'
import { zoneOffsetAt } from '../../../src/engine/dates'
import { orderOf, secondColumn, type OrderInput } from '../../../src/screens/today/order'
import type { WindowRow } from '../../../src/reading/day'
import type { Prep } from '../../../src/reading/people'

const time = (hour: number, minute = 0, day = 7) => new Date(2027, 0, day, hour, minute)
const window = (end = 17): WindowRow => ({ id: 'hour', start: time(end - 1), end: time(end), kind: 'good' } as WindowRow)
function facts(hour = 14, minute = 0): OrderInput {
  return { now: time(hour, minute), reading: { date: '2027-01-07', basis: 'full', next: window(), windows: [window()] },
    next: { id: 'next' } as Prep, meetings: [], check: { date: hour < 12 ? '2027-01-06' : '2027-01-07', when: hour < 12 ? 'yesterday' : 'today', said: 'strong' },
    debrief: true, todo: true, reach: true, goals: true, dates: true, lunar: true, already: false }
}
const day = ['next', 'debrief', 'todo', 'advice', 'hours', 'reach', 'goals', 'dates', 'lunar']
const evening = ['check', 'debrief', 'todo', 'tomorrow', 'goals', 'reach', 'advice']

describe('the sections someone sees when opening a day', () => {
  it('reuses a city clock across readings without freezing its summer offset', () => {
    const NativeFormat = Intl.DateTimeFormat
    const formats = vi.spyOn(Intl, 'DateTimeFormat').mockImplementation((locales, options) => new NativeFormat(locales, options))
    try {
      expect(zoneOffsetAt('America/New_York', Date.UTC(2027, 0, 7, 12))).toBe(-5)
      expect(zoneOffsetAt('America/New_York', Date.UTC(2027, 6, 7, 12))).toBe(-4)
      expect(zoneOffsetAt('America/New_York', Date.UTC(2027, 0, 8, 12))).toBe(-5)
      expect(formats).toHaveBeenCalledTimes(1)
    } finally { formats.mockRestore() }
  })
  it.each([[7, 0], [11, 59], [0, 30]])('asks about yesterday after Next up at %i:%i', (h, m) => {
    expect(orderOf(facts(h, m))).toEqual(['next', 'check', ...day.slice(1)])
  })
  it.each([[12, 0], [14, 0], [16, 59]])('keeps the day order at %i:%i', (h, m) => expect(orderOf(facts(h, m))).toEqual(day))
  it('keeps the day order at five while a good hour runs or is ahead', () => {
    const i = facts(17); i.reading.next = window(19); i.reading.windows = [window(19)]
    expect(orderOf(i)).toEqual(day)
  })
  it.each([17, 20])('asks about today only after the last good hour at %i', h => {
    const i = facts(h); i.reading.next = null
    expect(orderOf(i)).toEqual(evening)
  })
  it.each(['in 59 minutes', 'running'])('puts a meeting first in the evening when it is %s', state => {
    const i = facts(20); i.reading.next = null
    i.meetings = [{ id: 'next', start: time(state === 'running' ? 19 : 20, state === 'running' ? 50 : 59), end: time(22), state: state === 'running' ? 'now' : 'ahead' }]
    expect(orderOf(i)).toEqual(['next', ...evening])
  })
  it('keeps a later meeting today in Next up, and tomorrow under Tomorrow', () => {
    const i = facts(17); i.reading.next = null
    i.meetings = [{ id: 'next', start: time(21), end: time(22), state: 'ahead' }]
    expect(orderOf(i)[0]).toBe('next')
    i.meetings = []
    expect(orderOf(i)).toEqual(evening)
  })
  it.each(['2027-01-06', '2027-01-08'])('has only the chosen day at %s', date => {
    const i = facts(); i.reading.date = date; i.todo = false
    i.meetings = [{ id: 'next', start: time(15), end: time(16), state: 'ahead' }]
    expect(orderOf(i)).toEqual(['that-day', 'advice', 'hours'])
    i.meetings = []
    expect(orderOf(i)).toEqual(date < '2027-01-07' ? ['advice', 'hours'] : ['that-day', 'advice', 'hours'])
  })
  it.each(['2027-01-06', '2027-01-08', '2027-01-11'])('has "That day" at %s when it has only reminders', date => {
    const i = facts(); i.reading.date = date; i.meetings = []
    expect(orderOf(i)).toEqual(['that-day', 'advice', 'hours'])
    i.todo = false
    expect(orderOf(i)).toEqual(date < '2027-01-07' ? ['advice', 'hours'] : ['that-day', 'advice', 'hours'])
  })
  it('keeps existing people and plans useful without a birthday', () => {
    const i = facts(); i.reading = { date: '2027-01-07', basis: 'none', next: null, windows: [] }; i.check = null; i.already = true
    expect(orderOf(i)).toEqual(['already', 'next', 'debrief', 'todo', 'tomorrow', 'reach', 'goals', 'dates', 'lunar'])
  })
  it('shows the next steps when nothing has been saved', () => {
    const i = facts(); i.reading = { date: '2027-01-07', basis: 'none', next: null, windows: [] }; i.next = null
    i.check = null; i.debrief = i.todo = i.reach = i.goals = i.dates = i.lunar = false; i.already = true
    expect(orderOf(i)).toEqual(['already', 'tomorrow'])
  })
  it.each([7, 14, 20])('puts useful first steps directly below the blank leaf at %i', hour => {
    const i = facts(hour); i.reading = { date: '2027-01-07', basis: 'none', next: null, windows: [] }; i.already = true
    expect(orderOf(i)[0]).toBe('already')
    i.meetings = [{ id: 'next', start: time(hour, 59), end: time(hour + 2), state: 'ahead' }]
    expect(orderOf(i).slice(0, 2)).toEqual(['next', 'already'])
    i.meetings = [{ id: 'next', start: time(hour - 1), end: time(hour + 1), state: 'now' }]
    expect(orderOf(i).slice(0, 2)).toEqual(['next', 'already'])
    i.meetings = [{ id: 'next', start: time(hour + 2), end: time(hour + 3), state: 'ahead' }]
    expect(orderOf(i)[0]).toBe('already')
    i.already = false
    expect(orderOf(i)).not.toContain('already')
  })
  it('omits every empty section and a question already answered on a previous opening', () => {
    const i = facts(20); i.reading.next = null; i.next = null; i.check = null
    i.debrief = i.todo = i.reach = i.goals = i.dates = i.lunar = false
    expect(orderOf(i)).toEqual(['tomorrow', 'advice'])
  })
})

describe('where the second column begins on a wide screen', () => {
  it('begins with the first section that stands on its own', () => {
    expect(secondColumn(['check', 'tomorrow', 'goals', 'reach'])).toBe('goals')
    expect(secondColumn(['next', 'advice', 'hours', 'reach'])).toBe('reach')
  })
  it('begins with Tomorrow when reminders stand above it', () => {
    expect(secondColumn(['check', 'debrief', 'todo', 'tomorrow', 'goals', 'reach'])).toBe('tomorrow')
  })
  it('has none when nothing stands on its own', () => {
    expect(secondColumn(['that-day', 'advice', 'hours'])).toBeNull()
    expect(secondColumn(['reach'])).toBeNull()
  })
})
