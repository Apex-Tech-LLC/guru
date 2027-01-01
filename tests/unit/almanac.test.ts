import { describe, expect, it } from 'vitest'
import { almanac } from '../../src/engine/almanac'
import { parseIsoDate } from '../../src/engine/dates'
import reference from '../fixtures/leaf/almanac.json'

describe('the Vietnamese calendar on the leaf', () => {
  it('matches published day names, lunar dates and lucky hours across all six branch pairs', () => {
    // Việt Lịch daily almanacs, accessed 2026-12-31:
    // https://vietlich.com/am-lich/2026-01-01/ through /2026-01-07/.
    // Independent confirmation: https://lichngaylanh.vn/lich-am/ngay-1-thang-1-nam-2026
    for (const row of reference) {
      const result = almanac(parseIsoDate(row.date))
      expect(result.dayName, `https://vietlich.com/am-lich/${row.date}/`).toBe(row.day)
      expect(result.lunar).toEqual({ day: row.lunar, month: 11, year: 2025, leap: false })
      expect(result.lucky.map(h => h.name)).toEqual(row.lucky)
      expect(result.yearName).toBe('Ất Tỵ')
      expect(result.label).toBe(`${row.lunar} tháng 11`)
      expect(result.lucky.every(h => (h.to - h.from + 24) % 24 === 2)).toBe(true)
    }
    expect(almanac(parseIsoDate('2000-01-01')).dayName).toBe('Mậu Ngọ')
    expect(almanac(parseIsoDate('2026-01-02')).lucky[0]).toEqual({ name: 'Tý', from: 23, to: 1 })
    expect(almanac(parseIsoDate('2027-02-06')).lunar).toEqual({ day: 1, month: 1, year: 2027, leap: false })
  })
})
