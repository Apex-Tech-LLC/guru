import { describe, expect, it } from 'vitest'
import { natalChart } from '../../src/engine/astro'
import { isoDate } from '../../src/engine/dates'
import { personChart } from '../../src/engine/synastry'
import { clockAtPlace } from '../../src/engine/sky'
import { dayTide } from '../../src/engine/tide'
import { sharedTimes } from '../../src/engine/together'
import type { Person } from '../../src/types'
import { losAngeles, sampleChart, withDeviceZone } from '../fixtures/leaf/chart'

describe('planning time with another person', () => {
  it('keeps every free candidate for Ask and judges exact fractional-clock hours without losing a minute', () => withDeviceZone('America/Los_Angeles', () => {
    const me = { chart: sampleChart(), place: losAngeles }, them = { chart: natalChart({ date: '1991-02-17' }) }
    for (const [hour, minute, minutes] of [[15, 50, 60], [14, 8, 45]]) {
      const from = new Date(2027, 0, 12, hour, minute), end = new Date(+from + minutes * 60000)
      const hours: [number, number] = [hour + minute / 60, end.getHours() + end.getMinutes() / 60]
      const all = sharedTimes(me, them, from, 1, { hours, weekdays: [2], all: true, minutes })
      expect(all.some(w => +w.start === +from && +w.end === +end)).toBe(true)
    }
    const from = new Date(2027, 0, 12)
    expect(sharedTimes(me, them, from, 2, { hours: [9, 17], weekdays: [1, 2, 3, 4, 5], all: true }).length).toBeGreaterThan(3)
  }))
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
    const monthOnly: Person = { id: 'synthetic', name: 'Example', role: 'friend', circle: 'active', birth: { monthDay: '02-17' }, notes: [], manual: [], followUps: [], createdAt: '2027-01-01T00:00:00Z' }
    expect(sharedTimes(me, { chart: personChart(monthOnly), place: null }, from, 7, { hours: [9, 17], weekdays: [1] })).toEqual([])
    expect(sharedTimes(me, them, new Date(2027, 0, 1, 22), 1, { hours: [9, 17], weekdays: [5] })).toEqual([])
  })
  it('fits California evenings into their waking hours in Saigon and tunes only mine', () => withDeviceZone('America/Los_Angeles', () => {
    const me = { chart: sampleChart(), place: losAngeles }
    const them = { chart: natalChart({ date: '1991-02-17', utcOffset: 7 }), place: { lat: 10.82, lon: 106.63, tz: 'Asia/Ho_Chi_Minh' }, hours: [8, 21] as [number, number] }
    const from = new Date(2027, 0, 4, 18), opts = { hours: [18, 22] as [number, number], weekdays: [0, 1, 2, 3, 4, 5, 6] }
    const plain = sharedTimes(me, them, from, 7, opts)
    expect(plain).toHaveLength(3); expect(new Set(plain.map(w => isoDate(w.start))).size).toBe(3)
    for (const w of plain) for (let t = w.start.getTime(); t <= w.end.getTime(); t += 600000) {
      const minute = clockAtPlace(new Date(t), them.place).minute
      expect(minute).toBeGreaterThanOrEqual(480); expect(minute).toBeLessThanOrEqual(1260)
    }
    const tuned = sharedTimes(me, them, from, 7, { ...opts, tune: { Moon: 1.4, Venus: .6 } })
    expect(tuned.map(w => w.mine)).not.toEqual(plain.map(w => w.mine))
    for (const w of tuned) {
      const tide = dayTide(them.chart, w.start, them.place, { from: 18, to: 22 })
      const points = tide.points.filter(p => p.t >= w.start.getTime() && p.t <= w.end.getTime())
      expect(w.theirs).toBeCloseTo(points.reduce((sum, p) => sum + p.level, 0) / points.length)
    }
  }))

  it('checks the other person’s local weekday and hours, with a zone or longitude alone', () => withDeviceZone('America/Los_Angeles', () => {
    const me = { chart: sampleChart(), place: losAngeles }, weekdays = [1, 2, 3, 4, 5]
    for (const tz of ['Pacific/Auckland', undefined]) {
      const them = { chart: natalChart({ date: '1991-02-17', utcOffset: 13 }), place: { lat: -36.85, lon: 174.76, tz }, hours: [8, 17] as [number, number], weekdays }
      const windows = sharedTimes(me, them, new Date(2027, 0, 7, 12), 10, { hours: [9, 17], weekdays })
      expect(windows.length).toBeGreaterThan(0)
      for (const window of windows) for (let t = +window.start; t <= +window.end; t += 600000) {
        const c = clockAtPlace(new Date(t), them.place)
        expect(weekdays).toContain(new Date(Date.UTC(c.year, c.month - 1, c.day)).getUTCDay())
        expect(c.minute).toBeGreaterThanOrEqual(480); expect(c.minute).toBeLessThanOrEqual(1020)
      }
      them.weekdays = []
      expect(sharedTimes(me, them, new Date(2027, 0, 7, 12), 10, { hours: [9, 17], weekdays })).toEqual([])
    }
  }))

})

it.each([[7, 1], [22, 6], [9, 17]] as [number, number][])('shares hours %s to %s using the weekday on which the span begins', (a, b) => withDeviceZone('UTC', () => {
  const place = { lat: 0, lon: 0, tz: 'UTC' }, hours: [number, number] = [a, b]
  const me = { chart: sampleChart(), place }, them = { chart: natalChart({ date: '1991-02-17' }), place, hours, weekdays: [1] }
  const from = new Date(2027, 0, 5, 0) // Tuesday, after Monday's night shift begins.
  expect(sharedTimes(me, them, from, 0, { hours, weekdays: [1] })).toEqual([])
  const windows = sharedTimes(me, them, from, 7, { hours, weekdays: [1] })
  expect(windows.length).toBeGreaterThan(0)
  if (b < a) expect(windows.some(w => +w.start < +new Date(2027, 0, 5, b))).toBe(true)
  for (const w of windows) for (let t = +w.start; t <= +w.end; t += 600000) {
    const d = new Date(t), hour = d.getHours() + d.getMinutes()/60, after = b < a && hour < a
    expect(after ? hour <= b : hour >= a && (b < a || hour <= b)).toBe(true)
    if (after) d.setDate(d.getDate()-1)
    expect(d.getDay()).toBe(1)
  }
}))
