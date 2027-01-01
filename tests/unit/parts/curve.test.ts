import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { AppData } from '../../../src/types'
import { dayReading } from '../../../src/reading/day'
import { Tide } from '../../../src/parts/Tide'
import {
  curveDay,
  curveSVG,
  curveSpan,
  wallMinute,
  windowAt,
  readingMinute,
  type CurveDay,
  type CurveOptions,
} from '../../../src/parts/curve'
import { data, dayAt } from '../../../src/kit/data'
const lib = readFileSync(new URL('../../../docs/leaf/prototype/lib.js', import.meta.url), 'utf8')
const prototype = runInNewContext(`${lib}\ntide`) as (day: CurveDay, opts: CurveOptions) => string
const normalize = (svg: string) =>
  svg
    .replace(/t\d+([hgp f])/g, 'tide$1')
    .replace(/\s+/g, ' ')
    .trim()
describe('reading the curve of the day', () => {
  for (const date of ['2027-01-07', '2027-01-08', '2027-01-09', '2027-01-17', '2027-01-21'])
    for (const W of [320, 390, 456])
      for (const now of [null, 848])
        it(`${date} at ${W}, now ${now}`, () => {
          const adapted = dayAt(date),
            day = curveDay(adapted.tide, adapted.windows, adapted.meetings)
          expect(day.pts).toEqual(data.days[date].pts)
          expect(normalize(curveSVG(day, { W, now }))).toBe(normalize(prototype(day, { W, now })))
        })
  for (const variant of ['flat', 'no windows', 'edge'] as const)
    it(variant, () => {
      const day: CurveDay = {
        from: 420,
        to: 1320,
        pts: Array.from({ length: 91 }, (_, i) => [
          420 + i * 10,
          variant === 'flat' ? 50 : 50 + Math.sin(i / 5) * 20,
        ]),
        windows: variant === 'no windows' ? [] : [{ a: 420, b: 480, kind: 'best' }],
      }
      expect(normalize(curveSVG(day))).toBe(normalize(prototype(day, {})))
      expect(curveSVG(day)).not.toMatch(/NaN|Infinity/)
    })
  for (const [date, from, to] of [
    ['2027-03-14', '2027-03-14T00:00:00-08:00', '2027-03-15T00:00:00-07:00'],
    ['2027-11-07', '2027-11-07T00:00:00-07:00', '2027-11-08T00:00:00-08:00'],
  ] as const)
    it(`wall clock axis across ${date}`, () => {
      const f = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Los_Angeles',
        hourCycle: 'h23',
        hour: '2-digit',
        minute: '2-digit',
      })
      const points = []
      for (let t = +new Date(from); t <= +new Date(to); t += 600000) {
        const parts = f.formatToParts(new Date(t))
        const m =
          t === +new Date(to)
            ? 1440
            : +parts.find((p) => p.type === 'hour')!.value * 60 +
              +parts.find((p) => p.type === 'minute')!.value
        points.push({ t, m, level: 50 })
      }
      const day = curveDay(
        { date, from: 0, to: 24, points, mean: 50, good: [], careful: [], sun: null, sharp: true },
        [],
      )
      expect(day.pts.map((p) => p[0])).toEqual(points.map((p) => p.m))
      const svg = curveSVG(day, { W: 456 })
      expect(svg).toContain('M0.0')
      expect(svg).toContain('L456.0')
      expect(svg).not.toMatch(/NaN|Infinity/)
      expect(points.length).toBe(date.includes('03-14') ? 139 : 151)
    })
  it('keeps finger and key readings on ten minutes and within the day', () => {
    for (let m = 0; m < 1500; m++) {
      const n = readingMinute(m, 420, 1320)
      expect(n % 10).toBe(0)
      expect(n).toBeGreaterThanOrEqual(420)
      expect(n).toBeLessThanOrEqual(1320)
    }
  })
  it('uses the chosen clock in axis labels and window descriptions', () => {
    const day = dayAt('2027-01-07')
    const twelve = renderToStaticMarkup(createElement(Tide, { ...day, clock: '12' }))
    const twentyFour = renderToStaticMarkup(createElement(Tide, { ...day, clock: '24' }))
    expect(twelve).toContain('>9 am</text>')
    expect(twelve).toContain('3\u00a0to\u00a04:20')
    expect(twentyFour).toContain('>09:00</text>')
    expect(twentyFour).toContain('15:00\u00a0to\u00a016:20')
    expect(twentyFour).not.toMatch(/\b(am|pm)\b/)
  })
  it('draws real late windows through midnight and clips meetings and slots to the day', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    try {
      const user = JSON.parse(
        readFileSync(new URL('../../../docs/leaf/prototype/user.json', import.meta.url), 'utf8'),
      ) as AppData
      user.settings.waking = [7, 24]
      for (const date of [2, 16, 18, 23]) {
        const day = new Date(2027, 0, date, 12)
        const read = dayReading(user, day, new Date(2027, 0, 1, 12))
        const tide = read.tide!
        const last = read.windows.find((w) => w.end.getDate() !== day.getDate())!
        expect(last, `midnight window on January ${date}`).toBeDefined()
        const drawn = curveDay(tide, read.windows, [
          { start: new Date(2027, 0, date - 1, 23), end: new Date(2027, 0, date, 8) },
          { start: new Date(2027, 0, date, 23), end: new Date(2027, 0, date + 1, 2) },
        ])
        expect(drawn.windows.find((w) => w.b === 1440)!.a).toBeLessThan(1440)
        expect(drawn.meetings).toEqual([
          { a: 420, b: 480 },
          { a: 1380, b: 1440 },
        ])
        expect(
          curveSpan(tide, new Date(2027, 0, date, 23), new Date(2027, 0, date + 1, 1)),
        ).toEqual({ a: 1380, b: 1440 })
        expect(wallMinute(last.end, tide.date)).toBe(1440)
        expect(windowAt(tide, read.windows, 1430)).toBe(last)
        expect(curveSVG(drawn)).not.toMatch(/NaN|Infinity/)
      }
      for (const [month, date] of [
        [2, 14],
        [10, 7],
      ]) {
        const iso = `2027-${String(month + 1).padStart(2, '0')}-${date.toString().padStart(2, '0')}`
        expect(wallMinute(new Date(2027, month, date + 1), iso)).toBe(1440)
        expect(wallMinute(new Date(2027, month, date - 1, 23), iso)).toBe(-60)
        expect(wallMinute(new Date(2027, month, date, 3), iso)).toBe(180)
      }
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
