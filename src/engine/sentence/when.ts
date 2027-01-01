import * as grammar from './words'
import * as confidence from './pieces'
import { addDays, isoDate } from '../dates'
import { readLunar } from './lunar'
import { dictionary, months, units, weekdays, partDays, is, pluralBase } from './words'
import { key, lookup, num, phrase, uncovered, piece, prefix, type Piece, type Word } from './pieces'
export interface Day {
  from: Date
  to: Date
  span: 'day' | 'days' | 'weekend' | 'week' | 'month' | 'year'
  certain: boolean
  weekdays?: number[]
  weekday?: number
  past?: boolean
  range?: boolean
}
export interface CalendarInput {
  now: Date
  dayFirst: boolean
  workdays?: number[]
  weekStart?: number
}
export const midnight = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate())
const monthEnd = (day: Date) => new Date(day.getFullYear(), day.getMonth() + 1, 0)
const relatives = dictionary('relative'),
  spans = dictionary('spans'),
  counts = dictionary('counts')
export function weekdayDate(now: Date, weekday: number, next = false, past = false): Date {
  if (next) return addDays(now, -((now.getDay() + 6) % 7) + 7 + ((weekday + 6) % 7))
  if (past) return addDays(now, -((now.getDay() - weekday + 7) % 7 || 7))
  return addDays(now, (weekday - now.getDay() + 7) % 7)
}
function date(now: Date, day: number, month: number, year?: number): Date | null {
  if (day < 1 || day > 31 || month < 1 || month > 12) return null
  for (let y = year ?? now.getFullYear(); y <= (year ?? now.getFullYear() + 8); y++) {
    const value = new Date(y, month - 1, day)
    if (value.getMonth() === month - 1 && value.getDate() === day && (year !== undefined || value >= now)) return value
  }
  return null
}
function ordinal(now: Date, day: number): Date | null {
  if (day < 1 || day > 31) return null
  for (let offset = 0; offset < 24; offset++) {
    const value = new Date(now.getFullYear(), now.getMonth() + offset, day)
    if (value.getDate() === day && value >= now) return value
  }
  return null
}
const digit = (w: Word[], i: number): number | null => (/^\d+$/.test(key(w, i)) ? Number(key(w, i)) : null)
function ordinalEnd(w: Word[], i: number): number {
  if (digit(w, i) === null) return 0
  return is(key(w, i + 1), grammar.ordinal) ? i + 2 : i + 1
}
type AddDay = (a: number, b: number, from: Date, certainty?: number, extra?: Partial<Day>) => void
interface CalendarRead { w: Word[]; input: CalendarInput; now: Date; out: Piece<Day>[]; guards: Piece[]; workdays: number[]; dayFirst: boolean; add: AddDay }
export function readDays(w: Word[], input: CalendarInput, guards: Piece[], dayFirst: boolean): Piece<Day>[] {
  const now = midnight(input.now),
    out: Piece<Day>[] = []
  const workdays = input.workdays?.length ? input.workdays : [1, 2, 3, 4, 5]
  const add = (a: number, b: number, from: Date, certainty = confidence.named, extra: Partial<Day> = {}) => {
    if (!Number.isFinite(+from)) return
    b = phrase(w, b, 'solar') || b
    if (is(key(w, a - 1), grammar.article)) a--
    if (phrase(w, a - 1, grammar.lunarStart)) a--
    a = prefix(w, prefix(w, a))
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
  const c: CalendarRead = { w, input, now, out, guards, workdays, dayFirst, add }
  for (let i = 0; i < w.length; i++) {
    if (w[i].opaque || guards.some((guard) => i >= guard.a && i < guard.b)) continue
    readRelativeDay(c, i)
    readDateOffset(c, i)
    readNumericDate(c, i)
    readNamedMonth(c, i)
    readWeekday(c, i)
    readOrdinalDate(c, i)
    readRankedWeekday(c, i)
    readPartDay(c, i)
  }
  joinDescriptiveDate(c)
  joinDayCandidates(c)
  out.push(...readLunar(w, input), ...readPositions(w, input), ...readWeekdayLists(w, input))
  return uncovered(out, guards)
}
function readRelativeDay(c: CalendarRead, i: number): void {
  const { w, input, now, add } = c
  const relative = lookup(w, i, relatives)
  if (relative && !(phrase(w, i, 'ambiguousTomorrow') && w[i].raw === w[i].folded && i > 0 && !lookup(w, i - 1, dictionary('parts'))) && !(phrase(w, i, grammar.every) && lookup(w, i + 1, weekdays)) && !lookup(w, i, dictionary('repeats')) && !(is(key(w, i), grammar.bareTomorrow) && is(key(w, i + 1), 'someday')))
    add(i, relative.end, addDays(now, relative.value), confidence.marked, {
      ...{
        past: relative.value < 0,
      },
    })
  const span = lookup(w, i, spans)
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
    add(i, span.end, from, confidence.context, {
      to: to,
      span: kind as Day['span'],
      certain: false,
    })
  }
}
function readDateOffset(c: CalendarRead, i: number): void {
  const { w, now, workdays, add } = c
  const endMonth = phrase(w, i, grammar.monthEnd)
  if (endMonth) add(i, endMonth, monthEnd(now), confidence.explicit)
  const endWeek = phrase(w, i, grammar.weekEnd)
  if (endWeek) {
    let end = addDays(now, (7 - now.getDay()) % 7)
    while (!workdays.includes(end.getDay())) end = addDays(end, -1)
    if (end < now) end = addDays(end, 7)
    add(i, endWeek, end, confidence.explicit)
  }
  // Calendar quantities advance dates, never a fixed number of milliseconds.
  const inEnd = phrase(w, i, grammar.inWords),
    quantityStart = inEnd || i
  const count = num(w, quantityStart),
    unit = units[key(w, quantityStart + 1)]
  const fromNow = phrase(w, quantityStart + 2, grammar.fromNow)
  if (count !== null && unit >= 1440 && (inEnd || fromNow)) {
    add(i, fromNow || quantityStart + 2, addDays(now, (count * unit) / 1440), confidence.explicit)
  }
  const weekFrom = phrase(w, i, grammar.weekFrom)
  if (weekFrom) {
    const weekday = lookup(w, weekFrom, weekdays),
      relative = lookup(w, weekFrom, relatives)
    if (weekday)
      add(i, weekday.end, addDays(weekdayDate(now, weekday.value), 7), confidence.certain)
    else if (relative) add(i, relative.end, addDays(now, relative.value + 7), confidence.certain)
  }
}
function readNumericDate(c: CalendarRead, i: number): void {
  const { w, input, now, dayFirst, add } = c
  const k = key(w, i)
  const n = digit(w, i)
  if (n !== null) {
    let value: Date | null = null,
      end = i
    if (k.length === 4 && key(w, i + 1) === '-' && digit(w, i + 2) !== null && key(w, i + 3) === '-') {
      value = date(now, digit(w, i + 4)!, digit(w, i + 2)!, n)
      end = i + 5
    }
    const other = digit(w, i + 2),
      separator = key(w, i + 1)
    if (other !== null && (separator === '/' || separator === '-' && n > 12 && n <= 31 && other <= 12 && !is(key(w, i + 3), grammar.am) && !is(key(w, i + 3), grammar.pm) && !is(key(w, i + 3), grammar.clockUnits) && key(w, i + 3) !== ':' || separator === '.' && (key(w, i + 3) === '.' || n > 12 && other <= 12))) {
      const firstDay = w[i].locale > 0 || dayFirst || input.dayFirst || separator === '.' || n > 12 || is(key(w, i - 1), grammar.dateDay)
      const year = key(w, i + 3) === '/' && /^\d{2}(?:\d{2})?$/.test(key(w, i + 4)) ? (digit(w, i + 4)! < 100 ? 2000 + digit(w, i + 4)! : digit(w, i + 4)!) : undefined
      value = other > 12 ? date(now, other, n, year) : date(now, firstDay ? n : other, firstDay ? other : n, year)
      end = i + (year ? 5 : separator === '.' && key(w, i + 3) === '.' ? 4 : 3)
    }
    if (value && !phrase(w, end, grammar.lunar) && !(n === 24 && other === 7 && separator === '/')) add(i, end, value, confidence.certain)
  }
}
function adjacentMonthDay(w: Word[], i: number, monthEndIndex: number) {
  let a = i,
    end = monthEndIndex,
    day: number | null = null
  // The day adjacent to a month must be a digit, never an article, number word, or clock.
  let before = i - 1
  if (is(key(w, before), grammar.of)) before--
  if (is(key(w, before), grammar.ordinal)) before--
  if (
    digit(w, before) !== null &&
    digit(w, before)! <= 31 &&
    digit(w, before)! >= 1 &&
    ![':', '.'].includes(key(w, before - 1)) &&
    !is(key(w, before - 1), grammar.clockOnlyMarkers) &&
    !(is(key(w, before - 1), grammar.clockUnits) && w[before - 1].b === w[before].a) &&
    !is(key(w, i - 1), grammar.dateDay) &&
    !is(key(w, before - 1), 'numberedNouns')
  ) {
    day = digit(w, before)
    a = before
  } else {
    if (key(w, end) === '.') end++
    day = digit(w, end)
    if (day !== null) end = ordinalEnd(w, end)
  }
  return { a, end, day }
}
function readNamedMonth(c: CalendarRead, i: number): void {
  const { w, now, workdays, add } = c
  const month = lookup(w, i, months)
  if (month && !phrase(w, i, grammar.nextMonth)) {
    let { a, end, day } = adjacentMonthDay(w, i, month.end)
    const dayIsClock =
      is(key(w, end), grammar.am) ||
      is(key(w, end), grammar.pm) ||
      key(w, end) === ':' ||
      is(key(w, end), grammar.clockUnits) ||
      ['.', ':'].includes(key(w, a - 1)) ||
      (a > 0 && is(key(w, a - 1), grammar.clockUnits) && w[a - 1].b === w[a].a)
    if (day !== null && day >= 1 && day <= 31 && !dayIsClock) {
      const comma = key(w, end) === ','
      if (comma) end++
      let year: number | undefined
      if (/^\d{4}$/.test(key(w, end))) {
        year = digit(w, end)!
        end++
      } else if (comma) end--
      const value = date(now, day, month.value, year)
      if (value && !phrase(w, end, grammar.lunar)) add(a, end, value, confidence.certain)
      if (value && a === i && ['-', '–', '—'].includes(key(w, end)) && digit(w, end + 1) !== null) {
        const last = date(now, digit(w, end + 1)!, month.value, year)
        if (last)
          add(a, end + 2, value, confidence.composite, {
            ...{ range: true },
            to: last,
            span: 'day',
          })
      }
      if (value && a > 1 && is(key(w, a - 1), grammar.rangeDay) && digit(w, a - 2) !== null) {
        const first = date(now, digit(w, a - 2)!, month.value, year)
        if (first)
          add(a - 2, end, first, confidence.composite, {
            ...{ range: true },
            to: value,
            span: 'day',
          })
      }
    } else if (
      is(key(w, i - 1), grammar.inWords) ||
      is(key(w, i - 1), grammar.by) ||
      is(key(w, i - 1), grammar.before) || w[i].locale > 0
    ) {
      let first = new Date(now.getFullYear(), month.value - 1, 1)
      let working = first
      while (!workdays.includes(working.getDay())) working = addDays(working, 1)
      if (working < now) first = new Date(now.getFullYear() + 1, month.value - 1, 1)
      const yearEnd = lookup(w, month.end, spans)
      add(i, yearEnd?.value === 'year' ? yearEnd.end : month.end, first, confidence.context, {
        to: monthEnd(first),
        span: 'month',
        certain: false,
      })
    }
  }
}
function readWeekday(c: CalendarRead, i: number): void {
  const { w, now, add } = c
  const k = key(w, i)
  const weekday =
    lookup(w, i, weekdays) ||
    (pluralBase(k) !== undefined ? { end: i + 1, value: weekdays[pluralBase(k)!] } : null)
  if (weekday) {
    let a = i,
      end = weekday.end,
      next = is(key(w, i - 1), grammar.next),
      past = is(key(w, i - 1), grammar.last)
    if (next || past || is(key(w, i - 1), grammar.current)) a--
    if (i >= 2 && phrase(w, i - 2, grammar.coming) === i) a -= 2
    const suffix = phrase(w, end, grammar.nextWeekSuffix)
    if (suffix) {
      next = true
      end = suffix
      if (phrase(w, end, grammar.delayAfter)) end = phrase(w, end, grammar.delayAfter)
    }
    if (phrase(w, end, grammar.daySuffix)) end = phrase(w, end, grammar.daySuffix)
    const preceding = lookup(w, a - 2, spans)
    if (preceding?.end === a && preceding.value === 'week+1') {
      next = true
      a -= 2
    }
    let value = weekdayDate(now, weekday.value, next, past)
    if (suffix && end > suffix) value = addDays(value, 7)
    let dayIndex = is(key(w, end), grammar.article) ? end + 1 : end
    const number = digit(w, dayIndex),
      ordinalSuffix = is(key(w, dayIndex + 1), grammar.ordinal)
    const clearHour = w.some(
      (_, j) =>
        j !== dayIndex &&
        digit(w, j) !== null &&
        (is(key(w, j + 1), grammar.am) ||
          is(key(w, j + 1), grammar.pm) ||
          key(w, j + 1) === ':' ||
          is(key(w, j + 1), grammar.clockUnits) ||
          is(key(w, j - 1), grammar.clockMarkers)),
    )
    if (
      number !== null &&
      number >= 1 &&
      number <= 31 &&
      (number >= 13 || clearHour || ordinalSuffix) &&
      !counts.includes(key(w, dayIndex + 1)) &&
      !units[key(w, dayIndex + 1)] &&
      ![':', '.', '-', '/'].includes(key(w, dayIndex + 1)) &&
      !is(key(w, dayIndex + 1), grammar.am) &&
      !is(key(w, dayIndex + 1), grammar.pm) &&
      !is(key(w, dayIndex + 1), grammar.clockUnits)
    ) {
      const upcoming = ordinal(now, number)
      if (upcoming && (ordinalSuffix || upcoming.getDay() === weekday.value)) {
        value = upcoming
        end = ordinalEnd(w, dayIndex)
      }
    }
    const fixedName = grammar.terms('fixedWeekdays').some(form => { const tokens = form.split(' '); return tokens.some((_, offset) => tokens.every((token, n) => w[i - offset + n]?.raw === token)) })
    if (fixedName) return
    const nearClock = digit(w, end) !== null || is(key(w, end), grammar.clockMarkers) || !!lookup(w, end, dictionary('parts')) || end === w.length
    add(a, end, value, nearClock ? confidence.named + 1 : confidence.named, { ...{ weekday: weekday.value, past: past } })
  }
}
function readOrdinalDate(c: CalendarRead, i: number): void {
  const { w, now, out, guards, add } = c
  const n = digit(w, i)
  const afterOrdinal = ordinalEnd(w, i)
  if (afterOrdinal && is(key(w, i + 1), grammar.ordinal)) {
    const afterOf = is(key(w, afterOrdinal), grammar.of) ? afterOrdinal + 1 : afterOrdinal
    const nextMonth = phrase(w, afterOf, grammar.nextMonth),
      everyMonth = phrase(w, afterOf, grammar.everyMonth)
    if (nextMonth || everyMonth) {
      let value = new Date(now.getFullYear(), now.getMonth() + 1, n!)
      if (everyMonth && n! >= now.getDate()) value = new Date(now.getFullYear(), now.getMonth(), n!)
      add(i, nextMonth || everyMonth, value, confidence.certain)
    } else if (
      is(key(w, i - 1), grammar.article) &&
      (afterOrdinal === w.length ||
        /^\W$/u.test(key(w, afterOrdinal)) ||
        is(key(w, afterOrdinal), grammar.clockMarkers) ||
        digit(w, afterOrdinal) !== null)
    ) {
      const value = ordinal(now, n!)
      if (value) add(i - 1, afterOrdinal, value, confidence.explicit)
    }
  }
  const dateDay = phrase(w, i, grammar.dateDay)
  if (
    dateDay &&
    digit(w, dateDay) !== null &&
    !is(key(w, i - 1), grammar.every) &&
    !phrase(w, i - 1, grammar.allDay) &&
    (digit(w, i - 1) === null || guards.some(p => i - 1 >= p.a && i - 1 < p.b) || w[i - 2]?.b === w[i - 1]?.a && (key(w, i - 2) === ':' || is(key(w, i - 2), grammar.clockUnits))) && !is(key(w, dateDay + 1), grammar.clockUnits) && key(w, dateDay + 1) !== ':'
  ) {
    const nextMonth = phrase(w, dateDay + 1, grammar.nextMonth)
    const value = nextMonth
      ? new Date(now.getFullYear(), now.getMonth() + 1, digit(w, dateDay)!)
      : ordinal(now, digit(w, dateDay)!)
    const numeric = out.find(candidate => candidate.a >= i && candidate.a <= dateDay && candidate.b > dateDay + 1)
    const thisMonth = lookup(w, dateDay + 1, spans)
    if (value && !numeric) add(i, nextMonth || (thisMonth?.value === 'month' ? thisMonth.end : dateDay + 1), value, nextMonth ? confidence.certain : confidence.marked)
  }
}
function readRankedWeekday(c: CalendarRead, i: number): void {
  const { w, now, add } = c
  const rank = num(w, i),
    rankedDay = lookup(w, i + 1, weekdays)
  if (rank !== null && rankedDay && is(key(w, rankedDay.end), grammar.of)) {
    const rankedMonth = lookup(w, rankedDay.end + 1, months)
    if (rankedMonth) {
      for (let year = now.getFullYear(); year < now.getFullYear() + 3; year++) {
        const first = new Date(year, rankedMonth.value - 1, 1),
          last = monthEnd(first)
        const value =
          rank < 0
            ? addDays(last, -((last.getDay() - rankedDay.value + 7) % 7))
            : addDays(first, ((rankedDay.value - first.getDay() + 7) % 7) + (rank - 1) * 7)
        if (value >= now) {
          add(is(key(w, i - 1), grammar.article) ? i - 1 : i, rankedMonth.end, value, confidence.composite)
          break
        }
      }
    }
  }
}
function readPartDay(c: CalendarRead, i: number): void {
  const { w, now, add } = c
  const paired = lookup(w, i, partDays)
  if (paired)
    add(
      i + paired.value[2],
      paired.end,
      addDays(now, paired.value[1]),
      confidence.marked,
    )
}
function joinDescriptiveDate(c: CalendarRead): void {
  const { w, out } = c
  // A descriptive weekday and an explicit date are one piece, including their punctuation and day marker.
  for (const explicit of [...out].filter(
    (candidate) => candidate.confidence >= confidence.explicit && !candidate.value.range,
  )) {
    for (const weekday of out.filter((candidate) => candidate.value.weekday !== undefined)) {
      if (weekday.a >= explicit.a || weekday.b > explicit.b || explicit.a - weekday.b > 2) continue
      const between = w.slice(Math.min(weekday.b, explicit.a), explicit.a)
      if (!between.every((word) => word.key === ',' || is(word.key, grammar.article) || is(word.key, grammar.dateDay)))
        continue
      out.push({ ...explicit, a: weekday.a, confidence: confidence.composite })
    }
  }
}
function joinDayCandidates(c: CalendarRead): void {
  const { w, out } = c
  // Join complete day candidates, leaving clock ranges to the hour reader.
  const singles = out.filter(
    (candidate) => candidate.value.span === 'day' && !candidate.value.range,
  )
  for (const first of singles) {
    let end = first.b,
      dates = [first.value.from],
      finish = first
    while (end < w.length) {
      const join = is(key(w, end), grammar.rangeDay) || key(w, end) === ','
      const next = singles.filter((candidate) => (candidate.a === end + (join ? 1 : 0) || candidate.a === end - 1 && candidate.b > end + 1 && is(key(w, end - 1), grammar.every))).sort((a, b) => b.b - a.b)[0]
      if (!next) break
      dates.push(next.value.from)
      end = next.b
      finish = next
    }
    if (dates.length < 2) continue
    const range = is(key(w, first.a - 1), grammar.between) || w.slice(first.b, end).some(word => ['-', '–', '—', '/'].includes(word.key) || is(word.key, 'rangeKeep'))
    const unordered = !range || w.slice(first.b, end).some((word) => word.key === '/')
    const from = unordered ? [...dates].sort((a, b) => +a - +b)[0] : first.value.from
    let start = first.a
    if (is(key(w, start - 1), grammar.rangeStart) || is(key(w, start - 1), grammar.between)) start--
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
          range,
          weekdays:
            first.value.weekday !== undefined &&
            finish.value.weekday !== undefined
              ? dates.map((day) => day.getDay())
              : undefined,
        },
        confidence.composite,
        range,
      ),
    )
  }
}
function readPositions(w: Word[], input: CalendarInput): Piece<Day>[] {
  const out: Piece<Day>[] = [], now = midnight(input.now)
  for (let i = 0; i < w.length; i++) {
    const position = lookup(w, i, dictionary('positions'))
    if (!position || lookup(w, position.end, dictionary('lunarMonths'))) continue
    const unit = lookup(w, position.end, dictionary('spanUnits')), month = lookup(w, position.end, months)
    if (!unit && !month) continue
    const span = lookup(w, position.end, spans), kind = unit?.value ?? 'month'
    if (kind !== 'month' && kind !== 'week' || kind === 'week' && position.value === 'end') continue
    const shift = span ? Number(span.value.split('+')[1] ?? 0) : 0
    let end = span?.end ?? month?.end ?? unit!.end
    const explicitCurrent = !!phrase(w, end, grammar.daySuffix)
    if (explicitCurrent) end = phrase(w, end, grammar.daySuffix)
    let from = kind === 'month' ? new Date(now.getFullYear(), month && !span ? month.value - 1 : now.getMonth() + shift, 1)
      : addDays(now, -((now.getDay() - (input.weekStart ?? 1) + 7) % 7) + shift * 7)
    if (position.value === 'middle') from = kind === 'month' ? new Date(from.getFullYear(), from.getMonth(), 15) : addDays(from, 2)
    if (position.value === 'end') from = kind === 'month' ? monthEnd(from) : addDays(from, 5)
    if (position.value === 'start') {
      const workdays = input.workdays?.length ? input.workdays : [1, 2, 3, 4, 5]
      while (!workdays.includes(from.getDay())) from = addDays(from, 1)
    }
    if (from < now && !explicitCurrent && !span && !month) from = kind === 'week' ? addDays(from, 7) : new Date(from.getFullYear(), from.getMonth() + 1, from.getDate())
    out.push(piece('day', i, end, { from, to: from, span: 'day', certain: true }, kind === 'week' ? confidence.context : confidence.explicit))
  }
  return out
}
function readWeekdayLists(w: Word[], input: CalendarInput): Piece<Day>[] {
  const out: Piece<Day>[] = []
  for (let i = 0; i < w.length; i++) {
    const first = lookup(w, i, weekdays)
    if (!first || w[i].locale === 0) continue
    const values = [first.value]
    let end = first.end
    while ([',', '&'].includes(key(w, end)) || is(key(w, end), grammar.join)) {
      const next = lookup(w, end + 1, weekdays), n = digit(w, end + 1)
      if (next) { values.push(next.value); end = next.end }
      else if (n !== null && n >= 2 && n <= 7 && !is(key(w, end + 2), grammar.clockUnits)) { values.push(n - 1); end += 2 }
      else break
    }
    if (values.length < 2) continue
    const from = values.map(n => weekdayDate(midnight(input.now), n)).sort((a, b) => +a - +b)[0]
    out.push(piece('day', i, end, { from, to: from, span: 'day', certain: true, weekdays: values }, confidence.composite))
  }
  return out
}
export function readQueryDays(w: Word[], input: CalendarInput, guards: Piece[], dayFirst: boolean): Piece<Day>[] {
  const between = w.some((_, i) => phrase(w, i, grammar.between))
  const out = readDays(w, input, guards, dayFirst).filter(
    (candidate) =>
      !candidate.value.range || !candidate.value.weekdays || between,
  )
  for (const candidate of out) {
    candidate.keep = false
    if (candidate.value.range) candidate.value.span = 'days'
  }
  const now = midnight(input.now)
  const add = (a: number, b: number, from: Date, certainty = confidence.named, extra: Partial<Day> = {}) => {
    out.push(
      piece(
        'day',
        prefix(w, a),
        b,
        {
          span: 'day',
          certain: true,
          ...extra,
          from: midnight(from),
          to: midnight(extra.to ?? from),
        },
        certainty,
      ),
    )
  }
  for (let i = 0; i < w.length; i++) {
    if (w[i].opaque || guards.some((guard) => i >= guard.a && i < guard.b)) continue
    readQuerySpan(w, i, input, now, add)
  }
  for (const candidate of [...out]) {
    const before = key(w, candidate.a - 1),
      marker = key(w, candidate.a)
    const starts = is(before, grammar.by) || is(before, grammar.before) ? candidate.a - 1 : candidate.a
    if (
      !is(before, grammar.by) &&
      !is(before, grammar.before) &&
      !is(marker, grammar.by) &&
      !is(marker, grammar.before)
    )
      continue
    if (candidate.value.span !== 'day') continue
    const strict = is(before, grammar.before) || is(marker, grammar.before)
    const to = strict
      ? new Date(Math.max(+now, +addDays(candidate.value.from, -1)))
      : candidate.value.from
    out.push(
      piece(
        'day',
        starts,
        candidate.b,
        { ...candidate.value, from: now, to: to, span: 'days' },
        confidence.composite,
      ),
    )
  }
  return uncovered(out, guards)
}
function readQuerySpan(w: Word[], i: number, input: CalendarInput, now: Date, add: AddDay): void {
  const n = digit(w, i)
  const month = lookup(w, i, months)
  if (month) {
    let first = new Date(now.getFullYear(), month.value - 1, 1)
    if (month.value < now.getMonth() + 1)
      first = new Date(now.getFullYear() + 1, month.value - 1, 1)
    const yearEnd = lookup(w, month.end, spans)
      add(i, yearEnd?.value === 'year' ? yearEnd.end : month.end, first, confidence.context, {
      to: monthEnd(first),
      span: 'month',
      certain: false,
    })
  }
  if (n !== null && n >= 1900 && n <= 2100)
    add(i, i + 1, new Date(n, 0, 1), confidence.marked, {
      to: new Date(n, 11, 31),
      span: 'year',
      certain: false,
    })
  const spanUnit = lookup(w, i, dictionary('spanUnits')),
    spanEnd = spanUnit?.end
  if (spanEnd && (is(key(w, i - 1), grammar.queryCurrent) || is(key(w, i - 1), grammar.last))) {
    const past = is(key(w, i - 1), grammar.last),
      position = spanUnit?.value
    if (position === 'week') {
      const from = addDays(now, -((now.getDay() - (input.weekStart ?? 1) + 7) % 7) - (past ? 7 : 0))
      add(past ? i - 1 : i, spanEnd, from, confidence.marked, {
        to: addDays(from, 6),
        span: 'week',
        certain: false,
      })
    } else if (position === 'month') {
      const from = new Date(now.getFullYear(), now.getMonth() - (past ? 1 : 0), 1)
      add(past ? i - 1 : i, spanEnd, from, confidence.marked, {
        to: monthEnd(from),
        span: 'month',
        certain: false,
      })
    } else if (position === 'year') {
      const year = now.getFullYear() - (past ? 1 : 0)
      add(past ? i - 1 : i, spanEnd, new Date(year, 0, 1), confidence.marked, {
        to: new Date(year, 11, 31),
        span: 'year',
        certain: false,
      })
    }
  }
  const next = phrase(w, i, grammar.nextCount)
  if (next) {
    const amount = num(w, next),
      unit = units[key(w, next + 1)]
    if (amount !== null && unit >= 1440)
      add(i, next + 2, now, confidence.composite, {
        to: addDays(now, (amount * unit) / 1440 - 1),
        span: 'days',
        certain: false,
      })
  }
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
