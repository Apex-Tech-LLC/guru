// Grouping and reminders for the People tab.
import type { Circle, Person } from '../types'
import { addDays, daysBetween, startOfDay } from './dates'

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
  let next = new Date(today.getFullYear(), md.m - 1, md.d)
  if (next < today) next = new Date(today.getFullYear() + 1, md.m - 1, md.d)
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
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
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
