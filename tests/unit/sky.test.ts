import { describe, expect, it } from 'vitest'
import { DAY_RULER, dayKey, hourRuler, moonPhase, sunTimes } from '../../src/engine/sky'
import { addDays, parseIsoDate, zoneOffsetForLocal } from '../../src/engine/dates'
import { withDeviceZone } from '../fixtures/leaf/chart'
import published from '../fixtures/leaf/sun.json'

describe('the sky behind a calendar leaf', () => {
  it('keeps the calendar weekday and agrees with 20 published sunrise/set pairs', () => {
    expect(dayKey('2000-01-01')).toBe('sat')
    expect(dayKey('2027-01-01')).toBe('fri')
    // Timeanddate.com March 2026 tables; URLs travel with each fixture row.
    // Four dates in each of five cities, including US and European clock changes.
    for (const city of published) for (const row of city.rows) {
      const [day, rise, set] = row as [number, string, string]
      const date = `2026-03-${String(day).padStart(2, '0')}`
      const times = sunTimes(parseIsoDate(date), city)!
      expect(times, city.source).not.toBeNull()
      for (const [event, hm] of [[times.rise, rise], [times.set, set]] as const) {
        const [h, m] = hm.split(':').map(Number)
        const offset = zoneOffsetForLocal(city.tz, date, hm)!
        const expected = Date.UTC(2026, 2, day, h, m) - offset * 3600000
        expect(Math.abs(event.getTime() - expected), `${city.name} ${date} ${hm}`).toBeLessThanOrEqual(120000)
      }
    }
  })

  it('starts the weekday ruler at dawn, continues through night, and handles polar days', () => {
    const place = { lat: 34.05, lon: -118.24 }, day = new Date(2027, 0, 4)
    const sun = sunTimes(day, place)!
    expect(hourRuler(sun.rise, place)).toBe(DAY_RULER[dayKey(day)])
    const next = sunTimes(addDays(day, 1), place)!
    expect(hourRuler(new Date(next.rise.getTime() - 1000), place)).not.toBeNull()
    expect(sunTimes(new Date(2027, 5, 21), { lat: 89, lon: 0 })).toBeNull()
    expect(sunTimes(new Date(2027, 11, 21), { lat: 89, lon: 0 })).toBeNull()
    expect(hourRuler(new Date(2027, 5, 21), { lat: 89, lon: 0 })).toBeNull()
    expect(hourRuler(new Date(2027, 11, 21), { lat: 69, lon: 20 })).toBeNull()
    // NASA: total lunar eclipse/full moon on 2025-03-14, new moon on 2025-03-29.
    expect(moonPhase(new Date('2025-03-14T07:00:00Z')).lit).toBeGreaterThan(.99)
    expect(moonPhase(new Date('2025-03-29T11:00:00Z')).lit).toBeLessThan(.01)
    expect(moonPhase(new Date('2025-03-20T12:00:00Z')).waxing).toBe(false)
  })
  it('keeps the same place hour through 48 hours on three device clocks', () => {
    for (const place of [{ lat: 10.82, lon: 106.63, tz: 'Asia/Ho_Chi_Minh' }, { lat: 10.82, lon: 106.63 }]) {
      const instant = new Date('2027-01-04T23:30:00Z')
      const series = ['America/Los_Angeles', 'Asia/Ho_Chi_Minh', 'Europe/London'].map(zone => withDeviceZone(zone, () => {
        expect(hourRuler(instant, place)).toBe('Mars')
        return Array.from({ length: 289 }, (_, i) => hourRuler(new Date(instant.getTime() + i * 600000), place))
      }))
      expect(series[1]).toEqual(series[0]); expect(series[2]).toEqual(series[0])
    }
  })

})
