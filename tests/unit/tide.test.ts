import { describe, expect, it } from 'vitest'
import { natalChart } from '../../src/engine/astro'
import { addDays, isoDate, parseIsoDate } from '../../src/engine/dates'
import { dayTide, levelAt, nextGood, partsAt } from '../../src/engine/tide'
import days from '../fixtures/leaf/days.json'
import { birth, losAngeles, sampleChart, withDeviceZone } from '../fixtures/leaf/chart'

describe('reading and using the hours', () => {
  it('matches the reference curve and windows and can explain a scrubbed point', () => withDeviceZone('America/Los_Angeles', () => {
    expect(new Date(2027, 0, 1).getTimezoneOffset()).toBe(480)
    const chart = sampleChart()
    for (const row of days) {
      const tide = dayTide(chart, parseIsoDate(row.date), losAngeles)
      expect(tide.points).toHaveLength(row.curve.length)
      for (let i = 0; i < tide.points.length; i++) {
        const p = tide.points[i]
        expect(Math.abs(p.level - row.curve[i][1])).toBeLessThanOrEqual(1)
      }
      expect(tide.good.map(w => w.start.getHours() * 60 + w.start.getMinutes())).toEqual(row.good.map(w => w.a))
      expect(tide.careful.map(w => w.start.getHours() * 60 + w.start.getMinutes())).toEqual(row.bad.map(w => w.a))
      for (const w of [...tide.good, ...tide.careful]) {
        expect(w.end.getTime() - w.start.getTime()).toBeGreaterThanOrEqual(30 * 60000)
        expect(w.end.getTime() - w.start.getTime()).toBeLessThanOrEqual(120 * 60000)
        expect(levelAt(tide, w.peak)).toBeCloseTo(w.level)
        expect(partsAt(tide, w.peak)).toEqual(w.parts)
      }
      expect(nextGood(tide, new Date(2028, 0, 1))).toBeNull()
      expect(Number.isFinite(levelAt(tide, parseIsoDate(row.date, 12, 5)))).toBe(true)
    }
    const day = new Date(2027, 5, 3), start = performance.now()
    dayTide(chart, day, losAngeles)
    const elapsed = performance.now() - start
    console.info(`leaf day and tide: ${elapsed.toFixed(2)} ms`)
    expect(elapsed).toBeLessThan(36)
  }))

  it('keeps local dates and waking minutes on short and long clock-change days', () => {
    const chart = natalChart({ ...birth, time: undefined })
    for (const date of ['2027-03-14', '2027-11-07', '2027-03-28', '2027-10-31']) {
      const day = parseIsoDate(date)
      expect(isoDate(addDays(day, 1))).not.toBe(date)
      const tide = dayTide(chart, day, undefined, { from: 0, to: 24 })
      expect(tide.date).toBe(date); expect(tide.sharp).toBe(false); expect(tide.sun).toBeNull()
      expect(new Set(tide.points.map(p => p.m)).size).toBe(tide.points.length)
      for (const p of tide.points) {
        const clock = new Date(day); clock.setHours(0, p.m, 0, 0)
        expect(clock.getHours() * 60 + clock.getMinutes()).toBe(p.m % 1440)
        expect(Number.isFinite(p.level)).toBe(true)
      }
      expect([...tide.good, ...tide.careful].flatMap(w => w.parts).some(p => ['Ascendant', 'Midheaven'].includes(p.to))).toBe(false)
    }
    const flat = dayTide({ ...chart, points: [] }, new Date(2027, 0, 1), undefined)
    expect(flat.good).toEqual([]); expect(flat.careful).toEqual([])
    expect(partsAt(flat, new Date(2028, 0, 1))).toEqual([])
  })
})
