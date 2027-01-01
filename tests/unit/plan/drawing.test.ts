import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Turnings } from '../../../src/screens/plan/helpers'
import type { Turning } from '../../../src/reading/plan'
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

it('keeps both dated events when their advice repeats', () => {
  const rows: Turning[] = [14, 21].map((day) => ({
    id: `event-${day}`,
    kind: 'peak',
    at: new Date(2027, 2, day),
    date: `2027-03-${day}`,
    key: 'sun',
    numeral: day,
    title: `An opening on ${day} March`,
    text: 'Make one choice you can keep.',
    sky: null,
  }))
  const html = renderToStaticMarkup(createElement(Turnings, { rows }))
  expect(html).toContain('An opening on 14 March')
  expect(html).toContain('An opening on 21 March')
  expect(html.match(/Make one choice you can keep\./g)).toHaveLength(1)
})
