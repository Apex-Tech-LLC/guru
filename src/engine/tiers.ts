import type { Tier } from '../types'

/** The only three words the app ever shows for how sure it is. */
export const TIER_LABEL: Record<Tier, string> = {
  verified: 'Verified',
  estimated: 'Estimated',
  not_public: 'Not Public',
}

/** CSS class for the badge colour. */
export const TIER_CLASS: Record<Tier, string> = {
  verified: 'ok',
  estimated: 'est',
  not_public: 'np',
}

/**
 * Maps whatever the data said about its own confidence onto the three tiers.
 * Anything unknown, empty or unrecognised is Not Public, never a guess.
 */
export function toTier(raw: unknown): Tier {
  if (typeof raw !== 'string') return 'not_public'
  const v = raw.trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (['verified', 'confirmed', 'exact', 'certificate', 'record', 'known'].includes(v)) return 'verified'
  if (['estimated', 'estimate', 'approx', 'approximate', 'window', 'rectified', 'guess', 'about'].includes(v))
    return 'estimated'
  return 'not_public'
}

export function tierLabel(raw: unknown): string {
  return TIER_LABEL[toTier(raw)]
}

/** Lowest tier of several facts (a chain is only as sure as its weakest link). */
export function weakestTier(...tiers: Tier[]): Tier {
  if (tiers.includes('not_public')) return 'not_public'
  if (tiers.includes('estimated')) return 'estimated'
  return 'verified'
}

/**
 * The contract's numeric birth-data tier: 0 nothing, 1 month and day,
 * 2 full date, 3 date plus time and place.
 */
export function birthDataTier(b?: { date?: string; monthDay?: string; time?: string; place?: unknown }): 0 | 1 | 2 | 3 {
  if (!b) return 0
  if (b.date && b.time && b.place) return 3
  if (b.date) return 2
  if (b.monthDay) return 1
  return 0
}
