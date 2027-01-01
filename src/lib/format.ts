import type { Settings } from '../types'
import { dayName, monthName, pad } from '../engine/dates'

export interface Format {
  hour12: boolean; dayFirst: boolean; weekStart: 0 | 1 | 6
  time(d: Date): string
  range(a: Date, b: Date): string
  between(a: Date, b: Date): string
  day(d: Date, o?: { weekday?: boolean; year?: boolean }): string
  relative(d: Date, now: Date): string
  countdown(d: Date, now: Date): string | null
}

const cache = new Map<string, Format>()
const calendarNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000

export function formatOf(settings: Pick<Settings, 'clock'>, locale = Intl.DateTimeFormat().resolvedOptions().locale): Format {
  const key = `${locale}/${settings.clock}`
  const cached = cache.get(key)
  if (cached) return cached
  let region: Intl.Locale
  try { region = new Intl.Locale(locale) } catch { region = new Intl.Locale('en-GB') }
  const regional = new Intl.DateTimeFormat(region.toString(), { hour: 'numeric' }).resolvedOptions()
  const hour12 = settings.clock === '12' || (settings.clock === 'auto' && !!regional.hour12)
  const parts = new Intl.DateTimeFormat(region.toString(), { day: 'numeric', month: 'long' }).formatToParts(new Date(2027, 0, 17))
  const dayFirst = parts.findIndex(p => p.type === 'day') < parts.findIndex(p => p.type === 'month')
  const info = region as Intl.Locale & { weekInfo?: { firstDay: number }; getWeekInfo?: () => { firstDay: number } }
  const first = (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay ?? 1
  const weekStart = (first === 7 ? 0 : first === 6 ? 6 : 1) as 0 | 1 | 6
  const digits = (d: Date) => hour12 ? `${d.getHours() % 12 || 12}${d.getMinutes() ? `:${pad(d.getMinutes())}` : ''}` : `${pad(d.getHours())}:${pad(d.getMinutes())}`
  const period = (d: Date) => d.getHours() < 12 ? 'am' : 'pm'
  const time = (d: Date) => `${digits(d)}${hour12 ? `\u00a0${period(d)}` : ''}`
  const day = (d: Date, o: { weekday?: boolean; year?: boolean } = {}) =>
    `${o.weekday ? `${dayName(d)}, ` : ''}${dayFirst ? `${d.getDate()} ${monthName(d.getMonth())}` : `${monthName(d.getMonth())} ${d.getDate()}`}${o.year ? `${dayFirst ? '' : ','} ${d.getFullYear()}` : ''}`
  const result: Format = {
    hour12, dayFirst, weekStart, time, day,
    range: (a, b) => `${hour12 && period(a) === period(b) ? digits(a) : time(a)}\u00a0to\u00a0${time(b)}`,
    between: (a, b) => `${hour12 && period(a) === period(b) ? digits(a) : time(a)}\u00a0and\u00a0${time(b)}`,
    relative: (d, now) => {
      const n = calendarNumber(d) - calendarNumber(now)
      return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 1 && n <= 6 ? `on ${dayName(d)}` : `on ${day(d, { year: d.getFullYear() !== now.getFullYear() })}`
    },
    countdown: (d, now) => {
      const ms = d.getTime() - now.getTime()
      if (ms <= 0 || ms >= 86400000 || calendarNumber(d) - calendarNumber(now) > 1) return null
      const m = Math.ceil(ms / 60000)
      if (m >= 1440) return null
      return m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
    },
  }
  Object.freeze(result)
  cache.set(key, result)
  if (cache.size > 16) cache.delete(cache.keys().next().value!)
  return result
}
