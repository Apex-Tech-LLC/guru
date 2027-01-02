// How an answer names a time: the words a friend would use, always with the day when it is not obvious.
import type { AppData, Settings } from '../types'
import { addDays, isoDate, monthName, parseIsoDate, startOfDay } from '../engine/dates'
import { formatOf } from '../lib/format'
import { dayNumber } from '../reading/shared'
import type { Span } from './types'

/** The moment a span with an hour starts at. */
export function momentOf(span: Span): Date | null {
  if (!span.at) return null
  const moment = parseIsoDate(span.from), [hour, minute] = span.at.split(':').map(Number)
  moment.setHours(hour, minute, 0, 0)
  return moment
}

/** The hour after "at", as people say it when the day is known: "3", "3:30", with the 24-hour clock "15:00". */
export const hourWord = (d: Date, settings: Pick<Settings, 'clock'>): string => formatOf(settings).time(d).replace(/\u00a0[ap]m$/, '')

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
/** A number at the head of a sentence, which never begins with a digit: "Two people". Above ten the sentence has to begin with something else. */
export const numberWord = (n: number): string => NUMBERS[n] ?? String(n)

/** The Saturday of the weekend that is running or comes next. */
function saturday(now: Date): Date {
  const day = now.getDay()
  return addDays(startOfDay(now), day === 0 ? -1 : 6 - day)
}

/**
 * A span inside a sentence: "today", "this afternoon", "tomorrow at 3 pm", "on Monday morning", "on 17 January", "this weekend",
 * "next week", "from 11 to 17 January", "in March", "this year", "in 2028". The year stands there when it is another one.
 */
export function spanWords(span: Span, data: AppData, now: Date): string {
  const format = formatOf(data.settings), from = parseIsoDate(span.from), to = parseIsoDate(span.to)
  const other = from.getFullYear() !== now.getFullYear() || to.getFullYear() !== now.getFullYear()
  const between = (): string => {
    const sameMonth = from.getFullYear() === to.getFullYear() && from.getMonth() === to.getMonth(), year = other ? { year: true } : {}
    if (from.getFullYear() !== to.getFullYear()) return `from ${format.day(from, { year: true })} to ${format.day(to, { year: true })}`
    if (!sameMonth) return `from ${format.day(from)} to ${format.day(to, year)}`
    return format.dayFirst ? `from ${from.getDate()} to ${format.day(to, year)}` : `from ${format.day(from)} to ${to.getDate()}${other ? `, ${to.getFullYear()}` : ''}`
  }
  switch (span.kind) {
    case 'day': {
      const day = format.relative(from, now), moment = momentOf(span)
      if (moment) return `${day} at ${format.time(moment)}`
      if (!span.part) return day
      if (span.part === 'midday') return `around noon ${day}`
      if (day === 'today') return `this ${span.part}`
      // "on Monday morning" and "tomorrow morning", but "on the morning of 17 January"
      return /\d/.test(day) ? `on the ${span.part} of ${day.slice(3)}` : `${day} ${span.part}`
    }
    case 'weekend': {
      const weeks = Math.round((dayNumber(from) - dayNumber(saturday(now))) / 7)
      return weeks === 0 ? 'this weekend' : weeks === 1 ? 'next weekend' : weeks === -1 ? 'last weekend' : `on the weekend of ${format.day(from, other ? { year: true } : {})}`
    }
    case 'week': {
      const start = addDays(startOfDay(now), -((now.getDay() - format.weekStart + 7) % 7)), days = dayNumber(from) - dayNumber(start)
      return days === 0 ? 'this week' : days === 7 ? 'next week' : days === -7 ? 'last week' : between()
    }
    case 'month':
      return isoDate(from).slice(0, 7) === isoDate(now).slice(0, 7) ? 'this month' : `in ${monthName(from.getMonth())}${other ? ` ${from.getFullYear()}` : ''}`
    case 'year':
      return from.getFullYear() === now.getFullYear() ? 'this year' : `in ${from.getFullYear()}`
    case 'days':
      return between()
  }
}
