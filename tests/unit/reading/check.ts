import { expect } from 'vitest'
import type { AppData, BirthData } from '../../../src/types'

export const BANNED = /\b(energ(?:y|ies)|vibes?|universe|cosmic|align|journey|embrace|navigate|unlock|harness|manifest|elevate|empower|tapestry|delve|destiny|fate|doom|curse|consider|ballpark|bandwidth|asks|pitch)\b|lean into|hold space|show up as|remember that|perfect time to|now is the time|trust the process|bad luck|bring receipts|big swing|low.hanging|circle back|touch base|move the needle|on the same page|double down|bite the bullet|piece of cake|sit still|walk around|[!—]/i
export const ASTROLOGY = /\b(planets?|signs?|houses?|aspects?|transits?|retrograde|chart|ruler|Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto|Ascendant|Midheaven|Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)\b/i

/** Check finished visible copy, not raw dates, IDs, data fields or optional nulls. */
export function checkText(text: string, astro = false): void {
  expect(text.trim(), 'a visible text field is not empty').not.toBe('')
  expect(text).not.toMatch(BANNED)
  expect(text, 'Keep am and pm with their number').not.toMatch(/\d (?:am|pm)\b/i)
  expect(text).not.toMatch(/undefined|NaN|\bnull\b|\{[^}]+\}| {2}|\.\.|\b1 (days|meetings|times|hours)\b|\b(am|pm) \2\b/i)
  // "On Today" is the screen.
  expect(text).not.toMatch(/\bon today\b/)
  if (!astro) expect(text).not.toMatch(ASTROLOGY)
}

export function sampleData(birth?: BirthData): AppData {
  return { version: 2, rev: 0, dates: [], profile: { name: 'Sam', birth: birth ?? { date: '1988-07-20', dateTier: 'verified', time: '07:15', timeTier: 'verified', placeTier: 'verified', place: { name: 'Hồ Chí Minh City', lat: 10.82, lon: 106.63, tz: 'Asia/Ho_Chi_Minh' } } },
    settings: { clock: '12', waking: [7, 22], workdays: [1, 2, 3, 4, 5], workHours: [9, 17], lunar: true, calendarApp: 'ask', remindBefore: 30, morning: { on: false, kinds: [] }, seen: {}, readingStyle: 'plain', tradition: 'western' },
    people: [], meetings: [], goals: [], reviews: [], pulses: [], inbox: [], chat: [], notes: [], reminders: [] }
}
