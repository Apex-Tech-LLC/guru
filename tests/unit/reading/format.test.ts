import { describe, expect, it } from 'vitest'
import { formatOf } from '../../../src/lib/format'
import { addDays } from '../../../src/engine/dates'

describe('the dates and times a reader sees', () => {
  it('keeps English names, regional order and week start, and the chosen clock', () => {
    const d = new Date(2027, 0, 17, 15, 50), us = formatOf({ clock: 'auto' }, 'en-US'), de = formatOf({ clock: 'auto' }, 'de-DE')
    expect([us.day(d), us.weekStart, us.time(d)]).toEqual(['January 17', 0, '3:50 pm'])
    expect([de.day(d), de.weekStart, de.time(d)]).toEqual(['17 January', 1, '15:50'])
    expect(formatOf({ clock: '24' }, 'en-US').time(d)).toBe('15:50')
    expect(formatOf({ clock: '12' }, 'de-DE').time(d)).toBe('3:50 pm')
    expect(us.day(d, { weekday: true, year: true })).toBe('Sunday, January 17, 2027')
    expect(formatOf({ clock: '12' }, 'en-US')).toBe(formatOf({ clock: '12' }, 'en-US'))
  })
  it('joins only the shared am or pm and handles noon, midnight and minutes', () => {
    const f = formatOf({ clock: '12' }, 'en-GB'), d = (h: number, m = 0) => new Date(2027, 0, 17, h, m)
    expect(f.range(d(15), d(15, 50))).toBe('3\u00a0to\u00a03:50\u00a0pm')
    expect(f.range(d(11, 20), d(12, 40))).toBe('11:20\u00a0am\u00a0to\u00a012:40\u00a0pm')
    expect(f.range(d(23), d(24, 20))).toBe('11\u00a0pm\u00a0to\u00a012:20\u00a0am')
    expect(formatOf({ clock: '24' }).range(d(14, 20), d(15, 30))).toBe('14:20\u00a0to\u00a015:30')
  })
  it('counts calendar days through month, year, leap day and clock changes', () => {
    const f = formatOf({ clock: '12' }, 'en-GB')
    for (const now of [new Date(2027, 2, 13, 23), new Date(2027, 9, 30, 23), new Date(2027, 11, 31, 23), new Date(2028, 1, 28, 23)]) {
      expect(f.relative(addDays(now, 1), now)).toBe('tomorrow')
      expect(f.relative(addDays(now, -1), now)).toBe('yesterday')
      expect(f.relative(now, now)).toBe('today')
      expect(f.relative(addDays(now, 6), now)).toMatch(/^on [A-Z]/)
    }
    const now = new Date(2027, 0, 17, 14)
    expect(f.countdown(new Date(2027, 0, 17, 15, 20), now)).toBe('in 1 h 20 min')
    expect(f.countdown(new Date(2027, 0, 17, 14, 1), now)).toBe('in 1 min')
    expect(f.countdown(now, now)).toBeNull()
    expect(f.countdown(addDays(now, 1), now)).toBeNull()
    expect(f.countdown(new Date(now.getTime() + 86400000 - 1000), now)).toBeNull()
  })

  it('keeps cached formatters immutable and year commas in month-first dates', () => {
    const us = formatOf({ clock: '12' }, 'en-US'), de = formatOf({ clock: '12' }, 'de-DE'), day = new Date(1979, 0, 8, 15)
    expect(us.day(day, { year: true })).toBe('January 8, 1979')
    expect(de.day(day, { year: true })).toBe('8 January 1979')
    expect(Object.isFrozen(us)).toBe(true)
    expect(() => { us.time = () => 'broken' }).toThrow(TypeError)
    expect(us.time(day)).toBe('3\u00a0pm')
    expect(us.range(new Date(1979, 0, 8, 11, 20), day)).toBe('11:20\u00a0am\u00a0to\u00a03\u00a0pm')
  })
})

it('writes the two ends after between with one shared period and no-break spaces', () => {
  const d = (h: number, m = 0) => new Date(2027, 0, 7, h, m), f = formatOf({ clock: '12' })
  expect(f.between(d(7, 10), d(8, 50))).toBe('7:10\u00a0and\u00a08:50\u00a0am')
  expect(f.between(d(11, 30), d(13))).toBe('11:30\u00a0am\u00a0and\u00a01\u00a0pm')
  expect(formatOf({ clock: '24' }).between(d(19, 10), d(20, 50))).toBe('19:10\u00a0and\u00a020:50')
})
