import * as grammar from './words'
import * as confidence from './pieces'
import { addDays, isoDate } from '../dates'
import { lunarToSolar } from '../lunar'
import { dictionary, months, units, weekdays, partDays, is, pluralBase } from './words'
import { key, lookup, num, phrase, uncovered, piece, prefix, type Piece, type Word } from './pieces'
export interface Day {
  _sentence_from: Date
  _sentence_to: Date
  _sentence_span: 'day' | 'days' | 'weekend' | 'week' | 'month' | 'year'
  _sentence_certain: boolean
  _sentence_weekdays?: number[]
  _sentence_weekday?: number
  _sentence_past?: boolean
  _sentence_range?: boolean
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
export function readDays(w: Word[], input: CalendarInput, guards: Piece[], dayFirst: boolean): Piece<Day>[] {
  const now = midnight(input.now),
    out: Piece<Day>[] = []
  const workdays = input.workdays?.length ? input.workdays : [1, 2, 3, 4, 5]
  const add = (a: number, b: number, from: Date, certainty = confidence.named, extra: Partial<Day> = {}) => {
    if (!Number.isFinite(+from)) return
    if (is(key(w, a - 1), grammar.article)) a--
    a = prefix(w, prefix(w, a))
    out.push(
      piece(
        'day',
        a,
        b,
        {
          _sentence_span: 'day',
          _sentence_certain: true,
          ...extra,
          _sentence_from: midnight(from),
          _sentence_to: midnight(extra._sentence_to ?? from),
        },
        certainty,
        extra._sentence_range,
      ),
    )
  }
  for (let i = 0; i < w.length; i++) {
    if (w[i]._sentence_opaque || guards.some((guard) => i >= guard.a && i < guard.b)) continue
    const k = key(w, i),
      n = digit(w, i)
    const relative = lookup(w, i, relatives)
    if (relative)
      add(i, relative._sentence_end, addDays(now, relative._sentence_value), confidence.marked, {
        ...{
          _sentence_past: relative._sentence_value < 0,
        },
      })
    const span = lookup(w, i, spans)
    if (span) {
      const [kind, offset] = span._sentence_value.split('+'),
        shift = Number(offset || 0)
      let from = now,
        to = now
      if (kind === 'week') {
        from = addDays(now, -((now.getDay() - (input.weekStart ?? 1) + 7) % 7) + shift * 7)
        to = addDays(from, 6)
      }
      if (kind === 'weekend') {
        from = weekdayDate(now, 6)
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
      add(i, span._sentence_end, from, confidence.context, {
        _sentence_to: to,
        _sentence_span: kind as Day['_sentence_span'],
        _sentence_certain: false,
      })
    }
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
        add(i, weekday._sentence_end, addDays(weekdayDate(now, weekday._sentence_value), 7), confidence.certain)
      else if (relative) add(i, relative._sentence_end, addDays(now, relative._sentence_value + 7), confidence.certain)
    }
    if (n !== null) {
      let value: Date | null = null,
        end = i
      if (k.length === 4 && key(w, i + 1) === '-' && digit(w, i + 2) !== null && key(w, i + 3) === '-') {
        value = date(now, digit(w, i + 4)!, digit(w, i + 2)!, n)
        end = i + 5
      }
      const other = digit(w, i + 2),
        separator = key(w, i + 1)
      if (other !== null && (separator === '/' || (separator === '.' && key(w, i + 3) === '.'))) {
        const firstDay = dayFirst || input.dayFirst || separator === '.' || n > 12 || is(key(w, i - 1), grammar.dateDay)
        const year = key(w, i + 3) === '/' && /^\d{4}$/.test(key(w, i + 4)) ? digit(w, i + 4)! : undefined
        value = other > 12 ? date(now, other, n, year) : date(now, firstDay ? n : other, firstDay ? other : n, year)
        end = i + (year ? 5 : separator === '.' ? 4 : 3)
      }
      if (value && !(n === 24 && other === 7 && separator === '/')) add(i, end, value, confidence.certain)
    }
    const month = lookup(w, i, months)
    if (month) {
      let a = i,
        end = month._sentence_end,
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
        !is(key(w, i - 1), grammar.dateDay)
      ) {
        day = digit(w, before)
        a = before
      } else {
        if (key(w, end) === '.') end++
        day = digit(w, end)
        if (day !== null) end = ordinalEnd(w, end)
      }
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
        const value = date(now, day, month._sentence_value, year)
        if (value) add(a, end, value, confidence.explicit)
        if (value && a === i && ['-', '–', '—'].includes(key(w, end)) && digit(w, end + 1) !== null) {
          const last = date(now, digit(w, end + 1)!, month._sentence_value, year)
          if (last)
            add(a, end + 2, value, confidence.composite, {
              ...{ _sentence_range: true },
              _sentence_to: last,
              _sentence_span: 'day',
            })
        }
        if (value && a > 1 && is(key(w, a - 1), grammar.rangeDay) && digit(w, a - 2) !== null) {
          const first = date(now, digit(w, a - 2)!, month._sentence_value, year)
          if (first)
            add(a - 2, end, first, confidence.composite, {
              ...{ _sentence_range: true },
              _sentence_to: value,
              _sentence_span: 'day',
            })
        }
      } else if (
        is(key(w, i - 1), grammar.inWords) ||
        is(key(w, i - 1), grammar.by) ||
        is(key(w, i - 1), grammar.before)
      ) {
        let first = new Date(now.getFullYear(), month._sentence_value - 1, 1)
        let working = first
        while (!workdays.includes(working.getDay())) working = addDays(working, 1)
        if (working < now) first = new Date(now.getFullYear() + 1, month._sentence_value - 1, 1)
        add(i, month._sentence_end, first, confidence.context, {
          _sentence_to: monthEnd(first),
          _sentence_span: 'month',
          _sentence_certain: false,
        })
      }
    }
    const weekday =
      lookup(w, i, weekdays) ||
      (pluralBase(k) !== undefined ? { _sentence_end: i + 1, _sentence_value: weekdays[pluralBase(k)!] } : null)
    if (weekday) {
      let a = i,
        end = weekday._sentence_end,
        next = is(key(w, i - 1), grammar.next),
        past = is(key(w, i - 1), grammar.last)
      if (next || past || is(key(w, i - 1), grammar.current)) a--
      if (i >= 2 && phrase(w, i - 2, grammar.coming) === i) a -= 2
      const suffix = phrase(w, end, grammar.nextWeekSuffix)
      if (suffix) {
        next = true
        end = suffix
      }
      if (phrase(w, end, grammar.daySuffix)) end = phrase(w, end, grammar.daySuffix)
      const preceding = lookup(w, a - 2, spans)
      if (preceding?._sentence_end === a && preceding._sentence_value === 'week+1') {
        next = true
        a -= 2
      }
      let value = weekdayDate(now, weekday._sentence_value, next, past)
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
        if (upcoming?.getDay() === weekday._sentence_value) {
          value = upcoming
          end = ordinalEnd(w, dayIndex)
        }
      }
      add(a, end, value, confidence.named, { ...{ _sentence_weekday: weekday._sentence_value, _sentence_past: past } })
    }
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
      !phrase(w, i - 1, grammar.allDay)
    ) {
      const nextMonth = phrase(w, dateDay + 1, grammar.nextMonth)
      const value = nextMonth
        ? new Date(now.getFullYear(), now.getMonth() + 1, digit(w, dateDay)!)
        : ordinal(now, digit(w, dateDay)!)
      if (value) add(i, nextMonth || dateDay + 1, value, nextMonth ? confidence.certain : confidence.marked)
    }
    const rank = num(w, i),
      rankedDay = lookup(w, i + 1, weekdays)
    if (rank !== null && rankedDay && is(key(w, rankedDay._sentence_end), grammar.of)) {
      const rankedMonth = lookup(w, rankedDay._sentence_end + 1, months)
      if (rankedMonth) {
        for (let year = now.getFullYear(); year < now.getFullYear() + 3; year++) {
          const first = new Date(year, rankedMonth._sentence_value - 1, 1),
            last = monthEnd(first)
          const value =
            rank < 0
              ? addDays(last, -((last.getDay() - rankedDay._sentence_value + 7) % 7))
              : addDays(first, ((rankedDay._sentence_value - first.getDay() + 7) % 7) + (rank - 1) * 7)
          if (value >= now) {
            add(is(key(w, i - 1), grammar.article) ? i - 1 : i, rankedMonth._sentence_end, value, confidence.composite)
            break
          }
        }
      }
    }
    const paired = lookup(w, i, partDays)
    if (paired)
      add(
        i + paired._sentence_value[2],
        paired._sentence_end,
        addDays(now, paired._sentence_value[1]),
        confidence.marked,
      )
  }
  // A descriptive weekday and an explicit date are one piece, including their punctuation and day marker.
  for (const explicit of [...out].filter(
    (candidate) => candidate._sentence_confidence >= confidence.explicit && !candidate._sentence_value._sentence_range,
  )) {
    for (const weekday of out.filter((candidate) => candidate._sentence_value._sentence_weekday !== undefined)) {
      if (weekday.a >= explicit.a || weekday.b > explicit.b || explicit.a - weekday.b > 2) continue
      const between = w.slice(Math.min(weekday.b, explicit.a), explicit.a)
      if (!between.every((word) => word.key === ',' || is(word.key, grammar.article) || is(word.key, grammar.dateDay)))
        continue
      out.push({ ...explicit, a: weekday.a, _sentence_confidence: confidence.composite })
    }
  }
  // Join complete day candidates, leaving clock ranges to the hour reader.
  {
    const singles = out.filter(
      (candidate) => candidate._sentence_value._sentence_span === 'day' && !candidate._sentence_value._sentence_range,
    )
    for (const first of singles) {
      let end = first.b,
        dates = [first._sentence_value._sentence_from],
        finish = first
      while (is(key(w, end), grammar.rangeDay)) {
        const next = singles.filter((candidate) => candidate.a === end + 1).sort((a, b) => b.b - a.b)[0]
        if (!next) break
        dates.push(next._sentence_value._sentence_from)
        end = next.b
        finish = next
      }
      if (dates.length < 2) continue
      const unordered = w.slice(first.b, end).some((word) => word.key === '/')
      const from = unordered ? [...dates].sort((a, b) => +a - +b)[0] : first._sentence_value._sentence_from
      let start = first.a
      if (is(key(w, start - 1), grammar.rangeStart) || is(key(w, start - 1), grammar.between)) start--
      out.push(
        piece(
          'day',
          start,
          end,
          {
            ...finish._sentence_value,
            _sentence_from: from,
            _sentence_to: dates[dates.length - 1],
            _sentence_span: 'day',
            _sentence_range: true,
            _sentence_weekdays:
              first._sentence_value._sentence_weekday !== undefined &&
              finish._sentence_value._sentence_weekday !== undefined
                ? dates.map((day) => day.getDay())
                : undefined,
          },
          confidence.composite,
          true,
        ),
      )
    }
  }
  // Lunar dates retain their written form; conversion uses the existing Vietnamese calendar engine.
  for (let i = 0; i < w.length; i++) {
    const lunarPrefix = phrase(w, i, grammar.lunarPrefix),
      lunarStart = phrase(w, i, grammar.lunarStart)
    const lunarDay = phrase(w, i, grammar.lunarDay),
      lunarMonth = phrase(w, i, grammar.lunarMonth)
    let day: number | null = null,
      month: number | null = null,
      end = i
    const numeric = out.find((candidate) => candidate.a === i && phrase(w, candidate.b, grammar.lunar))
    if (numeric) {
      day = digit(w, i)
      month = digit(w, i + 2)
      end = phrase(w, numeric.b, grammar.lunar)
    }
    if (lunarPrefix && digit(w, lunarPrefix) !== null && key(w, lunarPrefix + 1) === '/') {
      day = digit(w, lunarPrefix)
      month = digit(w, lunarPrefix + 2)
      end = lunarPrefix + 3
    }
    if (lunarDay) {
      const found = phrase(w, lunarDay, grammar.lunarMonth)
      if (found) {
        day = 15
        month = lookup(w, lunarDay, dictionary('lunarMonths'))!._sentence_value
        end = found
      }
    }
    if (lunarMonth) {
      day = 1
      month = lookup(w, i, dictionary('lunarMonths'))!._sentence_value
      end = lunarMonth
    }
    if (lunarStart && digit(w, lunarStart) !== null) {
      const found = lookup(w, lunarStart + 1, months)
      if (found && phrase(w, found._sentence_end, grammar.lunar)) {
        day = digit(w, lunarStart)
        month = found._sentence_value
        end = phrase(w, found._sentence_end, grammar.lunar)
      }
    }
    if (day === null || month === null) continue
    for (let year = now.getFullYear() - 1; year <= now.getFullYear() + 2; year++) {
      const solar = lunarToSolar(day, month, year, false)
      if (!solar) continue
      const value = new Date(solar.year, solar.month - 1, solar.day)
      if (value < now) continue
      add(i, end, value, confidence.composite)
      out[out.length - 1]._sentence_keep = true
      break
    }
  }
  return uncovered(out, guards)
}
export function readQueryDays(w: Word[], input: CalendarInput, guards: Piece[], dayFirst: boolean): Piece<Day>[] {
  const between = w.some((_, i) => phrase(w, i, grammar.between))
  const out = readDays(w, input, guards, dayFirst).filter(
    (candidate) =>
      !candidate._sentence_value._sentence_range || !candidate._sentence_value._sentence_weekdays || between,
  )
  for (const candidate of out) {
    candidate._sentence_keep = false
    if (candidate._sentence_value._sentence_range) candidate._sentence_value._sentence_span = 'days'
  }
  const now = midnight(input.now)
  const add = (a: number, b: number, from: Date, certainty = confidence.named, extra: Partial<Day> = {}) => {
    out.push(
      piece(
        'day',
        prefix(w, a),
        b,
        {
          _sentence_span: 'day',
          _sentence_certain: true,
          ...extra,
          _sentence_from: midnight(from),
          _sentence_to: midnight(extra._sentence_to ?? from),
        },
        certainty,
      ),
    )
  }
  for (let i = 0; i < w.length; i++) {
    if (w[i]._sentence_opaque || guards.some((guard) => i >= guard.a && i < guard.b)) continue
    const n = digit(w, i)
    const month = lookup(w, i, months)
    if (month) {
      let first = new Date(now.getFullYear(), month._sentence_value - 1, 1)
      if (month._sentence_value < now.getMonth() + 1)
        first = new Date(now.getFullYear() + 1, month._sentence_value - 1, 1)
      add(i, month._sentence_end, first, confidence.context, {
        _sentence_to: monthEnd(first),
        _sentence_span: 'month',
        _sentence_certain: false,
      })
    }
    if (n !== null && n >= 1900 && n <= 2100)
      add(i, i + 1, new Date(n, 0, 1), confidence.marked, {
        _sentence_to: new Date(n, 11, 31),
        _sentence_span: 'year',
        _sentence_certain: false,
      })
    const spanUnit = lookup(w, i, dictionary('spanUnits')),
      spanEnd = spanUnit?._sentence_end
    if (spanEnd && (is(key(w, i - 1), grammar.queryCurrent) || is(key(w, i - 1), grammar.last))) {
      const past = is(key(w, i - 1), grammar.last),
        position = spanUnit?._sentence_value
      if (position === 'week') {
        const from = addDays(now, -((now.getDay() - (input.weekStart ?? 1) + 7) % 7) - (past ? 7 : 0))
        add(past ? i - 1 : i, spanEnd, from, confidence.marked, {
          _sentence_to: addDays(from, 6),
          _sentence_span: 'week',
          _sentence_certain: false,
        })
      } else if (position === 'month') {
        const from = new Date(now.getFullYear(), now.getMonth() - (past ? 1 : 0), 1)
        add(past ? i - 1 : i, spanEnd, from, confidence.marked, {
          _sentence_to: monthEnd(from),
          _sentence_span: 'month',
          _sentence_certain: false,
        })
      } else if (position === 'year') {
        const year = now.getFullYear() - (past ? 1 : 0)
        add(past ? i - 1 : i, spanEnd, new Date(year, 0, 1), confidence.marked, {
          _sentence_to: new Date(year, 11, 31),
          _sentence_span: 'year',
          _sentence_certain: false,
        })
      }
    }
    const next = phrase(w, i, grammar.nextCount)
    if (next) {
      const amount = num(w, next),
        unit = units[key(w, next + 1)]
      if (amount !== null && unit >= 1440)
        add(i, next + 2, now, confidence.composite, {
          _sentence_to: addDays(now, (amount * unit) / 1440 - 1),
          _sentence_span: 'days',
          _sentence_certain: false,
        })
    }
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
    if (candidate._sentence_value._sentence_span !== 'day') continue
    const strict = is(before, grammar.before) || is(marker, grammar.before)
    const to = strict
      ? new Date(Math.max(+now, +addDays(candidate._sentence_value._sentence_from, -1)))
      : candidate._sentence_value._sentence_from
    out.push(
      piece(
        'day',
        starts,
        candidate.b,
        { ...candidate._sentence_value, _sentence_from: now, _sentence_to: to, _sentence_span: 'days' },
        confidence.composite,
      ),
    )
  }
  return uncovered(out, guards)
}
export function meetingDay(day: Day, input: CalendarInput): Date {
  let value = day._sentence_from
  if (!day._sentence_certain) {
    if (isoDate(value) < isoDate(input.now)) value = midnight(input.now)
    if (day._sentence_span !== 'weekend') {
      const workdays = input.workdays?.length ? input.workdays : [1, 2, 3, 4, 5]
      while (!workdays.includes(value.getDay())) value = addDays(value, 1)
    }
  }
  return value
}
