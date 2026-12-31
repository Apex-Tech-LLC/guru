import { describe, expect, it } from 'vitest'
import type { Pulse } from '../../src/types'
import { dayIndex, dayRange } from '../../src/engine/day'
import { addDays, isoDate } from '../../src/engine/dates'
import { dayTide } from '../../src/engine/tide'
import { learned, trackRecord, tuning } from '../../src/engine/track'
import { losAngeles, sampleChart } from '../fixtures/leaf/chart'

describe('check-ins that teach the next reading', () => {
  it('counts one day rating, ignores meeting ratings and learns bounded weights that change the result', () => {
    const chart = sampleChart(), from = new Date(2027, 0, 1)
    const pulses: Pulse[] = Array.from({ length: 90 }, (_, i) => ({ id: String(i), at: addDays(from, i).toISOString(), date: isoDate(addDays(from, i)), rating: 'spot_on' }))
    expect(tuning(chart, pulses.slice(0, 4))).toEqual({})
    expect(tuning(chart, Array(10).fill(pulses[0]))).toEqual({})
    expect(tuning(chart, pulses.map(p => ({ ...p, meetingId: 'synthetic-meeting' })))).toEqual({})
    const tune = tuning(chart, pulses), baseline = dayRange(chart, from, 90)
    expect(Object.keys(tune).length).toBeGreaterThan(0)
    expect(Object.values(tune).every(v => v! >= .6 && v! <= 1.4)).toBe(true)
    expect(baseline.some((r, i) => r.score !== dayIndex(chart, addDays(from, i), tune).score)).toBe(true)
    const plain = dayTide(chart, from, losAngeles), tuned = dayTide(chart, from, losAngeles, { tune })
    expect(tuned.points.some((p, i) => Math.abs(p.level - plain.points[i].level) > .01)).toBe(true)
    expect(tuning(chart, pulses)).toEqual(tune)
    expect(dayRange(chart, from, 90)).toEqual(baseline)
    expect(learned(tune).up.length).toBeGreaterThan(0)
    expect(learned(tuning(chart, pulses.map(p => ({ ...p, rating: 'off' })))).down.length).toBeGreaterThan(0)
    expect(tuning(chart, pulses.map(p => ({ ...p, rating: 'mixed' })))).toEqual({})
    const updated = { ...pulses[89], at: addDays(from, 91).toISOString(), rating: 'off' as const }
    const record = trackRecord([...pulses, updated, { ...updated, meetingId: 'meeting', rating: 'mixed' }], addDays(from, 89))
    expect(record.days).toHaveLength(14); expect(record.rated).toBe(14)
    expect(record.spotOn).toBe(13); expect(record.off).toBe(1); expect(record.partly).toBe(0)
    expect(record.days[13]).toEqual({ date: pulses[89].date, rating: 'off' })
    expect(trackRecord(pulses, addDays(from, -1)).rated).toBe(0)
    expect(tuning(chart, [...pulses, { ...pulses[0], date: '2027-02-31' }])).toEqual(tune)
  })
})
