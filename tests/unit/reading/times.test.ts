import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, isoDate, parseIsoDate } from '../../../src/engine/dates'
import { atHour } from '../../../src/reading/shared'
import { freePart, goodTimes, hourOf, hoursFor, rankedDays, workWeek, ordinaryPart } from '../../../src/reading/times'
import { inLosAngeles, NOW, sam } from '../ask/check'
import * as readings from '../../../src/reading/day'

beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })
describe('a free hour is useful for the meeting the user wants to make', () => {
  it('keeps a starting slow stretch slow even when a longer hour overlaps more good time', () => {
    const data = sam(), date = parseIsoDate('2027-01-08'), real = readings.hoursOf(data, date, NOW)
    for (const start of [10, 15]) {
      const slow = { ...real.windows[0], start: atHour(date, start), end: atHour(date, start + 1 / 3), kind: 'careful' as const }
      const windows = vi.spyOn(readings, 'hoursOf').mockReturnValue({ ...real, windows: [slow] })
      const hour = vi.spyOn(readings, 'hourRead').mockReturnValue({ kind: 'good', label: 'Good hour', text: 'A good hour.' })
      expect(hourOf(data, slow.start, 60, NOW).kind).toBe('careful')
      windows.mockRestore(); hour.mockRestore()
    }
  })
  it('offers the longest ordinary part of lunch and keeps an entire clear lunch together', () => {
    for (const [date, start] of [['2027-01-09', 13 + 10 / 60], ['2027-01-11', 11.5]] as [string, number][]) {
      const data = sam(), day = parseIsoDate(date), part = ordinaryPart(data, day, NOW, [11.5, 14])!
      expect(part.start).toEqual(atHour(day, start)); expect(part.end).toEqual(atHour(day, 14)); expect(part.kind).toBe('even')
    }
  })
  it('ranks activity hours before fit, and uses default workdays when no fixed ones exist', () => {
    const data = sam(d => { d.settings.workdays = [] }), from = parseIsoDate('2027-01-10')
    for (const hours of [[11.5, 14], [18, 21]] as [number, number][]) {
      const ranked = rankedDays(data, { from, days: 7, hours }, NOW)
      expect(ranked[0].time).not.toBeNull()
      const firstEmpty = ranked.findIndex(d => !d.time)
      if (firstEmpty >= 0) expect(ranked.slice(firstEmpty).every(d => !d.time)).toBe(true)
      expect(rankedDays(data, { personId: 'dana', from, days: 7, hours }, NOW).every(d => [1, 2, 3, 4, 5].includes(d.day.getDay()))).toBe(true)
    }
  })
  const day = parseIsoDate('2027-01-08'), at = (h: number) => atHour(day, h)
  for (const [busy, wanted] of [
    [[[10, 10.5]], [10.5, 12]], [[[10.5, 11]], [11, 12]], [[[11.5, 12]], [10, 11.5]],
    [[[10, 12]], null], [[[10.5, 11.5]], [10, 10.5]], [[[10, 10.5], [11, 12]], [10.5, 11]],
    [[[10, 11.5]], [11.5, 12]], [[[10, 11 + 31 / 60]], null],
  ] as [number[][], number[] | null][]) it(`keeps the longest half hour around ${JSON.stringify(busy)}`, () => {
    const data = sam(d => { d.meetings = busy.map(([a, b], i) => ({ id: `busy-${i}`, title: 'Meeting', attendeeIds: [], start: at(a).toISOString(), minutes: (b - a) * 60 })) })
    const free = freePart(data, { start: at(10), end: at(12) }, NOW)
    expect(free && [free.start, free.end]).toEqual(wanted && wanted.map(at))
  })
  it('starts a running time now, and ignores cancelled meetings', () => {
    const data = sam(d => { d.meetings = [{ id: 'gone', title: 'Gone', start: at(11).toISOString(), minutes: 60, attendeeIds: [], cancelled: true }] })
    expect(freePart(data, { start: at(10), end: at(12) }, at(11))).toEqual({ start: at(11), end: at(12) })
  })
  it('gives the same free windows to Ask and the meeting writer', () => {
    const data = sam(), f = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    expect(goodTimes(data, NOW, NOW).map(w => [f(w.start), f(w.end), w.kind])).toEqual([['15:30', '16:20', 'best']])
    expect(goodTimes(data, day, NOW).map(w => [f(w.start), f(w.end), w.kind])).toEqual([['10:20', '10:50', 'best'], ['15:00', '16:00', 'good'], ['13:10', '14:10', 'good']])
    expect(goodTimes(data, parseIsoDate('2027-01-10'), NOW, [8, 20]).map(w => [f(w.start), f(w.end)])).toEqual([['14:00', '16:00'], ['08:10', '08:40']])
    expect(hourOf(data, at(16), 60, NOW).taken).toBe(true)
    expect(hourOf(data, at(3), 60, NOW).kind).toBeNull()
  })
  it('cuts a good time at the hours that were asked for, and drops it below half an hour', () => {
    const data = sam(), f = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    const inside = (date: string, hours: [number, number]) => goodTimes(data, parseIsoDate(date), NOW, hours).map(w => [f(w.start), f(w.end), w.kind])
    expect(inside('2027-01-08', [11.5, 14])).toEqual([['13:10', '14:00', 'good']])
    expect(inside('2027-01-08', [10, 13])).toEqual([['10:20', '10:50', 'best']])
    expect(inside('2027-01-08', [10.5, 13.5])).toEqual([])
    expect(inside('2027-01-09', [11.5, 14])).toEqual([])
    expect(inside('2027-01-10', [18, 22])).toEqual([['21:20', '22:00', 'good']])
  })
  it('lets Monday to Friday stand in for work days that are not fixed', () => {
    expect(workWeek(sam().settings)).toEqual([1, 2, 3, 4, 5])
    expect(workWeek(sam(d => { d.settings.workdays = [0, 2, 6] }).settings)).toEqual([0, 2, 6])
    expect(workWeek(sam(d => { d.settings.workdays = [] }).settings)).toEqual([1, 2, 3, 4, 5])
  })
  it('ranks neighbouring days independently and respects work and personal hours', () => {
    const data = sam(), from = parseIsoDate('2027-01-10')
    expect(rankedDays(data, { purpose: 'sign', from, days: 7 }, NOW).map(d => d.day.getDate())).toEqual([11, 10, 13, 12, 14, 16, 15])
    expect(hoursFor(data, 'sign')).toEqual([8, 20])
    expect(hoursFor(data, 'sign', data.people.find(p => p.id === 'linh'))).toBeUndefined()
    expect(rankedDays(data, { purpose: 'ask', personId: 'dana', from, days: 7 }, NOW).every(d => data.settings.workdays.includes(d.day.getDay()))).toBe(true)
    for (const d of rankedDays(data, { personId: 'linh', from, days: 7 }, NOW)) if (d.time) expect(d.time.start.getHours()).toBeGreaterThanOrEqual(data.settings.workdays.includes(d.day.getDay()) ? 18 : 9)
  })
  it('counts civil days across both clock changes', () => {
    for (const date of ['2027-03-13', '2027-11-06']) {
      const data = sam(), from = parseIsoDate(date)
      expect(rankedDays(data, { from, days: 3 }, from).map(d => d.date).sort()).toEqual([0, 1, 2].map(i => isoDate(addDays(from, i))))
    }
  })
  it('judges starts before bedtime and clips the end, while bedtime itself is outside', () => {
    const data = sam()
    for (const hour of [21.25, 21.5, 21.75]) {
      const result = hourOf(data, at(hour), 60, NOW)
      expect(result.kind).not.toBeNull()
      expect(result.end).toEqual(at(22))
    }
    expect(hourOf(data, at(22), 60, NOW).kind).toBeNull()
    const shortBest = hourOf(data, at(10.5), 60, NOW)
    expect(shortBest.kind).toBe('best')
  })
})
