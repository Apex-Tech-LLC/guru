import { describe, expect, it } from 'vitest'
import { pick } from '../../src/content/pick'
import { OPENERS, OPENERS_FOR, MOVES, SKIPS, TOMORROW, type Line } from '../../src/content/day'
import { CAREFUL } from '../../src/content/windows'
import { TODAY_WITH } from '../../src/content/people'
import { OPENERS_BY_ELEMENT, PREP_DO, PREP_SKIP, MESSAGES, TIMING } from '../../src/content/prep'
import { TURNING, YEAR } from '../../src/content/turning'

const pools: Line[][] = [
  ...Object.values(OPENERS), ...Object.values(TOMORROW), ...Object.values(SKIPS), ...Object.values(CAREFUL),
  ...Object.values(OPENERS_FOR).flatMap((x) => Object.values(x)),
  ...Object.values(MOVES).flatMap((x) => [x.lean, x.ease]),
  ...[TODAY_WITH, OPENERS_BY_ELEMENT, PREP_DO, PREP_SKIP, MESSAGES, TIMING].flatMap((x) => Object.values(x).flatMap((y) => [y.work, y.personal])),
  ...Object.values(TURNING).map((x) => x.lines), ...Object.values(YEAR),
]

describe('the daily content shuffle', () => {
  it('uses every eligible line before repeating, across 120 days and every lap boundary', () => {
    for (const pool of pools) for (const when of ['any', 'work', 'home'] as const) {
      const eligible = pool.filter((x) => !x.when || x.when === 'any' || x.when === when)
      if (!eligible.length) continue
      const result = Array.from({ length: 120 }, (_, day) => pick(pool, 'one reader', day + 20454, { when }))
      for (const line of result) expect(!line.when || line.when === 'any' || line.when === when, line.id).toBe(true)
      // A sliding full lap also checks the boundary between consecutive laps.
      for (let day = 0; day <= result.length - eligible.length; day++) {
        expect(new Set(result.slice(day, day + eligible.length).map((x) => x.id)).size, `${pool[0].id} ${when} day ${day}`).toBe(eligible.length)
      }
    }
  })

  it('is deterministic by reader and day, independent of input order and call order', () => {
    const pool = OPENERS.strong
    const first = Array.from({ length: pool.length }, (_, n) => pick(pool, 'reader one', n).id)
    const second = Array.from({ length: pool.length }, (_, n) => pick([...pool].reverse(), 'reader two', n).id)
    expect(first).not.toEqual(second)
    for (let day = 119; day >= -12; day--) {
      expect(pick(pool, 'reader one', day).id).toBe(first[((day % pool.length) + pool.length) % pool.length])
      expect(pick([...pool].reverse(), 'reader one', day)).toEqual(pick(pool, 'reader one', day))
    }
  })

  it('keeps work and days off separate, and defaults to generic lines', () => {
    const pool: Line[] = [
      { id: 'shift', text: 'Check the next shift.', when: 'work' },
      { id: 'home', text: 'Sort the kitchen drawer.', when: 'home' },
      { id: 'any', text: 'Read the number back.', when: 'any' },
      { id: 'default', text: 'Check the address.' },
    ]
    for (const when of ['work', 'home', 'any', undefined] as const) {
      const seen = new Set(Array.from({ length: 120 }, (_, n) => pick(pool, 'reader', n, { when }).id))
      expect(seen).toEqual(new Set(when === 'work' ? ['shift', 'any', 'default'] : when === 'home' ? ['home', 'any', 'default'] : ['any', 'default']))
    }
  })

  it('avoids used lines until exhausted, then repeats the next line of the walk', () => {
    const pool = OPENERS.steady
    const original = structuredClone(pool)
    const used = new Set<string>()
    const chosen = pool.map(() => pick(pool, 'screen', 42, { used }))
    expect(new Set(chosen.map((x) => x.id)).size).toBe(pool.length)
    for (const line of chosen) expect(used.has(line.id)).toBe(true)
    expect(pick(pool, 'screen', 42, { used })).toEqual(pick(pool, 'screen', 42))
    expect(pool).toEqual(original)
    const anotherPool = [{ id: 'different-id', text: chosen[0].text }]
    expect(pick(anotherPool, 'screen', 42, { used })).toEqual(anotherPool[0])
  })

  it('walks Try another through the same lap without needing mutable state', () => {
    const pool = OPENERS.slow
    const selected = pool.map((_, skip) => pick(pool, 'try another', 20454, { skip }))
    expect(new Set(selected.map((x) => x.id)).size).toBe(pool.length)
    expect(pick(pool, 'try another', 20454, { skip: pool.length })).toEqual(selected[0])
    expect(pick(pool, 'try another', Number.MAX_SAFE_INTEGER, { skip: Number.MAX_SAFE_INTEGER })).toBeDefined()
  })

  it('falls back from an empty context and rejects only an empty pool or broken counter', () => {
    const used = new Set<string>(['kept'])
    expect(() => pick([], 'x', 0, { used })).toThrow(RangeError)
    for (const day of [NaN, Infinity, 1.5]) expect(() => pick(OPENERS.slow, 'x', day, { used })).toThrow(RangeError)
    for (const skip of [-1, 1.5, Infinity]) expect(() => pick(OPENERS.slow, 'x', 0, { skip, used })).toThrow(RangeError)
    expect(used).toEqual(new Set(['kept']))
    const workOnly: Line[] = [{ id: 'work-only', text: 'Read the handover.', when: 'work' }]
    expect(pick(workOnly, 'x', 0, { when: 'home', used })).toEqual(workOnly[0])
  })
})
