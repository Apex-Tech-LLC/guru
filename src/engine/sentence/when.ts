import * as grammar from './words'
import * as confidence from './pieces'
import { addDays, isoDate } from '../dates'
import { readLunar } from './lunar'
import { dictionary, months, units, weekdays, partDays, is, pluralBase } from './words'
import { key, lookup, num, quantity, phrase, uncovered, piece, prefix, type Piece, type Word } from './pieces'
export interface Day {
  from: Date
  to: Date
  span: 'day' | 'days' | 'weekend' | 'week' | 'month' | 'year'
  certain: boolean
  weekdays?: number[]
  weekday?: number
  past?: boolean
  range?: boolean
  offset?: boolean
  composed?: boolean
  part?: 'morning' | 'midday' | 'afternoon' | 'evening' | null
  list?: boolean
  choice?: boolean
  counted?: boolean
  elided?: boolean
}
export interface CalendarInput {
  now: Date
  dayFirst: boolean
  workdays?: number[]
  weekStart?: number
  back?: boolean
}
export const midnight = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate())
const monthEnd = (day: Date) => new Date(day.getFullYear(), day.getMonth() + 1, 0)
const relatives = dictionary('relative'),
  spans = dictionary('spans'),
  counts = dictionary('counts'),
  personVerbs = Object.fromEntries(dictionary('verbs').map((verb) => [verb, true]))
export function weekdayDate(now: Date, weekday: number, next = false, past = false): Date {
  if (next) return addDays(now, -((now.getDay() + 6) % 7) + 7 + ((weekday + 6) % 7))
  if (past) return addDays(now, -((now.getDay() - weekday + 7) % 7 || 7))
  return addDays(now, (weekday - now.getDay() + 7) % 7)
}
function date(now: Date, day: number, month: number, year?: number, back = false): Date | null {
  if (day < 1 || day > 31 || month < 1 || month > 12) return null
  for (let offset = 0; offset <= (year !== undefined ? 0 : 8); offset++) {
    const y = year ?? now.getFullYear() + offset * (back ? -1 : 1)
    const value = new Date(y, month - 1, day)
    if (
      value.getMonth() === month - 1 &&
      value.getDate() === day &&
      (year !== undefined || (back ? value <= now : value >= now))
    )
      return value
  }
  return null
}
function ordinal(now: Date, day: number, back = false): Date | null {
  if (day < 1 || day > 31) return null
  for (let offset = 0; offset < 24; offset++) {
    const value = new Date(now.getFullYear(), now.getMonth() + offset * (back ? -1 : 1), day)
    if (value.getDate() === day && (back ? value <= now : value >= now)) return value
  }
  return null
}
const digit = (tokens: Word[], index: number): number | null =>
  /^\d+$/.test(key(tokens, index)) ? Number(key(tokens, index)) : null
function ordinalEnd(tokens: Word[], index: number): number {
  if (digit(tokens, index) === null) return 0
  return is(key(tokens, index + 1), grammar.ordinal) ? index + 2 : index + 1
}
type AddDay = (a: number, b: number, from: Date, certainty?: number, extra?: Partial<Day>) => void
interface CalendarRead {
  tokens: Word[]
  input: CalendarInput
  now: Date
  out: Piece<Day>[]
  guards: Piece[]
  workdays: number[]
  dayFirst: boolean
  add: AddDay
}
export function readDays(tokens: Word[], input: CalendarInput, guards: Piece[], dayFirst: boolean): Piece<Day>[] {
  const now = midnight(input.now),
    out: Piece<Day>[] = []
  const workdays = input.workdays?.length ? input.workdays : [1, 2, 3, 4, 5]
  const add = (a: number, b: number, from: Date, certainty = confidence.named, extra: Partial<Day> = {}) => {
    if (!Number.isFinite(+from)) return
    b = phrase(tokens, b, 'solar') || b
    if (is(key(tokens, a - 1), grammar.article)) a--
    if (phrase(tokens, a - 1, grammar.lunarStart)) a--
    a = prefix(tokens, prefix(tokens, a))
    for (const guard of guards)
      if (a < guard.b && b > guard.b && a >= guard.a) {
        if (extra.range) return
        a = guard.b
      }
    out.push(
      piece(
        'day',
        a,
        b,
        {
          span: 'day',
          certain: true,
          ...extra,
          from: midnight(from),
          to: midnight(extra.to ?? from),
        },
        certainty,
        extra.range,
      ),
    )
  }
  const context: CalendarRead = { tokens, input, now, out, guards, workdays, dayFirst, add }
  for (let index = 0; index < tokens.length; index++) {
    if (tokens[index].opaque || guards.some((guard) => index >= guard.a && index < guard.b)) continue
    readRelativeDay(context, index)
    readDateOffset(context, index)
    readNumericDate(context, index)
    readNamedMonth(context, index)
    readWeekday(context, index)
    readOrdinalDate(context, index)
    readRankedWeekday(context, index)
    readPartDay(context, index)
    readMonthOrdinal(context, index)
    readPeriodPiece(context, index)
    readFixedWeekday(context, index)
    readPeriodStart(context, index)
    readCountedSpan(context, index)
    readYearPosition(context, index)
  }
  joinDescriptiveDate(context)
  readAnchoredOffsets(context)
  readElidedDays(context)
  joinDayCandidates(context)
  out.push(
    ...readNamedDays(tokens, input).filter(
      (p) => !out.some((q) => q.confidence >= confidence.explicit && +q.value.from === +p.value.from),
    ),
    ...readLunar(tokens, input),
    ...readPositions(tokens, input),
    ...readWeekdayLists(tokens, input),
  )
  readDayRelations(context)
  joinWeekendDays(context)
  return uncovered(out, guards)
}
function readRelativeDay(context: CalendarRead, index: number): void {
  const { tokens, input, now, add } = context
  const relative = lookup(tokens, index, relatives)
  const personVerb = relative && guardsAtPerson(context, relative.end) && !!lookup(tokens, index, personVerbs)
  if (
    relative &&
    !personVerb &&
    !(
      phrase(tokens, index, 'ambiguousTomorrow') &&
      tokens[index].raw === tokens[index].folded &&
      index > 0 &&
      !lookup(tokens, index - 1, dictionary('parts'))
    ) &&
    !(phrase(tokens, index, grammar.every) && lookup(tokens, index + 1, weekdays)) &&
    !lookup(tokens, index, dictionary('repeats')) &&
    !(is(key(tokens, index), grammar.bareTomorrow) && is(key(tokens, index + 1), 'someday'))
  )
    add(index, relative.end, addDays(now, relative.value), confidence.marked, {
      ...{
        past: relative.value < 0,
      },
    })
  const span = lookup(tokens, index, spans)
  if (span) {
    const [kind, offset] = span.value.split('+'),
      shift = Number(offset || 0)
    let from = now,
      to = now
    if (kind === 'week') {
      from = addDays(now, -((now.getDay() - (input.weekStart ?? 1) + 7) % 7) + shift * 7)
      to = addDays(from, 6)
    }
    if (kind === 'weekend') {
      from = addDays(weekdayDate(now, 6), shift * 7)
      to = addDays(from, 1)
    }
    if (kind === 'month') {
      from = new Date(now.getFullYear(), now.getMonth() + shift, 1)
      to = monthEnd(from)
    }
    if (kind === 'year') {
      from = new Date(now.getFullYear() + shift, 0, 1)
      to = new Date(from.getFullYear(), 11, 31)
    }
    add(index, span.end, from, confidence.context, {
      to: to,
      span: kind as Day['span'],
      certain: false,
    })
  }
}
function readDateOffset(context: CalendarRead, index: number): void {
  const { tokens, now, workdays, add } = context
  const endMonth = phrase(tokens, index, grammar.monthEnd)
  if (endMonth) add(index, endMonth, monthEnd(now), confidence.explicit)
  const endWeek = phrase(tokens, index, grammar.weekEnd)
  if (endWeek) {
    let end = addDays(now, (7 - now.getDay()) % 7)
    while (!workdays.includes(end.getDay())) end = addDays(end, -1)
    if (end < now) end = addDays(end, 7)
    add(index, endWeek, end, confidence.explicit)
  }
  const head = phrase(tokens, index, grammar.delayBefore)
  const quantity = calendarQuantity(tokens, head || index)
  if (
    !quantity ||
    Array.from({ length: index }, (_, a) => a).some((a) => {
      const weekday = lookup(tokens, a, weekdays)
      return weekday && index >= a && index < weekday.end
    })
  )
    return
  const fromNow = phrase(tokens, quantity.end, grammar.fromNow)
  const later = phrase(tokens, quantity.end, grammar.delayAfter)
  const direction = lookup(tokens, quantity.end, grammar.vietnamese.directions)
  const markedDay =
    phrase(tokens, index - 1, grammar.dateDay) || phrase(tokens, index - 1, grammar.lunarStart)
  if (
    direction &&
    !head &&
    (markedDay || (quantity.unit === 'month' && quantity.count >= 13 && quantity.count <= 31))
  )
    return
  if (!head && !fromNow && !later && !direction) return
  add(
    index,
    fromNow || later || direction?.end || quantity.end,
    shiftCalendarDate(now, quantity.count * (direction?.value === -1 ? -1 : 1), quantity.unit),
    confidence.certain,
    { offset: true, past: direction?.value === -1, counted: !!direction && !head && !fromNow && !later },
  )
}

type CalendarUnit = ReturnType<typeof dictionary<'calendarUnits'>>[string]
export function calendarQuantity(tokens: Word[], index: number) {
  const q = quantity(tokens, index)
  if (!q || q.n <= 0) return null
  let count = q.n,
    end = q.end
  const unit = lookup(tokens, end, dictionary('calendarUnits'))
  if (!unit) {
    const minutes = units[key(tokens, end)]
    return minutes >= 1440 ? { count: (count * minutes) / 1440, unit: 'day' as const, end: end + 1 } : null
  }
  end = unit.end
  const half = phrase(tokens, end, grammar.andHalf) || phrase(tokens, end, grammar.halfSuffix)
  if (half) {
    count += 0.5
    end = half
  }
  return { count, unit: unit.value, end }
}
export function shiftCalendarDate(day: Date, count: number, unit: CalendarUnit): Date {
  if (unit === 'month' || unit === 'quarter' || unit === 'year') {
    const months = count * (unit === 'year' ? 12 : unit === 'quarter' ? 3 : 1)
    const whole = Math.trunc(months)
    const first = new Date(day.getFullYear(), day.getMonth() + whole, 1)
    const clamped = new Date(first.getFullYear(), first.getMonth(), Math.min(day.getDate(), monthEnd(first).getDate()))
    return addDays(clamped, Math.round((months - whole) * 30))
  }
  return addDays(day, count * (unit === 'day' ? 1 : 7))
}
function readAnchoredOffsets(context: CalendarRead): void {
  const { tokens, out, add } = context
  const days = out.filter((candidate) => candidate.value.span === 'day' && !candidate.value.range)
  for (let index = 0; index < tokens.length; index++) {
    const quantity = calendarQuantity(tokens, index)
    if (!quantity) continue
    const from = phrase(tokens, quantity.end, 'quantityFrom')
    if (!from) continue
    const anchor = days.filter((candidate) => candidate.a === from).sort((a, b) => b.confidence - a.confidence)[0]
    if (!anchor) continue
    add(
      index,
      anchor.b,
      shiftCalendarDate(anchor.value.from, quantity.count, quantity.unit),
      confidence.composite + 40,
      { offset: true },
    )
  }
}
export function calendarJoin(tokens: Word[], index: number): boolean {
  const end = phrase(tokens, index, grammar.rangeDay)
  if (!end) return false
  if (lookup(tokens, end, weekdays) || lookup(tokens, end, months) || lookup(tokens, end, relatives)) return true
  const part = lookup(tokens, end, dictionary('parts'))
  if (part && (lookup(tokens, part.end, weekdays) || lookup(tokens, part.end, relatives))) return true
  const dayPrefix = phrase(tokens, end, grammar.dateDay)
  if (dayPrefix && digit(tokens, dayPrefix) !== null) return true
  return (
    digit(tokens, end) !== null &&
    (['/', '-', '.'].includes(key(tokens, end + 1)) ||
      is(key(tokens, end + 1), grammar.ordinal) ||
      !!lookup(tokens, end + 1, months))
  )
}
function readNumericDate(context: CalendarRead, index: number): void {
  const { tokens, input, now, dayFirst, add } = context
  const k = key(tokens, index)
  const n = digit(tokens, index)
  if (n !== null) {
    let value: Date | null = null,
      end = index
    if (
      k.length === 4 &&
      key(tokens, index + 1) === '-' &&
      digit(tokens, index + 2) !== null &&
      key(tokens, index + 3) === '-'
    ) {
      value = date(now, digit(tokens, index + 4)!, digit(tokens, index + 2)!, n)
      end = index + 5
    }
    const other = digit(tokens, index + 2),
      separator = key(tokens, index + 1)
    if (
      other !== null &&
      (separator === '/' ||
        (separator === '-' &&
          n > 12 &&
          n <= 31 &&
          other <= 12 &&
          !is(key(tokens, index + 3), grammar.am) &&
          !is(key(tokens, index + 3), grammar.pm) &&
          !is(key(tokens, index + 3), grammar.clockUnits) &&
          key(tokens, index + 3) !== ':') ||
        (separator === '.' && (key(tokens, index + 3) === '.' || (n > 12 && other <= 12))))
    ) {
      const firstDay =
        tokens[index].locale > 0 ||
        dayFirst ||
        input.dayFirst ||
        separator === '.' ||
        n > 12 ||
        is(key(tokens, index - 1), grammar.dateDay)
      const year =
        key(tokens, index + 3) === '/' && /^\d{2}(?:\d{2})?$/.test(key(tokens, index + 4))
          ? digit(tokens, index + 4)! < 100
            ? 2000 + digit(tokens, index + 4)!
            : digit(tokens, index + 4)!
          : undefined
      value =
        other > 12
          ? date(now, other, n, year, input.back)
          : date(now, firstDay ? n : other, firstDay ? other : n, year, input.back)
      end = index + (year ? 5 : separator === '.' && key(tokens, index + 3) === '.' ? 4 : 3)
    }
    if (value && !phrase(tokens, end, grammar.lunar) && !(n === 24 && other === 7 && separator === '/'))
      add(index, end, value, confidence.certain)
  }
}
function adjacentMonthDay(tokens: Word[], index: number, monthEndIndex: number) {
  let a = index,
    end = monthEndIndex,
    day: number | null = null
  // The day adjacent to a month must be a digit, never an article, number word, or clock.
  let before = index - 1
  if (is(key(tokens, before), grammar.of)) before--
  if (is(key(tokens, before), grammar.ordinal)) before--
  if (
    digit(tokens, before) !== null &&
    digit(tokens, before)! <= 31 &&
    digit(tokens, before)! >= 1 &&
    ![':', '.'].includes(key(tokens, before - 1)) &&
    !is(key(tokens, before - 1), grammar.clockOnlyMarkers) &&
    !(is(key(tokens, before - 1), grammar.clockUnits) && tokens[before - 1].b === tokens[before].a) &&
    !is(key(tokens, index - 1), grammar.dateDay) &&
    !is(key(tokens, before - 1), 'numberedNouns')
  ) {
    day = digit(tokens, before)
    a = before
  } else {
    if (key(tokens, end) === '.') end++
    day = digit(tokens, end)
    if (day !== null) end = ordinalEnd(tokens, end)
  }
  return { a, end, day }
}
function readNamedMonth(context: CalendarRead, index: number): void {
  const { tokens, input, now, workdays, add } = context
  const month = lookup(tokens, index, months)
  if (month && !phrase(tokens, index, grammar.nextMonth)) {
    let { a, end, day } = adjacentMonthDay(tokens, index, month.end)
    const dayIsClock =
      ((is(key(tokens, end), grammar.am) || is(key(tokens, end), grammar.pm)) &&
        (key(tokens, end).length > 1 || tokens[end]?.a === tokens[end - 1]?.b)) ||
      key(tokens, end) === ':' ||
      is(key(tokens, end), grammar.clockUnits) ||
      ['.', ':'].includes(key(tokens, a - 1)) ||
      (a > 0 && is(key(tokens, a - 1), grammar.clockUnits) && tokens[a - 1].b === tokens[a].a)
    if (day !== null && day >= 1 && day <= 31 && !dayIsClock) {
      const comma = key(tokens, end) === ','
      if (comma) end++
      let year: number | undefined
      if (/^\d{4}$/.test(key(tokens, end))) {
        year = digit(tokens, end)!
        end++
      } else if (comma) end--
      const value = date(now, day, month.value, year, input.back)
      if (value && !phrase(tokens, end, grammar.lunar)) add(a, end, value, confidence.certain)
      if (value && a === index && ['-', '–', '—'].includes(key(tokens, end)) && digit(tokens, end + 1) !== null) {
        const last = date(now, digit(tokens, end + 1)!, month.value, year)
        if (last)
          add(a, end + 2, value, confidence.composite, {
            ...{ range: true },
            to: last,
            span: 'day',
          })
      }
      if (value && a > 1 && is(key(tokens, a - 1), grammar.rangeDay) && digit(tokens, a - 2) !== null) {
        const first = date(now, digit(tokens, a - 2)!, month.value, year)
        if (first)
          add(a - 2, end, first, confidence.composite, {
            ...{ range: true },
            to: value,
            span: 'day',
          })
      }
    } else if (
      is(key(tokens, index - 1), grammar.inWords) ||
      is(key(tokens, index - 1), grammar.by) ||
      is(key(tokens, index - 1), grammar.before) ||
      tokens[index].locale > 0
    ) {
      let first = new Date(now.getFullYear(), month.value - 1, 1)
      let working = first
      while (!workdays.includes(working.getDay())) working = addDays(working, 1)
      if (working < now) first = new Date(now.getFullYear() + 1, month.value - 1, 1)
      const yearEnd = lookup(tokens, month.end, spans)
      add(index, yearEnd?.value === 'year' ? yearEnd.end : month.end, first, confidence.context, {
        to: monthEnd(first),
        span: 'month',
        certain: false,
      })
    }
  }
}
function readWeekday(context: CalendarRead, index: number): void {
  const { tokens, now, add } = context
  const k = key(tokens, index)
  const weekday =
    lookup(tokens, index, weekdays) ||
    (pluralBase(k) !== undefined ? { end: index + 1, value: weekdays[pluralBase(k)!] } : null)
  if (weekday) {
    let a = index,
      end = weekday.end,
      next = is(key(tokens, index - 1), grammar.next),
      past = is(key(tokens, index - 1), grammar.last)
    if (next || past || is(key(tokens, index - 1), grammar.current)) a--
    if (index >= 2 && phrase(tokens, index - 2, grammar.coming) === index) a -= 2
    const suffix = phrase(tokens, end, grammar.nextWeekSuffix)
    if (suffix) {
      next = true
      end = suffix
      if (phrase(tokens, end, grammar.delayAfter)) end = phrase(tokens, end, grammar.delayAfter)
    }
    if (!calendarJoin(tokens, end) && phrase(tokens, end, grammar.daySuffix))
      end = phrase(tokens, end, grammar.daySuffix)
    const preceding = lookup(tokens, a - 2, spans)
    if (preceding?.end === a && preceding.value === 'week+1') {
      next = true
      a -= 2
    }
    let value = weekdayDate(now, weekday.value, next, past)
    if (is(key(tokens, a - 1), 'queryAfter')) {
      value = addDays(value, 1)
      while (!context.workdays.includes(value.getDay())) value = addDays(value, 1)
      a--
    }
    if (suffix && end > suffix) value = addDays(value, 7)
    ;({ end, value } = weekdayOrdinal(context, end, weekday.value, value))
    const fixedName = grammar.terms('fixedWeekdays').some((form) => {
      const nameWords = form.split(' ')
      return nameWords.some((_, offset) => nameWords.every((token, n) => tokens[index - offset + n]?.raw === token))
    })
    if (fixedName) return
    const nearClock =
      digit(tokens, end) !== null ||
      is(key(tokens, end), grammar.clockMarkers) ||
      !!lookup(tokens, end, dictionary('parts')) ||
      end === tokens.length
    add(a, end, value, nearClock ? confidence.named + 1 : confidence.named, {
      ...{ weekday: weekday.value, past: past },
    })
  }
}
function readOrdinalDate(context: CalendarRead, index: number): void {
  const { tokens, input, now, out, guards, add } = context
  const n = digit(tokens, index)
  readWordOrdinal(context, index)
  const afterOrdinal = ordinalEnd(tokens, index)
  if (afterOrdinal && is(key(tokens, index + 1), grammar.ordinal)) {
    const afterOf = is(key(tokens, afterOrdinal), grammar.of) ? afterOrdinal + 1 : afterOrdinal
    const nextMonth = phrase(tokens, afterOf, grammar.nextMonth),
      everyMonth = phrase(tokens, afterOf, grammar.everyMonth)
    if (nextMonth || everyMonth) {
      let value = new Date(now.getFullYear(), now.getMonth() + 1, n!)
      if (everyMonth && n! >= now.getDate()) value = new Date(now.getFullYear(), now.getMonth(), n!)
      add(index, nextMonth || everyMonth, value, confidence.certain)
    } else if (
      is(key(tokens, index - 1), grammar.article) &&
      !dictionary('counts').includes(key(tokens, afterOrdinal)) &&
      !is(key(tokens, afterOrdinal), 'ordinalNouns')
    ) {
      const value = ordinal(now, n!, input.back)
      if (value) add(index - 1, afterOrdinal, value, confidence.explicit)
    }
  }
  const dateDay = phrase(tokens, index, grammar.dateDay)
  if (
    dateDay &&
    digit(tokens, dateDay) !== null &&
    !is(key(tokens, index - 1), grammar.every) &&
    !phrase(tokens, index - 1, grammar.allDay) &&
    (digit(tokens, index - 1) === null ||
      guards.some((p) => index - 1 >= p.a && index - 1 < p.b) ||
      (tokens[index - 2]?.b === tokens[index - 1]?.a &&
        (key(tokens, index - 2) === ':' || is(key(tokens, index - 2), grammar.clockUnits)))) &&
    !is(key(tokens, dateDay + 1), grammar.clockUnits) &&
    key(tokens, dateDay + 1) !== ':'
  ) {
    const nextMonth = phrase(tokens, dateDay + 1, grammar.nextMonth)
    const value = nextMonth
      ? new Date(now.getFullYear(), now.getMonth() + 1, digit(tokens, dateDay)!)
      : ordinal(now, digit(tokens, dateDay)!, input.back)
    const numeric = out.find(
      (candidate) => candidate.a >= index && candidate.a <= dateDay && candidate.b > dateDay + 1,
    )
    const thisMonth = lookup(tokens, dateDay + 1, spans)
    if (value && !numeric)
      add(
        index,
        nextMonth || (thisMonth?.value === 'month' ? thisMonth.end : dateDay + 1),
        value,
        nextMonth ? confidence.certain : confidence.marked,
      )
  }
}
function readWordOrdinal(context: CalendarRead, index: number): void {
  const { tokens, input, now, add } = context
  const ordinalWord = lookup(tokens, index, dictionary('ordinalDays'))
  if (!ordinalWord || !is(key(tokens, index - 1), grammar.article) || !is(key(tokens, index - 2), 'ordinalStart'))
    return
  const end = ordinalWord.end
  const month = is(key(tokens, end), grammar.of) ? lookup(tokens, end + 1, months) : null
  const boundary =
    end === tokens.length ||
    /^\W$/u.test(key(tokens, end)) ||
    phrase(tokens, end, grammar.clockMarkers) ||
    phrase(tokens, end, grammar.partPrefix) ||
    lookup(tokens, end, dictionary('parts')) ||
    lookup(tokens, end, relatives) ||
    digit(tokens, end) !== null
  if (!month && !boundary) return
  const year = month ? digit(tokens, month.end) : null
  const explicitYear = year !== null && year >= 1900 && year <= 2100
  const value = month
    ? date(now, ordinalWord.value, month.value, explicitYear ? year : undefined, input.back)
    : ordinal(now, ordinalWord.value, input.back)
  if (value) add(index - 1, month ? month.end + (explicitYear ? 1 : 0) : end, value, confidence.certain)
}
function readRankedWeekday(context: CalendarRead, index: number): void {
  const { tokens, now, add } = context
  const rank = num(tokens, index),
    rankedDay = lookup(tokens, index + 1, weekdays)
  if (rank !== null && rankedDay && is(key(tokens, rankedDay.end), grammar.of)) {
    const rankedMonth = lookup(tokens, rankedDay.end + 1, months)
    if (rankedMonth) {
      for (let year = now.getFullYear(); year < now.getFullYear() + 3; year++) {
        const first = new Date(year, rankedMonth.value - 1, 1),
          last = monthEnd(first)
        const value =
          rank < 0
            ? addDays(last, -((last.getDay() - rankedDay.value + 7) % 7))
            : addDays(first, ((rankedDay.value - first.getDay() + 7) % 7) + (rank - 1) * 7)
        if (value >= now) {
          add(
            is(key(tokens, index - 1), grammar.article) ? index - 1 : index,
            rankedMonth.end,
            value,
            confidence.composite,
          )
          break
        }
      }
    }
  }
}
function readPartDay(context: CalendarRead, index: number): void {
  const { tokens, now, add } = context
  const paired = lookup(tokens, index, partDays)
  if (paired && !lookup(tokens, index + paired.value[2], dictionary('repeats')))
    add(index + paired.value[2], paired.end, addDays(now, paired.value[1]), confidence.marked)
}
function joinDescriptiveDate(context: CalendarRead): void {
  const { tokens, out } = context
  // A descriptive weekday and an explicit date are one piece, including their punctuation and day marker.
  for (const explicit of [...out].filter(
    (candidate) => candidate.confidence >= confidence.explicit && !candidate.value.range,
  )) {
    for (const weekday of out.filter((candidate) => candidate.value.weekday !== undefined)) {
      if (weekday.a >= explicit.a || weekday.b > explicit.b || explicit.a - weekday.b > 2) continue
      const between = tokens.slice(Math.min(weekday.b, explicit.a), explicit.a)
      if (!between.every((word) => word.key === ',' || is(word.key, grammar.article) || is(word.key, grammar.dateDay)))
        continue
      out.push({ ...explicit, a: weekday.a, confidence: confidence.composite })
    }
  }
}
function joinDayCandidates(context: CalendarRead): void {
  const { tokens, out } = context
  // Join complete day candidates, leaving clock ranges to the hour reader.
  const singles = out
    .filter((candidate) => candidate.value.span === 'day' && !candidate.value.range)
    .map((p) => dayEndpoint(tokens, p))
  for (const first of singles) {
    let end = first.b,
      endpointParts = [first.value.part],
      dates = [first.value.from],
      finish = first
    while (end < tokens.length) {
      const join = !!phrase(tokens, end, grammar.rangeDay) || key(tokens, end) === ','
      const next = singles
        .filter(
          (candidate) =>
            candidate.a === end + (join ? 1 : 0) ||
            (candidate.a === end - 1 && candidate.b > end + 1 && is(key(tokens, end - 1), grammar.every)),
        )
        .sort((a, b) => b.b - a.b)[0]
      if (!next) break
      const nextDate =
        next.value.from < dates[dates.length - 1] && next.value.weekday !== undefined
          ? addDays(next.value.from, 7)
          : next.value.from
      if (+nextDate === +dates[dates.length - 1]) break
      dates.push(nextDate)
      endpointParts.push(next.value.part)
      end = next.b
      finish = next
    }
    if (dates.length < 2 || (endpointParts.some((p) => p !== undefined) && endpointParts.some((p) => p === undefined)))
      continue
    const range =
      is(key(tokens, first.a - 1), grammar.between) ||
      tokens
        .slice(first.b, end)
        .some((word, n) => ['-', '–', '—', '/'].includes(word.key) || !!phrase(tokens, first.b + n, 'rangeKeep'))
    const choice = tokens.slice(first.b, end).some((_, n) => phrase(tokens, first.b + n, 'choiceJoin'))
    const unordered = !range || tokens.slice(first.b, end).some((word) => word.key === '/')
    const from = unordered ? [...dates].sort((a, b) => +a - +b)[0] : first.value.from
    let start = first.a
    if (is(key(tokens, start - 1), grammar.rangeStart) || is(key(tokens, start - 1), grammar.between)) start--
    out.push(
      piece(
        'day',
        start,
        end,
        {
          ...finish.value,
          from: from,
          to: dates[dates.length - 1],
          span: 'day',
          range: range || choice,
          choice,
          ...(endpointParts.some((p) => p !== undefined)
            ? { part: endpointParts.every((p) => p === endpointParts[0]) ? endpointParts[0] : null, composed: true }
            : {}),
          weekdays:
            !choice && !endpointParts.some((p) => p !== undefined) &&
            first.value.weekday !== undefined &&
            finish.value.weekday !== undefined
              ? dates.map((day) => day.getDay())
              : undefined,
        },
        confidence.composite,
        endpointParts.some((p) => p !== undefined) ? false : range,
      ),
    )
  }
}
function readPositions(tokens: Word[], input: CalendarInput): Piece<Day>[] {
  const out: Piece<Day>[] = [],
    now = midnight(input.now)
  for (let index = 0; index < tokens.length; index++) {
    const position = lookup(tokens, index, dictionary('positions'))
    if (!position || tokens[index].locale === 0 || lookup(tokens, position.end, dictionary('lunarMonths'))) continue
    const unit = lookup(tokens, position.end, dictionary('spanUnits')),
      month = lookup(tokens, position.end, months)
    if (!unit && !month) continue
    const span = lookup(tokens, position.end, spans),
      kind = unit?.value ?? 'month'
    if ((kind !== 'month' && kind !== 'week') || (kind === 'week' && position.value === 'end')) continue
    const shift = span ? Number(span.value.split('+')[1] ?? 0) : 0
    let end = span?.end ?? month?.end ?? unit!.end
    const explicitCurrent = !!phrase(tokens, end, grammar.daySuffix)
    if (explicitCurrent) end = phrase(tokens, end, grammar.daySuffix)
    let from =
      kind === 'month'
        ? new Date(now.getFullYear(), month && !span ? month.value - 1 : now.getMonth() + shift, 1)
        : addDays(now, -((now.getDay() - (input.weekStart ?? 1) + 7) % 7) + shift * 7)
    if (position.value === 'middle')
      from = kind === 'month' ? new Date(from.getFullYear(), from.getMonth(), 15) : addDays(from, 2)
    if (position.value === 'end') from = kind === 'month' ? monthEnd(from) : addDays(from, 5)
    if (position.value === 'start') {
      const workdays = input.workdays?.length ? input.workdays : [1, 2, 3, 4, 5]
      while (!workdays.includes(from.getDay())) from = addDays(from, 1)
    }
    if (from < now && !explicitCurrent && !span && !month)
      from = kind === 'week' ? addDays(from, 7) : new Date(from.getFullYear(), from.getMonth() + 1, from.getDate())
    out.push(
      piece(
        'day',
        index,
        end,
        { from, to: from, span: 'day', certain: true },
        kind === 'week' ? confidence.context : confidence.explicit,
      ),
    )
  }
  return out
}
function weekdayListEnd(tokens: Word[], start: number, end: number): boolean {
  if (phrase(tokens, end, grammar.nextWeekSuffix)) return true
  const tail = key(tokens, end)
  return (
    ![':', '.', '/', '-', '–', '—'].includes(tail) &&
    !units[tail] &&
    !counts.includes(tail) &&
    !is(tail, grammar.clockUnits) &&
    !is(tail, grammar.clockMarkers) &&
    !is(tail, grammar.am) &&
    !is(tail, grammar.pm) &&
    !lookup(tokens, end, dictionary('parts')) &&
    !lookup(tokens, start + 1, months)
  )
}
function readWeekdayLists(tokens: Word[], input: CalendarInput): Piece<Day>[] {
  const out: Piece<Day>[] = []
  for (let index = 0; index < tokens.length; index++) {
    const first = lookup(tokens, index, weekdays)
    if (!first) continue
    const values = [first.value]
    let end = first.end,
      joined = false,
      slash = false,
      bare = false
    while (end < tokens.length) {
      const separator = [',', '&', '/'].includes(key(tokens, end)) || !!phrase(tokens, end, grammar.join)
      const start = end + (separator ? 1 : 0)
      const next = lookup(tokens, start, weekdays),
        n = digit(tokens, start)
      const numeric = !next && n !== null && n >= 2 && n <= 7
      if ((!next && !numeric) || (numeric && !weekdayListEnd(tokens, start, start + 1))) break
      if (key(tokens, end) === '/' && !next) break
      joined ||= separator
      slash ||= key(tokens, end) === '/'
      bare ||= numeric
      values.push(next?.value ?? n! - 1)
      end = next?.end ?? start + 1
    }
    if (values.length < 2 || (tokens[index].locale === 0 && !slash)) continue
    const order = values.map((n) => n || 7)
    if (!joined && bare && (values.length < 3 || order.some((n, i) => i > 0 && n <= order[i - 1]))) continue
    const suffix = phrase(tokens, end, grammar.nextWeekSuffix)
    const dates = values.map((n) => weekdayDate(midnight(input.now), n, !!suffix)).sort((a, b) => +a - +b)
    out.push(
      piece(
        'day',
        index,
        suffix || end,
        {
          from: dates[0],
          to: suffix ? dates[dates.length - 1] : dates[0],
          span: suffix ? 'days' : 'day',
          certain: true,
          weekdays: values,
          list: true,
          composed: !!suffix,
        },
        145,
      ),
    )
  }
  return out
}
export function meetingDay(day: Day, input: CalendarInput): Date {
  let value = day.from
  if (!day.certain) {
    if (isoDate(value) < isoDate(input.now)) value = midnight(input.now)
    if (day.span !== 'weekend') {
      const workdays = input.workdays?.length ? input.workdays : [1, 2, 3, 4, 5]
      while (!workdays.includes(value.getDay())) value = addDays(value, 1)
    }
  }
  return value
}

function readNamedDays(tokens: Word[], input: CalendarInput): Piece<Day>[] {
  const out: Piece<Day>[] = [],
    now = midnight(input.now)
  for (let index = 0; index < tokens.length; index++) {
    const found = lookup(tokens, index, dictionary('holidays'))
    if (!found) continue
    const [month, day, weekday, rank] = found.value
    const yearNumber = digit(tokens, found.end),
      explicit = yearNumber !== null && yearNumber >= 1900 && yearNumber <= 2100
    const direction = relationAt(tokens, index) ? null : lookup(tokens, index - 1, dictionary('directions'))
    const back = direction?.value === -1 || (!direction && !!input.back)
    for (let offset = 0; offset <= (explicit ? 0 : 2); offset++) {
      const year = explicit ? yearNumber! : now.getFullYear() + offset * (back ? -1 : 1)
      let from = new Date(year, month - 1, day || 1)
      if (weekday !== undefined) from = addDays(from, ((weekday - from.getDay() + 7) % 7) + (rank! - 1) * 7)
      if (!explicit && direction?.value !== 0 && (back ? from > now : from < now)) continue
      out.push(
        piece(
          'day',
          prefix(tokens, direction?.end === index ? index - 1 : index),
          explicit ? found.end + 1 : found.end,
          { from, to: from, span: 'day', certain: true, past: back },
          confidence.certain,
        ),
      )
      break
    }
  }
  return out
}
function guardsAtPerson(context: CalendarRead, end: number): boolean {
  return context.guards.some((p) => p.kind === 'person' && p.a === end)
}

function weekdayOrdinal(
  context: CalendarRead,
  end: number,
  weekday: number,
  value: Date,
): { end: number; value: Date } {
  const { tokens, now } = context
  const dayIndex = is(key(tokens, end), grammar.article) ? end + 1 : end
  const number = digit(tokens, dayIndex),
    ordinalSuffix = is(key(tokens, dayIndex + 1), grammar.ordinal)
  const clearHour = tokens.some(
    (_, j) =>
      j !== dayIndex &&
      digit(tokens, j) !== null &&
      (is(key(tokens, j + 1), grammar.am) ||
        is(key(tokens, j + 1), grammar.pm) ||
        key(tokens, j + 1) === ':' ||
        is(key(tokens, j + 1), grammar.clockUnits) ||
        is(key(tokens, j - 1), grammar.clockMarkers)),
  )
  if (
    number !== null &&
    number >= 1 &&
    number <= 31 &&
    (number >= 13 || clearHour || ordinalSuffix) &&
    !counts.includes(key(tokens, dayIndex + 1)) &&
    !units[key(tokens, dayIndex + 1)] &&
    ![':', '.', '-', '/'].includes(key(tokens, dayIndex + 1)) &&
    !is(key(tokens, dayIndex + 1), grammar.am) &&
    !is(key(tokens, dayIndex + 1), grammar.pm) &&
    !is(key(tokens, dayIndex + 1), grammar.clockUnits)
  ) {
    const upcoming = ordinal(now, number, context.input.back)
    if (upcoming && (ordinalSuffix || upcoming.getDay() === weekday)) {
      value = upcoming
      end = ordinalEnd(tokens, dayIndex)
    }
  }
  return { end, value }
}

/** Extend a day by its own part, so a connector can join two complete endpoints. */
export function dayEndpoint(tokens: Word[], candidate: Piece<Day>): Piece<Day> {
  let a = candidate.a,
    b = candidate.b
  const after = calendarJoin(tokens, b) ? null : lookup(tokens, b, dictionary('parts'))
  const connector =
    tokens[a - 1]?.raw === tokens[a - 1]?.folded &&
    a > 1 &&
    calendarJoin(tokens, a - 1) &&
    !phrase(tokens, a - 2, grammar.rangeStart) &&
    !phrase(tokens, a - 2, grammar.rangeDay)
  const before = connector ? null : lookup(tokens, a - 1, dictionary('parts'))
  const part = after?.value ?? (before?.end === a ? before.value : undefined)
  if (part === undefined) return candidate
  if (after) b = after.end
  if (before?.end === a) a--
  return { ...candidate, a, b, value: { ...candidate.value, part } }
}
function readMonthOrdinal(context: CalendarRead, index: number): void {
  const { tokens, now, add } = context
  const n = digit(tokens, index)
  if (n === null || n < 1 || n > 31 || [':', '.'].includes(key(tokens, index - 1))) return
  const marked = phrase(tokens, index - 1, grammar.dateDay) || phrase(tokens, index - 1, grammar.lunarStart)
  if (n <= 12 && !marked) return
  const ordinalSuffix = phrase(tokens, index + 1, grammar.ordinal)
  let end = ordinalSuffix || index + 1
  if (phrase(tokens, end, grammar.of)) end++
  const before = lookup(tokens, end, grammar.english.directions)
  const unit = lookup(tokens, before?.end ?? end, dictionary('calendarUnits'))
  if (unit?.value !== 'month') return
  const suffix = lookup(tokens, unit.end, grammar.vietnamese.directions)
  if (!before && !suffix) return
  if (!ordinalSuffix && tokens[end]?.locale === 0) return
  const shift = before?.value ?? suffix!.value
  const from = new Date(now.getFullYear(), now.getMonth() + shift, n)
  if (from.getDate() === n) add(index, suffix?.end ?? unit.end, from, confidence.composite, { past: shift < 0 })
}
function readElidedDays(context: CalendarRead): void {
  const { tokens, out, add } = context
  for (let index = 0; index < out.length; index++) {
    const first = out[index]
    if (!first.value.certain || first.value.weekday !== undefined || first.value.span !== 'day') continue
    if (
      !first.value.elided &&
      !tokens
        .slice(first.a, first.b)
        .some(
          (_, i) =>
            phrase(tokens, first.a + i, grammar.dateDay) || phrase(tokens, first.a + i, grammar.ordinal),
        )
    )
      continue
    const join = phrase(tokens, first.b, 'elidedDayJoin')
    if (!join) continue
    const start = phrase(tokens, join, grammar.article) ? join + 1 : join
    const n = digit(tokens, start),
      end = ordinalEnd(tokens, start)
    if (
      n === null ||
      n < 1 ||
      n > 31 ||
      units[key(tokens, end)] ||
      counts.includes(key(tokens, end)) ||
      [':', '.', '/', '-', '–', '—'].includes(key(tokens, end)) ||
      is(key(tokens, end), grammar.am) ||
      is(key(tokens, end), grammar.pm) ||
      lookup(tokens, end, dictionary('parts'))
    )
      continue
    const from = new Date(first.value.from.getFullYear(), first.value.from.getMonth(), n)
    if (from.getDate() === n) add(join, end, from, confidence.certain, { elided: true })
  }
}
function periodBase(tokens: Word[], index: number, now: Date) {
  let end = phrase(tokens, index, grammar.of) || index
  const direction = lookup(tokens, end, grammar.english.directions)
  if (direction) end = direction.end
  const month = lookup(tokens, end, months)
  const unit = lookup(tokens, end, dictionary('calendarUnits'))
  if (!month && unit?.value !== 'month' && unit?.value !== 'year') return null
  const kind = month ? 'month' : unit!.value
  end = month?.end ?? unit!.end
  const suffix = lookup(tokens, end, grammar.vietnamese.directions)
  const shift = direction?.value ?? suffix?.value ?? 0
  if (suffix) end = suffix.end
  let year = now.getFullYear() + (kind === 'year' ? shift : 0)
  const explicit = digit(tokens, end)
  if (explicit !== null && explicit >= 1900 && explicit <= 2100) {
    year = explicit
    end++
  }
  const from = new Date(year, kind === 'year' ? 0 : month ? month.value - 1 : now.getMonth() + shift, 1)
  const to = kind === 'year' ? new Date(from.getFullYear(), 11, 31) : monthEnd(from)
  return {
    from,
    to,
    end,
    kind,
    directed: !!direction || !!suffix || (explicit !== null && explicit >= 1900 && explicit <= 2100),
  }
}
function readPeriodPiece(context: CalendarRead, index: number): void {
  const { tokens, now, add } = context
  const first = phrase(tokens, index, 'periodFirstHalf'),
    second = phrase(tokens, index, 'periodSecondHalf')
  const lastWeek = phrase(tokens, index, 'periodLastWeek')
  if (first || second || lastWeek) {
    const base = periodBase(tokens, first || second || lastWeek, now)
    if (!base) return
    let { from, to } = base
    if (lastWeek) {
      from = addDays(to, -((to.getDay() - (context.input.weekStart ?? 1) + 7) % 7))
      to = addDays(from, 6)
    } else if (base.kind === 'year') {
      if (second) from = new Date(from.getFullYear(), 6, 1)
      else to = new Date(from.getFullYear(), 5, 30)
    } else if (second) from = new Date(from.getFullYear(), from.getMonth(), 16)
    else to = new Date(from.getFullYear(), from.getMonth(), 15)
    add(index, base.end, from, 145, { to, span: 'days', composed: true })
    return
  }
  const firstHead = phrase(tokens, index, 'periodFirst'),
    lastHead = phrase(tokens, index, 'periodLast')
  const head = firstHead || lastHead
  const count = quantity(tokens, head || index)
  if (!count || !Number.isInteger(count.n) || count.n < 1 || count.n > 31) return
  const unit = lookup(tokens, count.end, dictionary('calendarUnits'))
  if (unit?.value !== 'day') return
  const firstTail = phrase(tokens, unit.end, 'periodFirst'),
    lastTail = phrase(tokens, unit.end, 'periodLast')
  const tail = firstTail || lastTail
  if (!head && !tail) return
  const base = periodBase(tokens, tail || unit.end, now)
  if (base?.kind !== 'month') return
  const to = new Date(base.from.getFullYear(), base.from.getMonth(), Math.min(count.n, base.to.getDate()))
  const from = lastHead || lastTail ? addDays(base.to, 1 - count.n) : base.from
  add(index, base.end, from, 145, { to: lastHead || lastTail ? base.to : to, span: 'days', composed: true })
}
function readPeriodStart(context: CalendarRead, index: number): void {
  const { tokens, now, input, add } = context
  const head = phrase(tokens, index, 'periodStart')
  if (!head) return
  let start = head
  const before = lookup(tokens, start, grammar.english.directions)
  if (before) start = before.end
  const unit = lookup(tokens, start, dictionary('calendarUnits'))
  if (!unit || !['week', 'month'].includes(unit.value) || tokens[index].locale > 0) return
  const suffix = lookup(tokens, unit.end, grammar.vietnamese.directions)
  const shift = before?.value ?? suffix?.value ?? 0
  const from =
    unit.value === 'month'
      ? new Date(now.getFullYear(), now.getMonth() + shift, 1)
      : addDays(now, -((now.getDay() - (input.weekStart ?? 1) + 7) % 7) + shift * 7)
  add(
    index,
    suffix?.end ?? unit.end,
    from,
    145,
    unit.value === 'month'
      ? { to: addDays(from, 9), span: 'days', composed: true, certain: false }
      : { composed: true },
  )
}
function readFixedWeekday(context: CalendarRead, index: number): void {
  const { tokens, now, add } = context
  const n = num(tokens, index),
    plural = pluralBase(key(tokens, index + 1))
  if (n !== null && n > 0 && plural !== undefined && phrase(tokens, index + 2, grammar.fromNow)) {
    const first = weekdayDate(now, weekdays[plural])
    add(index, phrase(tokens, index + 2, grammar.fromNow), addDays(first, (n - 1) * 7), 145, {
      composed: true,
      offset: true,
    })
  }
  const weekday = lookup(tokens, index, weekdays)
  const after = weekday && phrase(tokens, weekday.end, 'weekAfterNext')
  if (weekday && after)
    add(index, after, addDays(weekdayDate(now, weekday.value, true), 7), 145, { composed: true, offset: true })
}
function relationAt(tokens: Word[], index: number) {
  for (let i = Math.max(0, index - 4); i < index; i++)
    if (
      ['dayAfter', 'dayBefore', 'weekendAfter', 'weekAfter'].some(
        (group) => phrase(tokens, i, group) === index,
      )
    )
      return { a: i }
  return null
}
function readDayRelations(context: CalendarRead): void {
  const { tokens, out, add, input } = context
  const anchors = out.filter((p) => p.value.span === 'day' && !p.value.range)
  for (const anchor of anchors) {
    const namedAt = tokens.findIndex(
      (_, i) =>
        i >= anchor.a &&
        i < anchor.b &&
        (lookup(tokens, i, dictionary('holidays')) ||
          phrase(tokens, i, 'lunarFestival') ||
          phrase(tokens, i, grammar.lunarDay)),
    )
    if (namedAt < 0) continue
    for (let i = Math.max(0, namedAt - 4); i < namedAt; i++) {
      const after = phrase(tokens, i, 'dayAfter'),
        before = phrase(tokens, i, 'dayBefore')
      const weekend = phrase(tokens, i, 'weekendAfter'),
        week = phrase(tokens, i, 'weekAfter')
      if ((after || before || weekend || week) !== namedAt) continue
      const from = week
        ? addDays(anchor.value.from, 7 - ((anchor.value.from.getDay() - (input.weekStart ?? 1) + 7) % 7))
        : weekend
          ? addDays(anchor.value.from, (6 - anchor.value.from.getDay() + 7) % 7 || 7)
          : addDays(anchor.value.from, before ? -1 : 1)
      add(i, anchor.b, from, 155, {
        to: week ? addDays(from, 6) : weekend ? addDays(from, 1) : from,
        span: weekend || week ? 'days' : 'day',
        composed: true,
        offset: true,
      })
    }
    const week = lookup(tokens, anchor.b, dictionary('calendarUnits'))
    const named = tokens
      .slice(anchor.a, anchor.b)
      .some((_, n) => lookup(tokens, anchor.a + n, dictionary('holidays')))
    if (named && week?.value === 'week') {
      const from = addDays(
        anchor.value.from,
        -((anchor.value.from.getDay() - (input.weekStart ?? 1) + 7) % 7),
      )
      add(anchor.a, week.end, from, 155, { to: addDays(from, 6), span: 'week', composed: true, offset: true })
    }
  }
}

function joinWeekendDays(context: CalendarRead): void {
  const { tokens, out, add } = context
  for (const first of [...out].filter((p) => p.value.span === 'weekend')) {
    const join = phrase(tokens, first.b, 'elidedDayJoin')
    if (!join) continue
    const next = out.find((p) => p.a === join && p.value.span === 'weekend')
    const direction = lookup(tokens, join, grammar.english.directions)
    const to = next?.value.to ?? (direction?.value === 1 ? addDays(weekdayDate(context.now, 6), 8) : null)
    if (!to) continue
    add(first.a, next?.b ?? direction!.end, first.value.from, 145, { to, span: 'days', composed: true })
  }
}

function readCountedSpan(context: CalendarRead, index: number): void {
  const { tokens, now, add } = context
  const pastHead = phrase(tokens, index, 'pastCount'),
    within = phrase(tokens, index, 'withinCount')
  const during = phrase(tokens, index, 'duringCount'),
    first = pastHead || within || during || index
  const few = phrase(tokens, first, 'few'),
    quantity = calendarQuantity(tokens, first)
  const unit = few
    ? lookup(tokens, few, dictionary('calendarUnits'))
    : quantity
      ? { value: quantity.unit, end: quantity.end }
      : within
        ? lookup(tokens, first, dictionary('calendarUnits'))
        : null
  if (!unit) return
  const n = few ? 3 : (quantity?.count ?? 1)
  const pastSuffix = phrase(tokens, unit.end, 'pastCountSuffix'),
    forward = lookup(tokens, unit.end, grammar.vietnamese.directions)
  const past = !!(pastHead || pastSuffix),
    window = !!within || (!!during && forward?.value === 1)
  if (!past && !window) return
  const target = shiftCalendarDate(now, past ? -n : n, unit.value)
  const from = past ? addDays(target, 1) : now,
    to = past ? now : addDays(target, -1)
  add(index, pastSuffix || forward?.end || unit.end, from, 145, {
    to,
    span: 'days',
    composed: true,
    certain: false,
    offset: true,
    past,
  })
}
function readYearPosition(context: CalendarRead, index: number): void {
  const { tokens, now, add } = context
  const position = lookup(tokens, index, dictionary('positions'))
  if (!position) return
  const base = periodBase(tokens, position.end, now)
  if (base?.kind !== 'year' || (tokens[index].locale > 0 && !base.directed)) return
  const y = base.from.getFullYear(),
    start = position.value === 'start' ? 0 : position.value === 'end' ? 9 : 3
  const end = position.value === 'start' ? 3 : position.value === 'end' ? 12 : 9
  add(index, base.end, new Date(y, start, 1), 145, {
    to: new Date(y, end, 0),
    span: 'days',
    composed: true,
    certain: false,
  })
}
