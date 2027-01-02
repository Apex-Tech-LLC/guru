import { describe, expect, it } from 'vitest'
import { natalChart } from '../../src/engine/astro'
import { daysBetween, parseIsoDate } from '../../src/engine/dates'
import { moonPhase } from '../../src/engine/sky'
import { dayIndex } from '../../src/engine/day'
import { dayTide } from '../../src/engine/tide'
import { findDates, type Purpose } from '../../src/engine/finddate'
import { losAngeles, sampleChart } from '../fixtures/leaf/chart'

describe('finding dates for a real purpose', () => {
  it('puts days with a usable activity time ahead of higher-scoring unavailable days', () => {
    for (const selected of [[8, 10, 12], [9, 11, 13]]) {
      const picks = findDates({ chart: sampleChart(), from: new Date(2027, 0, 7), days: 10,
        available: day => selected.includes(day.getDate()) })
      expect(picks.map(p => parseIsoDate(p.date).getDate()).sort((a, b) => a - b)).toEqual(selected)
    }
  })
  it('returns spaced, eligible picks with reasons drawn from their own contributions', () => {
    const chart = sampleChart()
    const targets: Record<Purpose, string[]> = { ask: ['Jupiter', 'Venus', 'Sun'], 'hard-talk': ['Mercury', 'Saturn'], 'first-meeting': ['Venus', 'Ascendant'],
      sign: ['Mercury', 'Saturn', 'Jupiter'], launch: ['Sun', 'Midheaven', 'Jupiter'], travel: ['Mercury', 'Jupiter'], together: ['Venus', 'Moon'], start: ['Mars', 'Sun'], finish: ['Saturn'] }
    for (const purpose of ['ask', 'hard-talk', 'first-meeting', 'sign', 'launch', 'travel', 'together', 'start', 'finish'] as Purpose[]) {
      const picks = findDates({ chart, place: losAngeles, purpose, from: new Date(2027, 0, 1), days: 30, weekdays: [1, 2, 3, 4, 5] })
      expect(picks, purpose).toHaveLength(3)
      for (const pick of picks) {
        expect([1, 2, 3, 4, 5]).toContain(parseIsoDate(pick.date).getDay())
        expect(pick.reasons.length).toBeGreaterThan(0)
        expect(pick.reasons.length).toBeLessThanOrEqual(3)
        expect(typeof pick.retrograde).toBe('boolean')
        expect(pick.fit).toBeGreaterThanOrEqual(pick.index.score - 20)
        for (const other of picks.filter(p => p !== pick)) expect(Math.abs(daysBetween(parseIsoDate(pick.date), parseIsoDate(other.date)))).toBeGreaterThanOrEqual(2)
        const actual = new Map<string, number>([['Day', pick.index.score - 50]])
        for (const part of pick.index.parts) if (part.value > 0 && part.aspect !== 'retrograde') {
          const body = targets[purpose].includes(part.to) ? part.to : targets[purpose].includes(part.from) ? part.from : null
          if (body) actual.set(body, (actual.get(body) ?? 0) + part.value)
        }
        if (purpose === 'start' || purpose === 'finish') {
          const phase = moonPhase(parseIsoDate(pick.date))
          if (purpose === 'start' ? phase.waxing : !phase.waxing) actual.set('Phase', 8)
        }
        expect(pick.retrograde).toBe(pick.index.parts.some(p => p.from === 'Mercury' && p.aspect === 'retrograde'))
        const penalty = pick.retrograde && ['sign', 'launch', 'travel'].includes(purpose) ? purpose === 'sign' ? 20 : 12 : 0
        expect(pick.fit).toBeCloseTo(50 + [...actual.values()].reduce((sum, v) => sum + v, 0) - penalty)
        for (const reason of pick.reasons) {
          expect(reason.value).toBeCloseTo(actual.get(reason.body)!)
          expect(Number.isFinite(reason.value)).toBe(true)
          if (reason.body === 'Day') expect(reason.value).toBe(pick.index.score - 50)
          else if (reason.body === 'Phase') expect(reason.value).toBe(8)
          else expect(pick.index.parts.some(p => p.to === reason.body || p.from === reason.body)).toBe(true)
        }
      }
    }
    const retro = findDates({ chart, purpose: 'sign', from: new Date(2027, 1, 15), days: 1 })[0]
    expect(retro.retrograde).toBe(true)
    const relevant = retro.index.parts.filter(p => p.value > 0 && (targets.sign.includes(p.to) || targets.sign.includes(p.from))).reduce((sum, p) => sum + p.value, 0)
    expect(retro.fit).toBeCloseTo(retro.index.score + relevant - 20)
    const other = natalChart({ date: '1975-01-11', utcOffset: 0 })
    const input = { chart, place: null, purpose: 'together' as const, from: new Date(2027, 1, 1), days: 14 }
    const together = findDates({ ...input, person: { chart: other } })
    expect(together.map(p => p.fit)).not.toEqual(findDates(input).map(p => p.fit))
    for (const pick of together) {
      const baseline = findDates({ ...input, from: parseIsoDate(pick.date), days: 1, count: 1 })[0]
      expect(pick.fit - baseline.fit).toBeCloseTo(dayIndex(other, parseIsoDate(pick.date)).score - 50)
    }
    expect(findDates({ ...input, count: 0 })).toEqual([])
  })
  it('fills a tight range even with equal reasons and honours every window boundary', () => {
    const empty = { ...sampleChart(), points: [] }
    const picks = findDates({ chart: empty, purpose: 'ask', from: new Date(2027, 0, 1), days: 5, count: 3 })
    expect(picks.map(p => p.date).sort()).toEqual(['2027-01-01', '2027-01-03', '2027-01-05'])
    expect(picks[0].reasons).toEqual(picks[1].reasons)
    const input = { chart: sampleChart(), place: losAngeles, purpose: 'ask' as const, from: new Date(2027, 0, 1), days: 30,
      hours: [8, 20] as [number, number], workHours: [10, 16] as [number, number], workdays: [0, 6], within: [9, 17] as [number, number] }
    const scheduled = findDates(input)
    for (const pick of scheduled) {
      const tide = dayTide(input.chart, parseIsoDate(pick.date), losAngeles, { from: 8, to: 20, workHours: [10, 16], workdays: [0, 6] })
      const expected = tide.good.find(w => w.start.getHours() + w.start.getMinutes() / 60 >= 9 && w.end.getHours() + w.end.getMinutes() / 60 <= 17) ?? null
      expect(pick.window).toEqual(expected)
    }
    expect(scheduled.some(p => p.window)).toBe(true)
    for (const pick of scheduled) if (pick.window) {
      const w = pick.window, start = w.start.getHours() + w.start.getMinutes() / 60, end = w.end.getHours() + w.end.getMinutes() / 60
      expect(start).toBeGreaterThanOrEqual(9); expect(end).toBeLessThanOrEqual(17)
      expect(w.slot).toBe(start < 10 ? 'morning' : start >= 16 ? 'evening' : [0, 6].includes(w.start.getDay()) ? 'work' : 'home')
    }
    expect(findDates({ ...input, within: [0, 1] }).every(p => p.window === null)).toBe(true)
  })

})

it.each([[7, 1], [22, 6], [9, 17]] as [number, number][])('finds a usable date within clock hours %s to %s', (fromHour, toHour) => {
  const hours: [number, number] = [fromHour, toHour], chart = sampleChart()
  const picks = findDates({ chart, place: losAngeles, purpose: 'ask', from: new Date(2027, 0, 1), days: 60, count: 20, hours, within: hours })
  expect(picks.some(p => p.window)).toBe(true)
  for (const pick of picks) {
    const day = parseIsoDate(pick.date), tide = dayTide(chart, day, losAngeles, { from: fromHour, to: toHour })
    expect(pick.window).toEqual(tide.good[0] ?? null)
    if (pick.window) {
      const beginning = new Date(day); beginning.setHours(fromHour)
      const ending = new Date(day); ending.setHours(toHour < fromHour ? toHour + 24 : toHour)
      expect(pick.window.start >= beginning && pick.window.end <= ending).toBe(true)
    }
  }
})
