import { describe, expect, it } from 'vitest'
import { toTT, type CelestialBody } from 'celestine'
import { findAspectTimes } from 'celestine/events'
import { ASPECTS, jdFromDate, natalChart } from '../../src/engine/astro'
import { cycles, runningNow } from '../../src/engine/cycles'
import { addDays, daysBetween, isoDate, parseIsoDate } from '../../src/engine/dates'
import reference from '../fixtures/leaf/cycles.json'
import { birth, sampleChart, withDeviceZone } from '../fixtures/leaf/chart'

describe('seeing the long stretches in a year', () => {
  it('matches all 17 supplied cycles, refines exact days and leaves gaps between passes', () => {
    const chart = sampleChart(), start = performance.now()
    const list = cycles(chart, new Date(2026, 11, 31), new Date(2027, 11, 31))
    const elapsed = performance.now() - start
    console.info(`leaf cycles: ${elapsed.toFixed(2)} ms`)
    expect(elapsed).toBeLessThan(450)
    expect(list).toHaveLength(17)
    for (const expected of reference) {
      const cycle = list.filter(c => c.body === expected.body && c.point === expected.point && c.aspect === expected.aspect)
        .sort((a, b) => Math.abs(daysBetween(parseIsoDate(expected.start), a.start)) - Math.abs(daysBetween(parseIsoDate(expected.start), b.start)))[0]
      expect(cycle, JSON.stringify(expected)).toBeDefined()
      expect(Math.abs(daysBetween(parseIsoDate(expected.start), cycle.start))).toBeLessThanOrEqual(3)
      expect(Math.abs(daysBetween(parseIsoDate(expected.end), cycle.end))).toBeLessThanOrEqual(3)
      for (const peak of expected.peaks) expect(Math.min(...cycle.peaks.map(p => Math.abs(daysBetween(p, parseIsoDate(peak)))))).toBeLessThanOrEqual(3)
    }
    for (const cycle of list) {
      const target = chart.points.find(p => p.name === cycle.point)!.lon
      const angle = ASPECTS.find(a => a.type === cycle.aspect)!.angle
      for (const peak of cycle.peaks) {
        const exact = findAspectTimes(cycle.body as CelestialBody, target, toTT(jdFromDate(addDays(peak, -3))), toTT(jdFromDate(addDays(peak, 4))), { angles: [angle] })
        if (exact.length) expect(exact.map(p => isoDate(new Date((p.jdUT - 2440587.5) * 86400000)))).toContain(isoDate(peak))
      }
      expect(cycle.curve.every(p => p.v >= 0 && p.v <= 1)).toBe(true)
    }
    expect(list.some(c => c.curve.some(p => p.v === 0))).toBe(true)
    const active = runningNow(list, new Date(2027, 0, 15))
    expect(active.length).toBeGreaterThan(0)
    expect(active.every(c => c.start <= new Date(2027, 0, 15) && c.end >= new Date(2027, 0, 15))).toBe(true)
    list[0].peaks[0].setFullYear(1900)
    expect(cycles(chart, new Date(2026, 11, 31), new Date(2027, 11, 31))[0].peaks[0].getFullYear()).not.toBe(1900)
    const noTime = cycles(natalChart({ ...birth, time: undefined }), new Date(2027, 0, 1), new Date(2027, 11, 31))
    expect(noTime.some(c => c.point === 'Ascendant' || c.point === 'Midheaven')).toBe(false)
    const other = cycles(natalChart({ date: '1975-01-11', utcOffset: 0 }), new Date(2027, 0, 1), new Date(2027, 11, 31))
    expect(other.map(c => c.id)).not.toEqual(list.map(c => c.id))
    // These zones agree in January/December but disagree after the spring change.
    for (const zone of ['America/New_York', 'America/Lima']) withDeviceZone(zone, () => {
      const sameChart = cycles(chart, new Date(2027, 0, 1), new Date(2027, 11, 31))
      expect(sameChart.flatMap(c => c.curve).every(p => new Date(p.t).getHours() === 0)).toBe(true)
    })
  })
})
