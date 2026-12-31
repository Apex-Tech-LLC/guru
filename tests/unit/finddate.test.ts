import { describe, expect, it } from 'vitest'
import { natalChart } from '../../src/engine/astro'
import { daysBetween, parseIsoDate } from '../../src/engine/dates'
import { findDates, type Purpose } from '../../src/engine/finddate'
import { losAngeles, sampleChart } from '../fixtures/leaf/chart'

describe('finding dates for a real purpose', () => {
  it('returns spaced, eligible picks with distinct reasons drawn from their own contributions', () => {
    const chart = sampleChart()
    for (const purpose of ['ask', 'hard-talk', 'first-meeting', 'sign', 'launch', 'travel', 'together', 'start', 'finish'] as Purpose[]) {
      const picks = findDates({ chart, place: losAngeles, purpose, from: new Date(2027, 0, 1), days: 30, weekdays: [1, 2, 3, 4, 5] })
      expect(picks, purpose).toHaveLength(3)
      expect(new Set(picks.map(p => p.reasons.join('|'))).size).toBe(3)
      for (const pick of picks) {
        expect([1, 2, 3, 4, 5]).toContain(parseIsoDate(pick.date).getDay())
        expect(pick.reasons.length).toBeGreaterThanOrEqual(2)
        expect(pick.reasons.join(' ')).not.toMatch(/planet|sign|house|aspect|transit|retrograde|Mercury|Venus|Moon|Jupiter/)
        expect(pick.fit).toBeGreaterThanOrEqual(pick.index.score - 20)
        for (const other of picks.filter(p => p !== pick)) expect(Math.abs(daysBetween(parseIsoDate(pick.date), parseIsoDate(other.date)))).toBeGreaterThanOrEqual(2)
        for (const reason of pick.reasons.filter(r => r.includes('(+') && !r.endsWith('(+8)'))) {
          const value = Number(reason.match(/\(\+([\d.]+)\)/)![1])
          expect(value).toBeGreaterThanOrEqual(0)
          expect(value).toBeLessThanOrEqual(pick.index.parts.reduce((sum, p) => sum + Math.max(0, p.value), 0) + .1)
        }
      }
    }
    const other = natalChart({ date: '1975-01-11', utcOffset: 0 })
    const input = { chart, place: null, purpose: 'together' as const, from: new Date(2027, 1, 1), days: 14 }
    expect(findDates({ ...input, person: { chart: other } }).map(p => p.fit)).not.toEqual(findDates(input).map(p => p.fit))
    expect(findDates({ ...input, count: 0 })).toEqual([])
  })
})
