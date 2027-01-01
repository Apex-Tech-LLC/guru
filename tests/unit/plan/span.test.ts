import { describe, expect, it } from 'vitest'
import {
  changeSpan,
  dayAddress,
  monthStep,
  spanAddress,
  spanDate,
  stepSpan,
  weekOf,
} from '../../../src/screens/plan/span'
import { addDays, isoDate, parseIsoDate } from '../../../src/engine/dates'

describe('one calendar across the four spans', () => {
  for (const start of [0, 1, 6])
    it(`keeps calendar weeks starting on ${start} over New Year, leap day and both clock changes`, () => {
      for (const date of [
        '2027-01-01',
        '2028-02-29',
        '2027-03-14',
        '2027-11-07',
      ]) {
        const now = parseIsoDate(date),
          week = weekOf(now, start)
        expect(week.getDay()).toBe(start)
        expect(now >= week && now < addDays(week, 7)).toBe(true)
        expect(spanAddress('week', now, now, start)).toBeNull()
        const next = stepSpan('week', week, 1, now, start)
        expect(isoDate(spanDate('week', next, now, start))).toBe(
          isoDate(addDays(week, 7)),
        )
        expect(stepSpan('week', addDays(week, 7), -1, now, start)).toBeNull()
        for (const from of ['week', 'month', 'year', 'life'] as const)
          for (const to of ['week', 'month', 'year', 'life'] as const) {
            const day = spanDate(from, null, now, start),
              at = changeSpan(from, to, day, now, start)
            if (to === 'life') expect(at).toBeNull()
            else
              expect(Number.isFinite(+spanDate(to, at, now, start))).toBe(true)
          }
      }
    })
  it('changes tabs using the middle of a week, the first week of a month and January of another year', () => {
    const now = parseIsoDate('2027-06-10')
    expect(
      changeSpan('week', 'month', parseIsoDate('2026-12-27'), now, 0),
    ).toBe('2026-12')
    expect(
      changeSpan('week', 'month', parseIsoDate('2026-12-28'), now, 1),
    ).toBe('2026-12')
    expect(
      changeSpan('week', 'month', parseIsoDate('2027-01-02'), now, 6),
    ).toBe('2027-01')
    expect(
      changeSpan('month', 'week', parseIsoDate('2027-01-01'), now, 1),
    ).toBe('2026-12-28')
    expect(
      changeSpan('year', 'month', parseIsoDate('2027-01-01'), now, 0),
    ).toBeNull()
    expect(
      changeSpan('year', 'month', parseIsoDate('2028-01-01'), now, 0),
    ).toBe('2028-01')
    expect(
      changeSpan('month', 'year', parseIsoDate('2028-02-01'), now, 0),
    ).toBe('2028')
    expect(changeSpan('life', 'week', now, now, 0)).toBeNull()
    expect(stepSpan('month', parseIsoDate('2026-12-01'), 1, now, 0)).toBe(
      '2027-01',
    )
    expect(stepSpan('year', parseIsoDate('2026-01-01'), 1, now, 0)).toBeNull()
    expect(dayAddress('2027-06-10', now)).toBe('#/today')
    expect(dayAddress('2027-06-11', now)).toBe('#/today/2027-06-11')
  })
  it('pages the month with the same day, clamped only when that day does not exist', () => {
    expect(isoDate(monthStep(parseIsoDate('2028-01-31'), 1))).toBe('2028-02-29')
    expect(isoDate(monthStep(parseIsoDate('2027-01-31'), 1))).toBe('2027-02-28')
    expect(isoDate(monthStep(parseIsoDate('2027-03-14'), -1))).toBe(
      '2027-02-14',
    )
  })
})
