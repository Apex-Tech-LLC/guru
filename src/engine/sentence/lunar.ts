import { addDays } from '../dates'
import { solarToLunar, lunarToSolar, lunarMonthLength } from '../lunar'
import { dictionary, english, is } from './words'
import { key, lookup, num, phrase, piece, type Word, type Piece } from './pieces'
import type { CalendarInput, Day } from './when'

const lunarMonths = dictionary('lunarMonths'),
  months = dictionary('months')
function nextLunar(now: Date, day: number, month: number | null, clamp = false): Date | null {
  if (day < 1 || day > 30) return null
  if (month === null) {
    for (let offset = 0; offset < 400; offset++) {
      const date = addDays(now, offset),
        lunar = solarToLunar(date.getDate(), date.getMonth() + 1, date.getFullYear())
      if (lunar.day === day) return date
    }
    return null
  }
  for (let year = now.getFullYear() - 1; year <= now.getFullYear() + 2; year++) {
    const length = lunarMonthLength(month, year, false)
    if (day > length && !clamp) continue
    const solar = lunarToSolar(Math.min(day, length), month, year, false)
    if (!solar) continue
    const value = new Date(solar.year, solar.month - 1, solar.day)
    if (value >= now) return value
  }
  return null
}
interface LunarPhrase {
  day: number
  month: number | null
  end: number
  clamp?: boolean
}
function grammarEnglishFestival(w: Word[], i: number): boolean {
  return !!english.syntax.lunarFestival?.some((term) => w[i]?.raw === term)
}
function lunarPhrase(w: Word[], i: number): LunarPhrase | null {
  const start = phrase(w, i, 'lunarStart'),
    full = phrase(w, i, 'lunarDay')
  const eve = phrase(w, i, 'lunarEve'),
    festival = phrase(w, i, 'lunarFestival')
  if (eve) return { day: 30, month: 12, end: eve, clamp: true }
  if (festival && (w[i].locale > 0 || w[i].raw !== w[i].folded || grammarEnglishFestival(w, i)))
    return { day: 1, month: 1, end: festival }
  const position = is(key(w, i), 'monthPosition') ? i + 1 : i
  const named = lookup(w, position, lunarMonths)
  if (named)
    return {
      day:
        position === i
          ? 1
          : lookup(w, i, dictionary('positions'))?.value === 'middle'
            ? 15
            : lookup(w, i, dictionary('positions'))?.value === 'end'
              ? 30
              : 1,
      month: named.value,
      end: named.end,
      clamp: true,
    }
  const prefix = phrase(w, i, 'lunarPrefix')
  const first = start || full || prefix || i
  if (
    !start &&
    !full &&
    !prefix &&
    Array.from({ length: i + 1 }, (_, a) => a).some((a) =>
      ['weekAfter', 'dayAfter', 'dayBefore', 'weekendAfter'].some((group) => phrase(w, a, group) === i + 1),
    )
  )
    return null
  const n = full ? 15 : num(w, first)
  if (n === null) return null
  let end = full || first + 1,
    month: number | null = null,
    lunar = !!(start || full || prefix),
    clamp = false
  const namedMonth = lookup(w, end, lunarMonths),
    solarMonth = lookup(w, end, months)
  if (namedMonth) {
    month = namedMonth.value
    end = namedMonth.end
    lunar = true
  } else if (solarMonth) {
    month = solarMonth.value
    end = solarMonth.end
    lunar = !!start && ((n === 10 && month === 3) || (n === 5 && month === 5))
  } else if (key(w, end) === '/' && num(w, end + 1) !== null) {
    month = num(w, end + 1)
    end += 2
    lunar = !!prefix
  } else if (phrase(w, end, 'lunarFestival')) {
    month = n >= 23 ? 12 : 1
    end = phrase(w, end, 'lunarFestival')
    lunar = true
    clamp = true
  }
  const attached = w[end] && w[end - 1]?.b === w[end].a
  const suffix = attached ? 0 : phrase(w, end, 'lunar')
  if (suffix) {
    lunar = true
    end = suffix
  }
  if (start && month === null && w.some((_, index) => phrase(w, index, 'lunarNewYear'))) month = 1
  if (phrase(w, end, 'solar')) return null
  return lunar && (month === null || (month >= 1 && month <= 12)) ? { day: n, month, end, clamp } : null
}
export function readLunar(w: Word[], input: CalendarInput): Piece<Day>[] {
  const now = new Date(input.now.getFullYear(), input.now.getMonth(), input.now.getDate()),
    out: Piece<Day>[] = []
  for (let i = 0; i < w.length; i++) {
    const found = lunarPhrase(w, i)
    if (!found) continue
    const from = nextLunar(now, found.day, found.month, found.clamp)
    if (!from) continue
    const a = is(key(w, i - 1), 'dateDay') ? i - 1 : i
    const generic = found.end === i + 1 && !!phrase(w, i, 'lunarFestival')
    out.push(
      piece(
        'day',
        a,
        found.end,
        { from, to: from, span: 'day', certain: true },
        generic ? 30 : phrase(w, i, 'lunarStart') ? 95 : 85,
        true,
      ),
    )
  }
  return out
}
