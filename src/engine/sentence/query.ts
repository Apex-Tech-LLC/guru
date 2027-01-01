import * as grammar from './words'
import * as confidence from './pieces'
import { addDays } from '../dates'
import { dictionary, months, weekdays, partDays, is } from './words'
import { key, lookup, num, phrase, uncovered, piece, prefix, type Piece, type Word } from './pieces'
import {
  readDays,
  midnight,
  weekdayDate,
  calendarJoin,
  dayEndpoint,
  calendarQuantity,
  shiftCalendarDate,
  type Day,
  type CalendarInput,
} from './when'
import { lunarMonthLength, solarToLunar } from '../lunar'
const monthEnd = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0)
const digit = (tokens: Word[], index: number) => (/^\d+$/.test(key(tokens, index)) ? Number(key(tokens, index)) : null)
const units = dictionary('calendarUnits')
type Unit = (typeof units)[string]
interface Query {
  tokens: Word[]
  input: CalendarInput
  now: Date
  out: Piece<Day>[]
}
function add(
  context: Query,
  a: number,
  b: number,
  from: Date,
  to = from,
  span: Day['span'] = 'day',
  rank = 95,
  extra: Partial<Day> = {},
) {
  if (!Number.isFinite(+from) || !Number.isFinite(+to)) return
  context.out.push(
    piece(
      'day',
      prefix(context.tokens, a),
      b,
      { from: midnight(from), to: midnight(to), span, certain: span === 'day', ...extra },
      rank,
    ),
  )
}
function weekStart(context: Query, d = context.now) {
  return addDays(d, -((d.getDay() - (context.input.weekStart ?? 1) + 7) % 7))
}
function direction(tokens: Word[], index: number, end: number) {
  let a = index,
    b = end,
    shift: number | undefined
  for (let n = 1; n <= 3; n++) {
    const before = lookup(tokens, index - n, grammar.english.directions)
    if (before?.end === index) {
      a = index - n
      shift = before.value
    }
  }
  const suffix = lookup(tokens, end, grammar.vietnamese.directions)
  if (suffix && !calendarJoin(tokens, end) && !lookup(tokens, end, dictionary('questionParts'))) {
    b = suffix.end
    shift = suffix.value
  }
  return { a, b, shift }
}
function unitSpan(context: Query, unit: Unit, shift: number): [Date, Date, Day['span']] {
  const now = context.now
  if (unit === 'day') {
    const d = addDays(now, shift)
    return [d, d, 'day']
  }
  if (unit === 'week') {
    const d = addDays(weekStart(context), 7 * shift)
    return [d, addDays(d, 6), 'week']
  }
  if (unit === 'weekend') {
    const d = addDays(weekStart(context), ((6 - (context.input.weekStart ?? 1) + 7) % 7) + 7 * shift)
    return [d, addDays(d, 1), 'weekend']
  }
  if (unit === 'year') {
    const y = now.getFullYear() + shift
    return [new Date(y, 0, 1), new Date(y, 11, 31), 'year']
  }
  const m = unit === 'quarter' ? Math.floor(now.getMonth() / 3) * 3 + shift * 3 : now.getMonth() + shift
  const from = new Date(now.getFullYear(), m, 1)
  return [
    from,
    new Date(from.getFullYear(), from.getMonth() + (unit === 'quarter' ? 3 : 1), 0),
    unit === 'quarter' ? 'days' : 'month',
  ]
}
export function readQueryDays(tokens: Word[], input: CalendarInput, guards: Piece[], dayFirst: boolean): Piece<Day>[] {
  const out = readDays(tokens, input, guards, dayFirst).filter(
    (p) =>
      !p.value.counted &&
      !(tokens[p.a]?.locale > 0 && lookup(tokens, p.a, dictionary('positions')) && !p.value.composed) &&
      (p.value.span === 'day' || p.value.composed) &&
      (p.value.weekday === undefined ||
        p.value.composed ||
        (!p.value.range && p.value.weekdays && p.value.weekdays.length > 1) ||
        tokens.slice(p.a, p.b).some((word) => is(word.key, grammar.ordinal))) &&
      (!p.value.weekdays || p.value.composed || (!p.value.range && p.value.weekdays.length > 1)),
  )
  // Weekdays and spans have their own query grammar. Literal dates and lunar days stay shared.
  const context: Query = { tokens, input, now: midnight(input.now), out }
  for (const p of context.out) {
    const literal = p.value.certain && !lookup(tokens, p.a, dictionary('positions'))
    if (p.value.weekday !== undefined) delete p.value.weekday
    if (literal || p.confidence >= 85 || phrase(tokens, p.a, grammar.weekFrom))
      p.confidence = Math.max(p.confidence, 120)
    if (phrase(tokens, p.a, grammar.monthEnd) === p.b && tokens[p.a].locale === 0)
      p.confidence = Math.max(p.confidence, 120)
    p.keep = false
    if (p.value.range) p.value.span = 'days'
  }
  for (let index = 0; index < tokens.length; index++) {
    if (tokens[index].opaque || guards.some((p) => index >= p.a && index < p.b)) continue
    queryWeekday(context, index)
    queryMonth(context, index)
    queryUnit(context, index)
    queryQuantity(context, index)
    querySeason(context, index)
    queryYear(context, index)
    queryLunarMonth(context, index)
  }
  queryPositions(context)
  queryWeeks(context)
  queryRanges(context)
  queryBoundaries(context)
  return uncovered(context.out, guards)
}
function queryWeekday(context: Query, index: number) {
  const { tokens, now, input } = context,
    wd = lookup(tokens, index, weekdays)
  if (!wd) return
  let { a, b, shift } = direction(tokens, index, wd.end)
  const suffixUnit = lookup(tokens, wd.end, units)
  let from: Date,
    past = input.back ?? false
  if (suffixUnit?.value === 'week') {
    const suffix = direction(tokens, wd.end, suffixUnit.end)
    if (suffix.shift !== undefined) {
      b = suffix.b
      const extra = phrase(tokens, b, grammar.delayAfter)
      if (extra && suffix.shift! > 0) {
        suffix.shift!++
        b = extra
      }
      from = addDays(weekStart(context), suffix.shift! * 7 + ((wd.value - (input.weekStart ?? 1) + 7) % 7))
      past = suffix.shift! < 0
    } else from = weekdayDate(now, wd.value, false, past)
  } else {
    past = shift === -1 || ((shift === undefined || shift === 0) && past)
    from =
      shift === 0 && past
        ? addDays(now, -((now.getDay() - wd.value + 7) % 7))
        : weekdayDate(now, wd.value, shift === 1, past)
  }
  const counted = weekdayOffset(context, wd.end, wd.value)
  if (counted) {
    from = counted.from
    b = counted.end
    past = from < now
  }
  add(context, a, b, from, from, 'day', counted ? 140 : 95, { weekday: wd.value, past })
}
function queryMonth(context: Query, index: number) {
  const { tokens, now, input } = context,
    month = lookup(tokens, index, months)
  if (!month || phrase(tokens, index, grammar.nextMonth) || phrase(tokens, month.end, grammar.lunar)) return
  const before = digit(tokens, index - 1),
    after = digit(tokens, month.end)
  if ((before !== null && before <= 31) || (after !== null && after <= 31)) return
  // A month with a day is already a literal date, including an ordinal before the month.
  if (is(key(tokens, index - 1), grammar.ordinal) && digit(tokens, index - 2) !== null) return
  const d = direction(tokens, index, month.end)
  let year = now.getFullYear(),
    end = d.b
  const yearWord = lookup(tokens, end, units)
  const yearAt = yearWord?.value === 'year' ? yearWord.end : end
  const explicit = digit(tokens, yearAt)
  if (explicit !== null && explicit >= 1900 && explicit <= 2100) {
    year = explicit
    end = yearAt + 1
  } else if (d.shift === -1) year--
  else if (d.shift === 1 && month.value <= now.getMonth() + 1) year++
  else if (d.shift === undefined && input.back && month.value > now.getMonth() + 1) year--
  else if (d.shift === undefined && !input.back && month.value < now.getMonth() + 1) year++
  const from = new Date(year, month.value - 1, 1)
  add(context, d.a, end, from, monthEnd(from), 'month')
}
function queryUnit(context: Query, index: number) {
  const { tokens } = context,
    unit = lookup(tokens, index, units)
  if (
    !unit ||
    (lookup(tokens, index, months) && !lookup(tokens, unit.end, grammar.vietnamese.directions)) ||
    lookup(tokens, index, dictionary('lunarMonths'))
  )
    return
  const d = direction(tokens, index, unit.end)
  if (context.out.some((p) => p.a < index && p.b === index && p.value.certain)) return
  if (
    (d.shift === undefined && unit.value !== 'weekend' && !lookup(tokens, index - 1, dictionary('positions'))) ||
    (unit.value === 'day' && (d.shift === undefined || is(key(tokens, d.a), grammar.queryCurrent)))
  )
    return
  let shift = d.shift ?? 0,
    end = d.b
  if (unit.value === 'week' && phrase(tokens, end, 'weekAfterNext')) {
    shift = 2
    end = phrase(tokens, end, 'weekAfterNext')
  }
  if (unit.value === 'week' && phrase(tokens, end, grammar.delayAfter)) {
    shift++
    end = phrase(tokens, end, grammar.delayAfter)
  }
  const [from, to, span] = unitSpan(context, unit.value, shift)
  add(context, is(key(tokens, d.a), grammar.queryCurrent) ? index : d.a, end, from, to, span)
}
function queryQuantity(context: Query, index: number) {
  const { tokens, now } = context
  const head = phrase(tokens, index, grammar.nextCount),
    inHead = phrase(tokens, index, grammar.inWords)
  const first = head || inHead || phrase(tokens, index, grammar.delayBefore) || index
  const few = phrase(tokens, first, 'few')
  const quantity = calendarQuantity(tokens, first)
  const n = few ? 3 : (quantity?.count ?? null)
  if (
    n === null ||
    n <= 0 ||
    context.out.some((p) => p.a < index && p.b > index) ||
    (index > 0 && (lookup(tokens, index - 1, weekdays)?.end ?? 0) > index)
  )
    return
  const unit = few ? lookup(tokens, few, units) : quantity ? { value: quantity.unit, end: quantity.end } : null
  if (!unit) return
  const suffix = lookup(tokens, unit.end, grammar.vietnamese.directions),
    fromNow = phrase(tokens, unit.end, grammar.fromNow),
    ago = phrase(tokens, unit.end, 'ago'),
    delay = phrase(tokens, unit.end, grammar.delayAfter)
  const forward = suffix?.value === 1
  if (!head && !inHead && !suffix && !fromNow && !ago && !delay) return
  const end = fromNow || ago || delay || suffix?.end || unit.end
  const target = shiftCalendarDate(now, n * (ago || suffix?.value === -1 ? -1 : 1), unit.value)
  if (head || forward || few) add(context, index, end, now, few ? addDays(now, 3) : addDays(target, -1), 'days', 105)
  else add(context, index, end, target, target, 'day', 105, { past: !!ago || suffix?.value === -1 })
}
function querySeason(context: Query, index: number) {
  const { tokens, now } = context,
    season = lookup(tokens, index, dictionary('seasons'))
  if (!season) return
  const d = direction(tokens, index, season.end)
  let year = now.getFullYear() - (season.value === 12 && now.getMonth() < 2 ? 1 : 0)
  const first = new Date(year, season.value - 1, 1),
    end = new Date(year, season.value + 2, 0)
  if (d.shift === -1 && end >= now) year--
  else if ((d.shift === 1 && first <= now) || (d.shift === undefined && end < now)) year++
  const from = new Date(year, season.value - 1, 1)
  add(
    context,
    prefix(tokens, d.a, grammar.terms('seasonPrefix')),
    d.b,
    from,
    new Date(year, season.value + 2, 0),
    'days',
  )
}
function queryYear(context: Query, index: number) {
  const year = digit(context.tokens, index)
  if (
    year === null ||
    year < 1900 ||
    year > 2100 ||
    ['/', '-'].includes(key(context.tokens, index - 1)) ||
    key(context.tokens, index + 1) === '-'
  )
    return
  const a = lookup(context.tokens, index - 1, units)?.value === 'year' ? index - 1 : index
  add(context, a, index + 1, new Date(year, 0, 1), new Date(year, 11, 31), 'year', confidence.marked)
}
function queryLunarMonth(context: Query, index: number) {
  const found = lookup(context.tokens, index, dictionary('lunarMonths'))
  if (
    !found ||
    num(context.tokens, index - 1) !== null ||
    phrase(context.tokens, index - 1, grammar.lunarDay) ||
    is(key(context.tokens, index - 1), 'monthPosition')
  )
    return
  const day = context.out.find((p) => p.a === index && p.b === found.end)
  if (
    context.out.some((p) => p.a < index && p.b >= found.end && p.value.certain) ||
    context.out.some((p) => p.a < index && p.b >= found.end && p.confidence >= 85)
  )
    return
  if (!day) return
  const current = solarToLunar(context.now.getDate(), context.now.getMonth() + 1, context.now.getFullYear())
  const from = current.month === found.value ? addDays(context.now, 1 - current.day) : day.value.from
  const lunar = solarToLunar(from.getDate(), from.getMonth() + 1, from.getFullYear())
  const suffix = direction(context.tokens, index, found.end)
  add(
    context,
    index,
    suffix.b,
    from,
    addDays(from, lunarMonthLength(lunar.month, lunar.year, lunar.leap) - 1),
    'days',
    125,
  )
}
function queryPositions(context: Query) {
  const { tokens } = context
  for (let index = 0; index < tokens.length; index++) {
    const pos = lookup(tokens, index, dictionary('positions'))
    if (!pos || lookup(tokens, index, units)?.value === 'weekend') continue
    const span = context.out
      .filter((p) => p.a === pos.end && ['week', 'month'].includes(p.value.span))
      .sort((a, b) => b.b - a.b)[0]
    if (!span) continue
    const d = span.value
    const from =
      d.span === 'month'
        ? new Date(
            d.from.getFullYear(),
            d.from.getMonth(),
            pos.value === 'start' ? 1 : pos.value === 'middle' ? 11 : 21,
          )
        : addDays(d.from, pos.value === 'start' ? 0 : pos.value === 'middle' ? 2 : 3)
    const to =
      d.span === 'month'
        ? pos.value === 'end'
          ? monthEnd(from)
          : new Date(from.getFullYear(), from.getMonth(), pos.value === 'start' ? 10 : 20)
        : addDays(from, 1)
    add(context, index, span.b, from, to, 'days', 110)
  }
}
function queryWeeks(context: Query) {
  const { tokens } = context
  for (let index = 0; index < tokens.length; index++) {
    const unit = lookup(tokens, index, units)
    const rankAt = unit?.value === 'week' ? unit.end : index
    const position = lookup(tokens, rankAt, dictionary('positions'))
    const rank = position?.value === 'start' ? 1 : position?.value === 'end' ? -1 : num(tokens, rankAt)
    const week = unit?.value === 'week' ? unit : lookup(tokens, rankAt + 1, units)
    if (!week || week.value !== 'week') continue
    let end = unit?.value === 'week' ? (position?.end ?? rankAt + 1) : week.end
    if (is(key(tokens, end), grammar.of)) end++
    const month = context.out.filter((p) => p.a === end && p.value.span === 'month').sort((a, b) => b.b - a.b)[0]
    if (rank !== null && month) {
      const first = month.value.from,
        last = month.value.to
      const from =
        rank === 1 ? first : rank < 0 ? weekStart(context, last) : addDays(weekStart(context, first), 7 * (rank - 1))
      add(context, index, month.b, from, addDays(from, 6), 'days', 115)
    }
    const date = context.out.find((p) => p.a === end && p.value.span === 'day' && !p.value.range)
    if (date && unit?.value === 'week' && rank === null && is(key(tokens, week.end), grammar.of)) {
      const from = weekStart(context, date.value.from)
      add(context, index, date.b, from, addDays(from, 6), 'week', 140)
    }
  }
}
function queryRanges(context: Query) {
  const singles = context.out.filter((p) => !p.value.range).map((p) => dayEndpoint(context.tokens, p))
  for (const first of singles) {
    let last = first,
      choice = false
    while (true) {
      const explicit = phrase(context.tokens, last.b, 'queryJoin')
      const join = explicit || phrase(context.tokens, last.b, 'elidedDayJoin')
      if (!join) break
      const next = singles
        .filter((p) => p.a === join && p.b > last.b && (explicit || p.value.elided))
        .sort((a, b) => b.confidence - a.confidence || b.b - a.b)[0]
      if (!next || 'part' in first.value !== 'part' in next.value) break
      choice ||= !!phrase(context.tokens, last.b, 'choiceJoin')
      last = next
    }
    if (last === first) continue
    let to = last.value.to
    if (to < first.value.from && last.value.weekday !== undefined) to = addDays(to, 7)
    if (to < first.value.from) continue
    const a =
      is(key(context.tokens, first.a - 1), grammar.between) ||
      is(key(context.tokens, first.a - 1), grammar.rangeStart)
        ? first.a - 1
        : first.a
    const part = first.value.part === last.value.part ? first.value.part : null
    add(context, a, last.b, first.value.from, to, 'days', 150, {
      range: true,
      choice,
      ...('part' in first.value || 'part' in last.value ? { part } : {}),
    })
  }
}
function queryBoundaries(context: Query) {
  const { tokens, now } = context
  for (const p of [...context.out]) {
    if (p.value.offset) continue
    let marker = p.a - 1
    if (
      is(key(tokens, p.a), 'queryAfter') ||
      is(key(tokens, p.a), grammar.before) ||
      is(key(tokens, p.a), grammar.by) ||
      !!phrase(tokens, p.a, 'queryUntil')
    )
      marker = p.a
    const before = is(key(tokens, marker), grammar.before),
      by = is(key(tokens, marker), grammar.by),
      until =
        !!phrase(tokens, marker, 'queryUntil') &&
        !lookup(tokens, marker, partDays) &&
        !(
          lookup(tokens, marker, dictionary('parts')) &&
          p.value.weekday !== undefined &&
          digit(tokens, p.b) !== null
        ),
      after = !!phrase(tokens, marker, 'queryAfter')
    const since = Array.from({ length: marker }, (_, a) => a).find(
      (a) => phrase(tokens, a, 'sinceNow') === marker,
    )
    if (before || by || (until && (marker === 0 || since !== undefined))) {
      const to = before ? addDays(p.value.from, -1) : p.value.to
      if (to >= now) add(context, since ?? marker, p.b, now, to, 'days', 125, { range: true })
    } else if (after && p.value.span === 'day' && !phrase(tokens, p.a, 'lunarFestival')) {
      const from = addDays(p.value.from, 1),
        to = p.value.weekday !== undefined ? addDays(weekStart(context, p.value.from), 6) : monthEnd(from)
      add(context, marker, p.b, from, to, 'days', 125, { range: true })
    }
  }
}

function weekdayOffset(context: Query, index: number, weekday: number): { from: Date; end: number } | null {
  const start = phrase(context.tokens, index, grammar.inWords) || index,
    n = num(context.tokens, start)
  const unit = lookup(context.tokens, start + 1, units)
  if (n === null || unit?.value !== 'week') return null
  const ago = phrase(context.tokens, unit.end, 'ago'),
    later = phrase(context.tokens, unit.end, grammar.delayAfter)
  if (start === index && !ago && !later) return null
  return {
    from: addDays(weekStart(context), n * 7 * (ago ? -1 : 1) + ((weekday - (context.input.weekStart ?? 1) + 7) % 7)),
    end: ago || later || unit.end,
  }
}
