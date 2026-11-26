import { describe, expect, it } from 'vitest'
import { TIER_LABEL, toTier, weakestTier } from '../../src/engine/tiers'
import { SOURCE_TIER, verifyMatch } from '../../src/engine/verify'

const NOW = new Date('2026-11-26T12:00:00Z')

describe('confidence tiers', () => {
  it('shows exactly three words', () => {
    expect(Object.values(TIER_LABEL)).toEqual(['Verified', 'Estimated', 'Not Public'])
  })

  it('maps raw confidence onto the three tiers, never guessing upward', () => {
    expect(toTier('verified')).toBe('verified')
    expect(toTier('Confirmed')).toBe('verified')
    expect(toTier('estimated')).toBe('estimated')
    expect(toTier('Approximate')).toBe('estimated')
    expect(toTier('not public')).toBe('not_public')
    expect(toTier('')).toBe('not_public')
    expect(toTier(undefined)).toBe('not_public')
    expect(toTier('who knows')).toBe('not_public')
  })

  it('takes the weakest link', () => {
    expect(weakestTier('verified', 'estimated')).toBe('estimated')
    expect(weakestTier('verified', 'not_public', 'estimated')).toBe('not_public')
    expect(weakestTier('verified')).toBe('verified')
  })

  it('caps each fact by where it came from', () => {
    expect(SOURCE_TIER.self).toBe('verified')
    expect(SOURCE_TIER.record).toBe('verified')
    expect(SOURCE_TIER.public).toBe('estimated')
    expect(SOURCE_TIER.guess).toBe('not_public')
    const r = verifyMatch({ name: 'Ana', role: 'friend', date: '1990-05-01', source: 'public' }, NOW)
    expect(r.dateTier).toBe('estimated')
  })

  it('never marks a month and day without a year as Verified', () => {
    const r = verifyMatch({ name: 'Ana', role: 'friend', monthDay: '05-01', source: 'self' }, NOW)
    expect(r.dateTier).toBe('estimated')
  })

  it('flags a future year and a too-young work contact', () => {
    expect(verifyMatch({ name: 'A', role: 'friend', date: '2030-01-01', source: 'self' }, NOW).issues.length).toBeGreaterThan(0)
    const young = verifyMatch({ name: 'A', role: 'boss', date: '2015-01-01', source: 'self' }, NOW)
    expect(young.issues.length).toBeGreaterThan(0)
    expect(young.dateTier).toBe('estimated')
  })

  it('needs a city before a birth time counts as Verified', () => {
    const r = verifyMatch({ name: 'A', role: 'friend', date: '1990-01-01', time: '08:00', source: 'self' }, NOW)
    expect(r.timeTier).not.toBe('verified')
  })
})
