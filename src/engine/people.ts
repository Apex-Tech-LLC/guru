// Grouping and reminders for the People tab.
import type { AppData, Circle, Person } from '../types'
import { isoDate, addDays, daysBetween, startOfDay } from './dates'

export const CIRCLE_LABEL: Record<Circle, string> = {
  inner: 'Inner Circle',
  active: 'Active Orbit',
  everyone: 'Everyone Else',
}

/** Days without contact before someone counts as going cold. */
const COLD_AFTER: Record<Circle, number> = { inner: 21, active: 30, everyone: 90 }

export function isGoingCold(p: Person, now = new Date()): boolean {
  if (!p.lastContact) return false
  return daysBetween(new Date(p.lastContact), now) >= COLD_AFTER[p.circle]
}

export function daysSinceContact(p: Person, now = new Date()): number | null {
  return p.lastContact ? daysBetween(new Date(p.lastContact), now) : null
}

/** Month and day of a birthday, from a full date or a month-day. */
export function birthMonthDay(p: Person): { m: number; d: number } | null {
  const md = p.birth?.date ? p.birth.date.slice(5) : p.birth?.monthDay
  if (!md) return null
  const [m, d] = md.split('-').map(Number)
  return m && d ? { m, d } : null
}

/** Days until the next birthday (0 = today), or null when unknown. */
export function daysToBirthday(p: Person, now = new Date()): number | null {
  const md = birthMonthDay(p)
  if (!md) return null
  const today = startOfDay(now)
  let next = birthdayInYear(today.getFullYear(), md.m, md.d)
  if (next < today) next = birthdayInYear(today.getFullYear() + 1, md.m, md.d)
  return daysBetween(today, next)
}

export function hasUpcomingBirthday(p: Person, now = new Date(), within = 14): boolean {
  const n = daysToBirthday(p, now)
  return n !== null && n <= within
}

export function groupPeople(people: Person[]): Record<Circle, Person[]> {
  const out: Record<Circle, Person[]> = { inner: [], active: [], everyone: [] }
  for (const p of [...people].sort((a, b) => a.name.localeCompare(b.name))) out[p.circle].push(p)
  return out
}

export function initials(name: string): string {
  const parts = name.normalize('NFC').trim().split(/\s+/).filter(Boolean)
  if (parts.length > 1 && /^(?:dr|mr|mrs|ms|miss|mx|prof|professor|sir|madam)\.?$/i.test(parts[0].normalize('NFD').replace(/\p{M}/gu, ''))) parts.shift()
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  const first = (word: string) => segmenter.segment(word)[Symbol.iterator]().next().value?.segment ?? '?'
  return (first(parts[0] ?? '') + (parts.length > 1 ? first(parts[parts.length - 1]) : '')).toUpperCase()
}

export function birthdayWhen(n: number): string {
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  return `in ${n} days`
}

export function nextBirthdayDate(p: Person, now = new Date()): Date | null {
  const n = daysToBirthday(p, now)
  return n === null ? null : addDays(startOfDay(now), n)
}

function birthdayInYear(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, Math.min(day, new Date(year, month, 0).getDate()))
}
export interface PersonNeed { person: Person; reason: 'meeting' | 'follow-up' | 'birthday' | 'cold' | null }
/** Every person, ordered by the most immediate reason to reach them. */
export function whoNeedsYou(data: AppData, now = new Date()): PersonNeed[] {
  const today = isoDate(now)
  const reason = (p: Person): PersonNeed['reason'] => {
    if (data.meetings.some(m => !m.cancelled && !m.outcome && !m.debriefAt && m.attendeeIds.includes(p.id) && isoDate(new Date(m.start)) === today)) return 'meeting'
    if (p.followUps.some(f => !f.doneAt && f.due && f.due < today)) return 'follow-up'
    if (hasUpcomingBirthday(p, now, 14)) return 'birthday'
    if (isGoingCold(p, now)) return 'cold'
    return null
  }
  const order = { meeting: 0, 'follow-up': 1, birthday: 2, cold: 3, none: 4 }
  return data.people.map(person => ({ person, reason: reason(person) })).sort((a,b) => order[a.reason ?? 'none'] - order[b.reason ?? 'none'] || a.person.name.localeCompare(b.person.name))
}
