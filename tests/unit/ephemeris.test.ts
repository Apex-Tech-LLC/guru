import { describe, expect, it } from 'vitest'
import { natalChart, point, signOf, sunSignFromMonthDay } from '../../src/engine/astro'

describe('ephemeris', () => {
  // 2000-01-01 12:00 UT (J2000): Sun about 280.4°, Moon about 223.3°.
  const chart = natalChart({ date: '2000-01-01', time: '12:00', utcOffset: 0, lat: 51.48, lon: 0, dateTier: 'verified', timeTier: 'verified' })

  it('puts the Sun where the almanac does', () => {
    const sun = point(chart, 'Sun')!
    expect(sun.lon).toBeGreaterThan(280.0)
    expect(sun.lon).toBeLessThan(280.8)
    expect(signOf(sun.lon).name).toBe('Capricorn')
  })

  it('puts the Moon where the almanac does', () => {
    const moon = point(chart, 'Moon')!
    expect(Math.abs(moon.lon - 223.3)).toBeLessThan(1)
    expect(signOf(moon.lon).name).toBe('Scorpio')
  })

  it('has a rising sign only when the birth time is known', () => {
    expect(chart.hasTime).toBe(true)
    expect(point(chart, 'Ascendant')).toBeDefined()
    const noTime = natalChart({ date: '2000-01-01', utcOffset: 0, dateTier: 'verified' })
    expect(noTime.hasTime).toBe(false)
    expect(point(noTime, 'Ascendant')).toBeUndefined()
  })

  it('works out a Sun sign from month and day', () => {
    expect(sunSignFromMonthDay(3, 14)).toBe('Pisces')
    expect(sunSignFromMonthDay(1, 8)).toBe('Capricorn')
    expect(sunSignFromMonthDay(7, 30)).toBe('Leo')
  })
})
