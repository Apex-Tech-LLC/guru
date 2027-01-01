import { describe, expect, it } from 'vitest'
import { natalChart } from '../../src/engine/astro'
import { parseIsoDate } from '../../src/engine/dates'
import { dayTide, levelAt, nextGood, partsAt } from '../../src/engine/tide'
import days from '../fixtures/leaf/days.json'
import { birth, losAngeles, sampleChart, withDeviceZone } from '../fixtures/leaf/chart'

describe('reading and using the hours', () => {
  it('matches the reference curve and windows and can explain a scrubbed point', () => withDeviceZone('America/Los_Angeles', () => {
    expect(new Date(2027, 0, 1).getTimezoneOffset()).toBe(480)
    const chart = sampleChart()
    let maxError = 0
    for (const row of days) {
      const tide = dayTide(chart, parseIsoDate(row.date), losAngeles)
      expect(tide.points).toHaveLength(row.curve.length)
      for (let i = 0; i < tide.points.length; i++) {
        const p = tide.points[i]
        maxError = Math.max(maxError, Math.abs(p.level - row.curve[i][1]))
        expect(Math.abs(p.level - row.curve[i][1])).toBeLessThanOrEqual(1)
      }
      expect(tide.good.map(w => w.start.getHours() * 60 + w.start.getMinutes())).toEqual(row.good.map(w => w.a))
      for (const group of [tide.good, tide.careful]) for (let i = 0; i < group.length; i++) for (const other of group.slice(i + 1))
        expect(Math.max(other.start.getTime() - group[i].end.getTime(), group[i].start.getTime() - other.end.getTime())).toBeGreaterThanOrEqual(1800000)
      for (const good of tide.good) for (const careful of tide.careful) expect(good.start < careful.end && good.end > careful.start).toBe(false)
      for (const w of [...tide.good, ...tide.careful]) {
        expect(w.end.getTime() - w.start.getTime()).toBeGreaterThanOrEqual(30 * 60000)
        expect(w.end.getTime() - w.start.getTime()).toBeLessThanOrEqual(120 * 60000)
        expect(levelAt(tide, w.peak)).toBeCloseTo(w.level)
        expect(partsAt(tide, w.peak)).toEqual(w.parts)
      }
      expect(nextGood(tide, new Date(2028, 0, 1))).toBeNull()
      expect(Number.isFinite(levelAt(tide, parseIsoDate(row.date, 12, 5)))).toBe(true)
    }
    console.info(`leaf tide maximum reference error: ${maxError.toFixed(3)} points`)
    const day = new Date(2027, 5, 3), start = performance.now()
    dayTide(chart, day, losAngeles)
    const elapsed = performance.now() - start
    console.info(`leaf day and tide: ${elapsed.toFixed(2)} ms`)
    expect(elapsed).toBeLessThan(36)
  }))

  it('keeps local dates and waking minutes on short and long clock-change days', () => {
    const chart = natalChart({ ...birth, time: undefined })
    for (const [zone, spring, fall] of [
      ['America/Los_Angeles', '2027-03-14', '2027-11-07'], ['Europe/London', '2027-03-28', '2027-10-31'],
      ['Asia/Ho_Chi_Minh', '2027-03-14', '2027-11-07'],
    ]) withDeviceZone(zone, () => {
      for (const date of [spring, fall]) {
        const day = parseIsoDate(date), tide = dayTide(chart, day, undefined, { from: 0, to: 24 })
        expect(tide.date).toBe(date); expect(tide.sharp).toBe(false); expect(tide.sun).toBeNull()
        expect(tide.points).toHaveLength(zone === 'Asia/Ho_Chi_Minh' ? 145 : date === spring ? 139 : 151)
        expect(new Set(tide.points.map(p => p.t)).size).toBe(tide.points.length)
        expect(tide.points[0].m).toBe(0); expect(tide.points.at(-1)!.m).toBe(1440)
        for (let i = 0; i < tide.points.length; i++) {
          const p = tide.points[i]
          expect(levelAt(tide, new Date(p.t))).toBe(p.level)
          if (i) expect(p.t - tide.points[i - 1].t).toBe(600000)
        }
        if (zone !== 'Asia/Ho_Chi_Minh' && date === fall) {
          const repeated = tide.points.filter(p => p.m === 90)
          expect(repeated).toHaveLength(2)
          expect(repeated[1].t - repeated[0].t).toBe(3600000)
          expect(repeated[1].level).not.toBe(repeated[0].level)
          expect(partsAt(tide, new Date(repeated[0].t))).not.toEqual(partsAt(tide, new Date(repeated[1].t)))
        }
        if (zone !== 'Asia/Ho_Chi_Minh' && date === spring) {
          const missing = zone === 'Europe/London' ? 60 : 120
          expect(tide.points.some(p => p.m >= missing && p.m < missing + 60)).toBe(false)
        }
        expect([...tide.good, ...tide.careful].flatMap(w => w.parts).some(p => ['Ascendant', 'Midheaven'].includes(p.to))).toBe(false)
      }
    })
    const flat = dayTide({ ...chart, points: [] }, new Date(2027, 0, 1), undefined)
    expect(flat.good).toEqual([]); expect(flat.careful).toEqual([])
    expect(partsAt(flat, new Date(2028, 0, 1))).toEqual([])
  })
  it('labels morning, work, evening and home from the user schedule', () => withDeviceZone('America/Los_Angeles', () => {
    const chart = sampleChart(), day = new Date(2027, 0, 4)
    const options = [
      { workHours: [23, 24] as [number, number], workdays: [], slot: 'morning' },
      { workHours: [0, 24] as [number, number], workdays: [1], slot: 'work' },
      { workHours: [0, 1] as [number, number], workdays: [1], slot: 'evening' },
      { workHours: [0, 24] as [number, number], workdays: [], slot: 'home' },
    ]
    for (const option of options) {
      const tide = dayTide(chart, day, losAngeles, option)
      expect(tide.good.length + tide.careful.length).toBeGreaterThan(0)
      expect([...tide.good, ...tide.careful].every(w => w.slot === option.slot)).toBe(true)
    }
  }))

})
