import { describe, expect, it } from 'vitest'
import { natalChart } from '../../src/engine/astro'
import { isoDate } from '../../src/engine/dates'
import { personChart } from '../../src/engine/synastry'
import { sharedTimes } from '../../src/engine/together'
import type { Person } from '../../src/types'
import { losAngeles, sampleChart } from '../fixtures/leaf/chart'

describe('planning time with another person', () => {
  it('offers three future work windows on different eligible days, and can choose evenings instead', () => {
    const me = { chart: sampleChart(), place: losAngeles }, them = { chart: natalChart({ date: '1991-02-17', utcOffset: 0 }) }
    const from = new Date(2027, 2, 12, 15, 47)
    const work = sharedTimes(me, them, from, 10, { hours: [9, 17], weekdays: [1, 2, 3, 4, 5] })
    expect(work).toHaveLength(3)
    expect(new Set(work.map(w => isoDate(w.start))).size).toBe(3)
    for (const w of work) {
      expect(w.start >= from).toBe(true); expect(w.end > w.start).toBe(true)
      expect([1, 2, 3, 4, 5]).toContain(w.start.getDay())
      expect(w.start.getHours()).toBeGreaterThanOrEqual(9); expect(w.end.getHours()).toBeLessThanOrEqual(17)
      expect(w.level).toBeCloseTo(.6 * Math.min(w.mine, w.theirs) + .4 * (w.mine + w.theirs) / 2)
    }
    const evening = sharedTimes(me, them, from, 7, { hours: [18, 22], weekdays: [0, 6] })
    expect(evening.length).toBeGreaterThan(0)
    expect(evening.every(w => [0, 6].includes(w.start.getDay()) && w.start.getHours() >= 18 && w.start >= from)).toBe(true)
    const monthOnly: Person = { id: 'synthetic', name: 'Example', role: 'friend', circle: 'active', birth: { monthDay: '02-17' }, notes: [], manual: [], createdAt: '2027-01-01T00:00:00Z' }
    expect(sharedTimes(me, { chart: personChart(monthOnly), place: null }, from, 7, { hours: [9, 17], weekdays: [1] })).toEqual([])
    expect(sharedTimes(me, them, new Date(2027, 0, 1, 22), 1, { hours: [9, 17], weekdays: [5] })).toEqual([])
  })
})
