import { describe, expect, it } from 'vitest'
import { swell, yearCurve } from '../../../src/screens/plan/drawing'
const numbers = (path: string) =>
  (path.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
describe('curves at their real width', () => {
  it('keeps a flat year and 53 weeks within 280 pixels, with finite coordinates', () => {
    for (const weeks of [
      [],
      Array.from({ length: 53 }, () => ({ level: 50 })),
      Array.from({ length: 53 }, (_, i) => ({ level: 30 + Math.sin(i) * 25 })),
    ]) {
      const path = yearCurve(weeks, 280, 366)
      expect(path).not.toMatch(/NaN|Infinity/)
      const coords = numbers(path)
      expect(coords.every((v, i) => v >= 0 && v <= (i % 2 ? 132 : 280))).toBe(
        true,
      )
    }
  })
  it('clips a swell crossing each end of a year, including the value at the edge', () => {
    const from = +new Date(2027, 0, 1),
      to = +new Date(2028, 0, 1),
      day = 86400000
    for (const curve of [
      [
        { t: from - day, v: 0 },
        { t: from + day, v: 1 },
      ],
      [
        { t: to - day, v: 1 },
        { t: to + day, v: 0 },
      ],
      [
        { t: from - day, v: 1 },
        { t: to + day, v: 1 },
      ],
    ]) {
      const { area, crest } = swell(curve, 280, from, to)
      expect(area).not.toMatch(/NaN|Infinity/)
      expect(crest).not.toMatch(/NaN|Infinity/)
      expect(area).not.toBe('')
      expect(
        numbers(area).every((v, i) => v >= 0 && v <= (i % 2 ? 38 : 280)),
      ).toBe(true)
    }
  })
})
