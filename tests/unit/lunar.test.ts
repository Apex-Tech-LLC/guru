import { describe, expect, it } from 'vitest'
import { canChiYear, leapMonthOf, lunarToSolar, solarToLunar, vietnamClockNote } from '../../src/engine/lunar'

describe('Lunar ↔ Western', () => {
  it('finds the lunar new year for known years', () => {
    expect(solarToLunar(10, 2, 2024)).toEqual({ day: 1, month: 1, year: 2024, leap: false })
    expect(solarToLunar(29, 1, 2025)).toEqual({ day: 1, month: 1, year: 2025, leap: false })
    expect(solarToLunar(11, 2, 1975)).toEqual({ day: 1, month: 1, year: 1975, leap: false })
  })

  it('converts lunar dates back to Western dates', () => {
    expect(lunarToSolar(1, 1, 2024, false)).toEqual({ day: 10, month: 2, year: 2024 })
    expect(lunarToSolar(15, 8, 2024, false)).toEqual({ day: 17, month: 9, year: 2024 })
  })

  it('handles leap months', () => {
    expect(leapMonthOf(2023)).toBe(2)
    const s = lunarToSolar(1, 2, 2023, true)!
    expect(solarToLunar(s.day, s.month, s.year)).toEqual({ day: 1, month: 2, year: 2023, leap: true })
    expect(lunarToSolar(1, 5, 2024, true)).toBeNull()
  })

  it('round-trips every day of a year', () => {
    for (let i = 0; i < 366; i++) {
      const d = new Date(Date.UTC(1972, 0, 1 + i))
      const l = solarToLunar(d.getUTCDate(), d.getUTCMonth() + 1, d.getUTCFullYear())
      expect(lunarToSolar(l.day, l.month, l.year, l.leap)).toEqual({ day: d.getUTCDate(), month: d.getUTCMonth() + 1, year: d.getUTCFullYear() })
    }
  })

  it('names the year', () => {
    expect(canChiYear(2024)).toBe('Giáp Thìn')
    expect(canChiYear(1975)).toBe('Ất Mão')
  })

  it('knows South Vietnam ran on UTC+8 from 1960 to mid-1975', () => {
    expect(vietnamClockNote('1970-05-01', 'south').offset).toBe(8)
    expect(vietnamClockNote('1975-06-12', 'south').offset).toBe(8)
    expect(vietnamClockNote('1975-06-14', 'south').offset).toBe(7)
    expect(vietnamClockNote('1959-12-31', 'south').offset).toBe(7)
    expect(vietnamClockNote('1970-05-01', 'north').offset).toBe(7)
  })
})
