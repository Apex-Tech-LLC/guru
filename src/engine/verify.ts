// Verify Match: fixed rules that decide how sure GURU can be about a
// person's birth details before they are saved. No guessing, no AI.
import type { Fact, Place, Role, Tier } from '../types'
import { personSigns } from './synastry'
import { ageOn, fullDate, monthName } from './dates'
import { WORK_ROLES } from './framing'

export type SourceKind = 'self' | 'record' | 'calendar' | 'public' | 'friend' | 'guess'

export const SOURCE_LABEL: Record<SourceKind, string> = {
  self: 'They told me or shared it',
  record: 'A birth record or document',
  calendar: 'A team or shared calendar',
  public: 'A public profile',
  friend: 'A friend or family member',
  guess: 'My best guess',
}

/** Rule 1: the source sets the best tier any fact can reach. */
export const SOURCE_TIER: Record<SourceKind, Tier> = {
  self: 'verified',
  record: 'verified',
  calendar: 'estimated',
  public: 'estimated',
  friend: 'estimated',
  guess: 'not_public',
}

export interface VerifyInput {
  name: string
  role: Role
  /** Full date YYYY-MM-DD, or empty. */
  date?: string
  /** MM-DD when the year is unknown. */
  monthDay?: string
  time?: string
  place?: Place
  source: SourceKind
}

export interface VerifyResult {
  verdict: 'match' | 'check' | 'not-enough'
  title: string
  facts: Fact[]
  issues: string[]
  /** What will be saved. */
  dateTier: Tier
  timeTier: Tier
  placeTier: Tier
}

export function verifyMatch(v: VerifyInput, now = new Date()): VerifyResult {
  const issues: string[] = []
  const best = SOURCE_TIER[v.source]
  const facts: Fact[] = []
  let dateTier: Tier = 'not_public'
  let timeTier: Tier = 'not_public'
  let placeTier: Tier = 'not_public'
  let dateOk = false

  if (v.date) {
    const y = Number(v.date.slice(0, 4))
    // Rule 2: the year must be possible.
    if (!(y >= 1900 && v.date <= now.toISOString().slice(0, 10))) {
      issues.push('That date is in the future or before 1900. Check the year.')
    } else {
      dateOk = true
      dateTier = best
      // Rule 3: an adult at work should be at least 16.
      if (WORK_ROLES.includes(v.role) && ageOn(v.date, now) < 16) {
        issues.push('That makes them very young for a work contact. Check the year.')
        dateTier = 'estimated'
      }
    }
  } else if (v.monthDay) {
    // Rule 4: a birthday without a year can never be Verified.
    dateTier = best === 'verified' ? 'estimated' : best
  }

  if (v.time) {
    // Rule 5: a birth time is only usable with the city it happened in.
    if (!v.place) issues.push('A birth time needs the birth city to be used. Add the city, or leave the time out.')
    else timeTier = best
  }
  if (v.place) placeTier = best

  if (v.date && dateOk) {
    try {
      const signs = personSigns({ birth: { date: v.date, dateTier, time: v.place ? v.time : undefined, timeTier, place: v.place, placeTier } } as Parameters<typeof personSigns>[0])
      facts.push({ label: 'Birthday', value: fullDate(v.date), tier: dateTier })
      facts.push(signs.sun ? { label: 'Sun sign', value: signs.sun.sign.name, tier: signs.sun.tier } : { label: 'Sun sign', value: 'Needs the birth time and city', tier: 'not_public' })
      facts.push(signs.moon ? { label: 'Moon sign', value: signs.moon.sign.name, tier: signs.moon.tier } : { label: 'Moon sign', value: 'Needs the birth time and city', tier: 'not_public' })
      facts.push(
        signs.rising
          ? { label: 'Rising sign', value: signs.rising.sign.name, tier: signs.rising.tier }
          : { label: 'Rising sign', value: 'Needs their birth time', tier: 'not_public' },
      )
    } catch {
      issues.push('GURU could not read that date.')
    }
  } else if (v.monthDay) {
    const [m, d] = v.monthDay.split('-').map(Number)
    facts.push({ label: 'Birthday', value: `${d} ${monthName(m - 1)}`, tier: dateTier })
    const sun = personSigns({ birth: { monthDay: v.monthDay, dateTier } } as Parameters<typeof personSigns>[0]).sun
    facts.push(sun ? { label: 'Sun sign', value: sun.sign.name, tier: sun.tier } : { label: 'Sun sign', value: 'Needs the birth year', tier: 'not_public' })
    facts.push({ label: 'Moon sign', value: 'Needs the birth year', tier: 'not_public' })
    facts.push({ label: 'Rising sign', value: 'Needs their birth time', tier: 'not_public' })
  }
  if (v.place) facts.push({ label: 'Birth place', value: v.place.name, tier: placeTier })

  const hasAny = facts.length > 0 && dateTier !== 'not_public'
  const verdict: VerifyResult['verdict'] = !hasAny ? 'not-enough' : issues.length || dateTier !== 'verified' ? 'check' : 'match'
  const first = v.name.trim().split(/\s+/)[0] || 'this person'
  const title =
    verdict === 'match'
      ? `Details for ${first} check out`
      : verdict === 'check'
        ? `Save ${first} with care`
        : `Not enough to read ${first} yet`
  if (verdict === 'not-enough' && !issues.length)
    issues.push(v.source === 'guess' ? 'A guess is not shown as fact. Ask them, or find a record.' : 'Add a birthday to see their signs.')
  return { verdict, title, facts, issues, dateTier, timeTier, placeTier }
}
