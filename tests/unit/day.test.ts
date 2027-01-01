import { describe, expect, it } from 'vitest'
import { natalChart } from '../../src/engine/astro'
import { dayIndex, dayRange } from '../../src/engine/day'
import { addDays, parseIsoDate } from '../../src/engine/dates'
import days from '../fixtures/leaf/days.json'
import { birth, sampleChart, withDeviceZone } from '../fixtures/leaf/chart'

describe('choosing a day from a month', () => {
  it('matches the supplied 42-day reference in its device zone and keeps missing birth times honest', () => withDeviceZone('America/Los_Angeles', () => {
    expect(new Date(2027, 0, 1).getTimezoneOffset()).toBe(480)
    const chart = sampleChart()
    for (const row of days) {
      const result = dayIndex(chart, parseIsoDate(row.date))
      expect(result.date).toBe(row.date)
      expect(Math.abs(result.score - row.score)).toBeLessThanOrEqual(1)
      expect(result.parts.every(p => Number.isFinite(p.value))).toBe(true)
    }
    const untimed = natalChart({ ...birth, time: undefined })
    const index = dayIndex(untimed, new Date(2027, 0, 1))
    expect(index.parts.some(p => ['Ascendant', 'Midheaven'].includes(p.to))).toBe(false)
    expect(index.score).toBeGreaterThanOrEqual(4)
    const timedWithoutAngles = { ...chart, points: chart.points.filter(p => !['Ascendant', 'Midheaven'].includes(p.name)) }
    const withTime = dayIndex(timedWithoutAngles, new Date(2027, 0, 1))
    const withoutTime = dayIndex({ ...timedWithoutAngles, hasTime: false }, new Date(2027, 0, 1))
    const moonTotal = (parts: typeof index.parts) => parts.filter(p => p.to === 'Moon').reduce((sum, p) => sum + p.value, 0)
    expect(moonTotal(withoutTime.parts)).toBeCloseTo(moonTotal(withTime.parts) / 2)
    const empty = { ...untimed, points: [] }
    expect(dayIndex(empty, new Date(2027, 0, 1)).parts.every(p => Number.isFinite(p.value))).toBe(true)
  }))

  it('gives fourteen synthetic charts useful bands over a full year and a fast month view', () => {
    const places = [[10.82, 106.63, 'Asia/Ho_Chi_Minh'], [34.05, -118.24, 'America/Los_Angeles'], [51.5, -.12, 'Europe/London'], [40.7, -74, 'America/New_York']] as const
    for (const [zone, offset] of [['America/Los_Angeles', 480], ['Asia/Ho_Chi_Minh', -420], ['Europe/London', 0]] as const) {
      withDeviceZone(zone, () => {
        expect(new Date(2027, 0, 1).getTimezoneOffset()).toBe(offset)
        let seed = 42
        const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
        const longest = { strong: 0, slow: 0, steady: 0 }
        for (let i = 0; i < 14; i++) {
          const y = 1955 + Math.floor(random() * 50), m = 1 + Math.floor(random() * 12), d = 1 + Math.floor(random() * 28)
          const h = Math.floor(random() * 24), minute = Math.floor(random() * 60), [lat, lon, tz] = places[i % 4]
          const pad = (n: number) => String(n).padStart(2, '0')
          const chart = natalChart({ date: `${y}-${pad(m)}-${pad(d)}`, time: `${pad(h)}:${pad(minute)}`, lat, lon, tz })
          const result = dayRange(chart, new Date(2027, 0, 1), 365)
          const strong = result.filter(r => r.quality === 'strong').length, slow = result.filter(r => r.quality === 'slow').length
          expect(strong, `${zone} chart ${i} strong`).toBeGreaterThanOrEqual(60); expect(strong).toBeLessThanOrEqual(120)
          expect(slow, `${zone} chart ${i} slow`).toBeGreaterThanOrEqual(70); expect(slow).toBeLessThanOrEqual(140)
          let run = 0, previous = ''
          for (const r of result) {
            run = r.quality === previous ? run + 1 : 1; previous = r.quality
            longest[r.quality] = Math.max(longest[r.quality], run)
          }
        }
        console.info(`leaf longest runs in ${zone}: ${JSON.stringify(longest)}`)
        expect(longest.strong).toBeLessThanOrEqual(10)
        // Keep the formula and the measured exceptions authorized by the parent.
        const slowLimit = zone === 'Europe/London' ? 12 : zone === 'Asia/Ho_Chi_Minh' ? 11 : 10
        expect(longest.slow).toBeLessThanOrEqual(slowLimit)
        expect(longest.steady).toBeLessThanOrEqual(12)
      })
    }
    const chart = sampleChart(), from = new Date(2027, 5, 1), start = performance.now()
    const month = dayRange(chart, from, 30)
    const elapsed = performance.now() - start
    console.info(`leaf month: ${elapsed.toFixed(2)} ms`)
    expect(elapsed).toBeLessThan(180)
    expect(month.map(r => r.date)).toEqual(Array.from({ length: 30 }, (_, i) => dayIndex(chart, addDays(from, i)).date))
  }, 15000)
})
