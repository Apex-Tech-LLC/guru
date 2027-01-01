import { addDays, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import type { Horizon } from '../../types'

export function weekOf(day: Date, weekStart: number): Date {
  return addDays(startOfDay(day), -(day.getDay() - weekStart + 7) % 7)
}
export function spanDate(
  span: Horizon,
  at: string | null,
  now: Date,
  weekStart: number,
): Date {
  const day = at ? parseIsoDate(at) : new Date(now)
  return span === 'week'
    ? weekOf(day, weekStart)
    : span === 'month'
      ? new Date(day.getFullYear(), day.getMonth(), 1)
      : span === 'year'
        ? new Date(day.getFullYear(), 0, 1)
        : startOfDay(now)
}
export function spanAddress(
  span: Horizon,
  day: Date,
  now: Date,
  weekStart: number,
): string | null {
  if (span === 'life') return null
  const value = (d: Date) =>
    span === 'week'
      ? isoDate(weekOf(d, weekStart))
      : isoDate(d).slice(0, span === 'month' ? 7 : 4)
  return value(day) === value(now) ? null : value(day)
}
export function changeSpan(
  from: Horizon,
  to: Horizon,
  day: Date,
  now: Date,
  weekStart: number,
): string | null {
  const anchor =
    from === 'life'
      ? now
      : from === 'week'
        ? addDays(day, 3)
        : from === 'year' && day.getFullYear() === now.getFullYear()
          ? new Date(day.getFullYear(), now.getMonth(), 1)
          : day
  return spanAddress(to, anchor, now, weekStart)
}
export function stepSpan(
  span: Horizon,
  day: Date,
  step: number,
  now: Date,
  weekStart: number,
): string | null {
  const next =
    span === 'week'
      ? addDays(day, 7 * step)
      : span === 'month'
        ? new Date(day.getFullYear(), day.getMonth() + step, 1)
        : new Date(day.getFullYear() + step, 0, 1)
  return spanAddress(span, next, now, weekStart)
}
export function monthStep(day: Date, step: number): Date {
  const first = new Date(day.getFullYear(), day.getMonth() + step, 1)
  return new Date(
    first.getFullYear(),
    first.getMonth(),
    Math.min(
      day.getDate(),
      new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(),
    ),
  )
}
export const dayAddress = (date: string, now: Date) =>
  `#/today${date === isoDate(now) ? '' : `/${date}`}`
