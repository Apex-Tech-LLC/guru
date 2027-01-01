import * as grammar from './words'
import * as confidence from './pieces'
import { addDays, hhmm, isoDate, zoneOffsetForLocal } from '../dates'
import { dictionary, halves, meals, units, parts, is, terms, zones } from './words'
import { key, lookup, match, num, phrase, overlaps, uncovered, piece, prefix, type Piece, type Word } from './pieces'
import type { Day } from './when'
export type Busy = { start: Date; end: Date; kind?: string }
export interface HourInput {
  now: Date
  waking: [number, number]
  workHours: [number, number]
  busy?: Busy[]
  windows?: Busy[]
}
export interface Clock {
  _sentence_hour: number
  _sentence_minute: number
  _sentence_meridiem?: number
  _sentence_exact?: boolean
  _sentence_end?: Clock
  _sentence_absolute?: Date
}
export const atHour = (day: Date, hour: number): Date => {
  const time = new Date(day)
  time.setHours(0, Math.round(hour * 60), 0, 0)
  return time
}
const endAt = (d: Date, minutes: number) => new Date(+d + minutes * 60000)
export const inside = (hour: number, hours: [number, number]) =>
  hours[1] > hours[0] ? hour >= hours[0] && hour < hours[1] : hour >= hours[0] || hour < hours[1]
function quantity(w: Word[], i: number): { n: number; _sentence_end: number } | null {
  let n = num(w, i),
    end = i + 1
  if (n === null) return null
  if (key(w, end) === '.' && /^\d+$/.test(key(w, end + 1))) {
    n += Number('0.' + key(w, end + 1))
    end += 2
  }
  if (n === 0.5 && is(key(w, end), grammar.numberArticles)) end++
  return { n, _sentence_end: end }
}
export function lengths(w: Word[], clockH: boolean, day: Piece<Day> | undefined, guards: Piece[]): Piece<number>[] {
  const out: Piece<number>[] = []
  for (let i = 0; i < w.length; i++) {
    const q = quantity(w, i)
    if (!q) continue
    if (num(w, i - 1) === 0.5 && is(key(w, i), grammar.numberArticles)) continue
    let { n, _sentence_end: end } = q,
      unit = key(w, end),
      hyphen = unit === '-'
    if (hyphen) unit = key(w, ++end)
    const factor = units[unit]
    if (
      !factor ||
      factor >= 1440 ||
      is(key(w, i - 1), grammar.delayBefore) ||
      is(key(w, i - 1), grammar.rangeEnd) ||
      is(key(w, end + 1), grammar.delayAfter)
    )
      continue
    if (is(unit, grammar.pm) && (n <= 12 || key(w, end + 1) === '.')) continue
    if (is(unit, grammar.shortMinute) && ![5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120].includes(n)) continue
    if (
      is(unit, grammar.compactHour) &&
      (clockH ||
        n > 4 ||
        is(key(w, i - 1), grammar.clockMarkers) ||
        (day?.b === i &&
          !w.some(
            (_, j) =>
              j !== i &&
              (is(key(w, j - 1), grammar.clockMarkers) || is(key(w, j - 1), grammar.rangeStart)) &&
              num(w, j) !== null,
          )))
    )
      continue
    if (
      is(unit, grammar.clockUnits) &&
      !is(unit, grammar.compactHour) &&
      (clockH || n > 4 || is(key(w, i - 1), grammar.clockMarkers))
    )
      continue
    end++
    let minutes = n * factor
    const next = quantity(w, end)
    if (factor === 60 && next && units[key(w, next._sentence_end)] === 1) {
      minutes += next.n
      end = next._sentence_end + 1
    } else if (factor === 60 && num(w, end) !== null && w[end - 1].b === w[end].a) {
      minutes += num(w, end)!
      end++
    }
    if (phrase(w, end, grammar.andHalf)) {
      minutes += 30
      end = phrase(w, end, grammar.andHalf)
    }
    if (is(key(w, end), grammar.halfSuffix)) {
      minutes += 30
      end++
    }
    const a = is(key(w, i - 1), grammar.forWords) ? i - 1 : i
    out.push(piece('minutes', a, end, minutes, hyphen ? confidence.explicit : confidence.named))
  }
  return uncovered(out, guards)
}
function clock(
  w: Word[],
  i: number,
): { _sentence_end: number; _sentence_value: Clock; _sentence_explicit: boolean; _sentence_word: boolean } | null {
  const k = key(w, i),
    noon = phrase(w, i, grammar.noon),
    midnight = phrase(w, i, grammar.midnight)
  if (noon || midnight)
    return {
      _sentence_end: noon || midnight,
      _sentence_value: { _sentence_hour: noon ? 12 : 0, _sentence_minute: 0, _sentence_exact: true },
      _sentence_explicit: true,
      _sentence_word: false,
    }
  const n = num(w, i),
    word = !/^\d+$/.test(k)
  if (
    n === null ||
    (word && is(k, grammar.nonHours)) ||
    is(key(w, i + 1), grammar.ordinal) ||
    n < 0 ||
    n > 2359 ||
    (k.length === 4 && !k.startsWith('0') && !is(key(w, i - 1), grammar.clockMarkers))
  )
    return null
  let hour = n,
    minute = 0,
    end = i + 1,
    explicit = false,
    exact = false
  const unit = key(w, end)
  if ([':', '.'].includes(unit) || is(unit, grammar.clockUnits)) {
    if (
      num(w, end + 1) !== null &&
      /^\d{1,2}$/.test(key(w, end + 1)) &&
      ([':', '.'].includes(unit) || w[end].b === w[end + 1].a)
    ) {
      minute = num(w, end + 1)!
      end += 2
      explicit = true
      exact = k.startsWith('0') || n > 12
    } else if (is(unit, grammar.clockUnits)) {
      end++
      explicit = true
      exact = n > 12
    }
  } else if (!word && k.length >= 3) {
    hour = Math.floor(n / 100)
    minute = n % 100
    exact = hour > 12 || k.startsWith('0')
  } else if (word && !/^\d+$/.test(key(w, end)) && num(w, end) !== null && num(w, end)! >= 10 && num(w, end)! < 60) {
    minute = num(w, end)!
    end++
  }
  if (hour > 23 || minute > 59 || ([':', '.'].includes(unit) && key(w, i + 2).length !== 2)) return null
  if (is(key(w, end), grammar.halfSuffix)) {
    minute = 30
    end++
    explicit = true
  }
  if (is(key(w, end), grammar.minusMinutes) && num(w, end + 1) !== null) {
    hour--
    minute = 60 - num(w, end + 1)!
    end += 2
    explicit = true
  }
  let meridiem: number | undefined
  if (is(key(w, end), grammar.am) || is(key(w, end), grammar.pm)) {
    const short = key(w, end).length === 1
    if (!short || w[end].a === w[end - 1].b || key(w, end + 1) === '.') {
      meridiem = is(key(w, end), grammar.pm) ? 12 : 0
      end++
      if (key(w, end) === '.' && is(key(w, end + 1), grammar.dottedMinute)) {
        end += 2
        if (key(w, end) === '.') end++
      }
      explicit = true
    }
  }
  if (meridiem !== undefined && hour > 12) return null
  if (phrase(w, end, grammar.clockSuffix)) {
    end = phrase(w, end, grammar.clockSuffix)
    explicit = true
  }
  if (hour === 0 || hour > 12) exact = true
  return {
    _sentence_end: end,
    _sentence_value: {
      _sentence_hour: hour,
      _sentence_minute: minute,
      _sentence_meridiem: meridiem,
      _sentence_exact: exact,
    },
    _sentence_explicit: explicit,
    _sentence_word: word,
  }
}
export function clocks(
  w: Word[],
  input: HourInput,
  day: Piece<Day> | undefined,
  guards: Piece[],
  names: Piece[],
  clockH: boolean,
): Piece<Clock>[] {
  const out: Piece<Clock>[] = []
  const blocked = (a: number, b: number) => guards.some((g) => overlaps(g, { a, b }))
  const counts = dictionary('counts')
  for (let i = 0; i < w.length; i++) {
    if (w[i]._sentence_opaque) continue
    const k = key(w, i)
    const minuteNow = new Date(input.now)
    minuteNow.setSeconds(0, 0)
    if (phrase(w, i, grammar.now))
      out.push(
        piece(
          'time',
          i,
          phrase(w, i, grammar.now),
          {
            _sentence_hour: input.now.getHours(),
            _sentence_minute: input.now.getMinutes(),
            _sentence_absolute: minuteNow,
          },
          confidence.certain,
        ),
      )
    const q = quantity(w, is(k, grammar.delayBefore) ? i + 1 : i)
    if (
      q &&
      (is(k, grammar.delayBefore) || is(key(w, q._sentence_end + 1), grammar.delayAfter)) &&
      grammar.shortUnit(units[key(w, q._sentence_end)])
    ) {
      let delay = q.n * units[key(w, q._sentence_end)],
        end = q._sentence_end + 1
      if (phrase(w, end, grammar.andHalf)) {
        delay += 30
        end = phrase(w, end, grammar.andHalf)
      }
      if (is(key(w, end), grammar.delayAfter)) end++
      const absolute = endAt(minuteNow, delay)
      out.push(
        piece(
          'time',
          i,
          end,
          {
            _sentence_hour: absolute.getHours(),
            _sentence_minute: absolute.getMinutes(),
            _sentence_absolute: absolute,
          },
          confidence.certain,
        ),
      )
    }
    if (phrase(w, i, grammar.allDay))
      out.push(
        piece(
          'time',
          i,
          phrase(w, i, grammar.allDay),
          {
            _sentence_hour: input.workHours[0],
            _sentence_minute: 0,
            _sentence_exact: true,
            _sentence_end: { _sentence_hour: input.workHours[1], _sentence_minute: 0, _sentence_exact: true },
          },
          confidence.certain,
        ),
      )
    if (
      (is(k, grammar.half) || is(k, grammar.quarter)) &&
      (is(key(w, i + 1), grammar.past) || is(key(w, i + 1), grammar.untilHour)) &&
      num(w, i + 2) !== null
    ) {
      const delta = is(k, grammar.half) ? 30 : 15,
        to = is(key(w, i + 1), grammar.untilHour),
        hour = num(w, i + 2)! - (to ? 1 : 0)
      out.push(
        piece(
          'time',
          prefix(w, i, [...terms(grammar.clockMarkers), ...terms(grammar.inWords), ...terms(grammar.rangeStart)]),
          i + 3,
          { _sentence_hour: (hour + 12) % 12 || 12, _sentence_minute: to ? 60 - delta : delta },
          confidence.explicit,
        ),
      )
    }
    if (phrase(w, i, grammar.workEnd))
      out.push(
        piece(
          'time',
          i,
          phrase(w, i, grammar.workEnd),
          { _sentence_hour: input.workHours[1], _sentence_minute: 0, _sentence_exact: true },
          confidence.certain,
        ),
      )
    const c = clock(w, i)
    if (
      !c ||
      blocked(i, c._sentence_end) ||
      counts.includes(key(w, c._sentence_end)) ||
      grammar.shortUnit(units[key(w, c._sentence_end)]) ||
      ['%', '$'].includes(key(w, i - 1)) ||
      key(w, c._sentence_end) === '%' ||
      (is(key(w, i - 1), grammar.rangeEnd) && day?.b !== i)
    )
      continue
    if (
      (key(w, i - 1) === '-' && w[i - 1].b === w[i].a) ||
      (key(w, c._sentence_end) === '-' && /^\d{3,}$/.test(key(w, c._sentence_end + 1)))
    )
      continue
    if (c._sentence_word && !is(key(w, i - 1), grammar.clockMarkers) && !c._sentence_explicit) continue
    if (key(w, c._sentence_end) === '/' || key(w, i - 1) === '/') continue
    const connector = key(w, c._sentence_end)
    if (is(connector, grammar.rangeJoin)) {
      const end = clock(w, c._sentence_end + 1)
      if (
        end &&
        !blocked(c._sentence_end + 1, end._sentence_end) &&
        (c._sentence_value._sentence_hour !== end._sentence_value._sentence_hour ||
          c._sentence_value._sentence_minute !== end._sentence_value._sentence_minute ||
          c._sentence_value._sentence_meridiem !== end._sentence_value._sentence_meridiem) &&
        (day ||
          is(key(w, i - 1), grammar.clockMarkers) ||
          is(key(w, i - 1), grammar.rangeStart) ||
          c._sentence_explicit ||
          end._sentence_explicit)
      ) {
        let a = prefix(w, i, [...terms(grammar.clockMarkers), ...terms(grammar.inWords), ...terms(grammar.rangeStart)])
        if (is(key(w, a - 1), grammar.rangeStart)) a--
        out.push(
          piece(
            'time',
            a,
            end._sentence_end,
            { ...c._sentence_value, _sentence_end: end._sentence_value },
            c._sentence_explicit || end._sentence_explicit ? confidence.explicit : confidence.context,
          ),
        )
        continue
      }
    }
    const before = key(w, i - 1),
      after = c._sentence_end === w.length || day?.a === c._sentence_end || parts[key(w, c._sentence_end)] !== undefined
    const personBefore = names.some((p) => p.b === i),
      mealBefore = Object.keys(meals).some((m) => match(w, i - m.split(' ').length, m) === i)
    const dayBefore =
      day?.b === i || (day?.b === i - 1 && (key(w, i - 1) === ',' || parts[key(w, i - 1)] !== undefined))
    const marked = is(before, grammar.clockMarkers) || is(before, grammar.rangeStart)
    if (!c._sentence_explicit && !marked && !dayBefore && !((personBefore || mealBefore) && after)) continue
    // A short English h suffix is a length except in a clock position.
    if (
      is(key(w, i + 1), grammar.compactHour) &&
      c._sentence_value._sentence_hour <= 4 &&
      !clockH &&
      !marked &&
      !dayBefore &&
      c._sentence_end === i + 2
    )
      continue
    out.push(
      piece(
        'time',
        prefix(w, i, [...terms(grammar.clockMarkers), ...terms(grammar.inWords), ...terms(grammar.rangeStart)]),
        c._sentence_end,
        c._sentence_value,
        c._sentence_explicit ? confidence.explicit : confidence.context,
      ),
    )
  }
  for (const candidate of out) if (day && candidate.a < day.b && candidate.b > day.b) candidate.a = day.b
  return out.filter((p) => !blocked(p.a, p.b))
}
export function resolveClock(
  c: Clock,
  day: Date,
  input: HourInput,
  fixed: boolean,
  hint: number | null,
  nextHalf = false,
): Date {
  if (c._sentence_absolute) return new Date(c._sentence_absolute)
  let hour = c._sentence_hour
  if (c._sentence_meridiem !== undefined) hour = (hour % 12) + c._sentence_meridiem
  else if (!c._sentence_exact) {
    const base = hour % 12,
      choices = [base, base + 12],
      awake = choices.filter((h) => inside(h + c._sentence_minute / 60, input.waking))
    if (hint !== null) hour = base + hint
    else if (c._sentence_end?._sentence_meridiem !== undefined) {
      const end = (c._sentence_end._sentence_hour % 12) + c._sentence_end._sentence_meridiem
      hour =
        base + c._sentence_end._sentence_meridiem + c._sentence_minute / 60 <
        end + c._sentence_end._sentence_minute / 60
          ? base + c._sentence_end._sentence_meridiem
          : base
    } else if (c._sentence_end && c._sentence_end._sentence_hour === 12) hour = base
    else if (!fixed || (nextHalf && isoDate(day) === isoDate(input.now)))
      hour = awake.find((h) => atHour(day, h + c._sentence_minute / 60) > input.now) ?? awake[0] ?? base
    else hour = awake.find((h) => inside(h + c._sentence_minute / 60, input.workHours)) ?? awake[0] ?? base
  }
  let start = atHour(day, hour + c._sentence_minute / 60)
  if (!fixed && start < input.now) start = addDays(start, 1)
  return start
}
export function rangeMinutes(c: Clock, start: Date): number | null {
  if (!c._sentence_end) return null
  const end = c._sentence_end,
    from = start.getHours() * 60 + start.getMinutes()
  const possibilities =
    end._sentence_meridiem !== undefined
      ? [(end._sentence_hour % 12) * 60 + end._sentence_meridiem * 60 + end._sentence_minute]
      : end._sentence_exact
        ? [end._sentence_hour * 60 + end._sentence_minute]
        : [
            (end._sentence_hour % 12) * 60 + end._sentence_minute,
            ((end._sentence_hour % 12) + 12) * 60 + end._sentence_minute,
          ]
  return Math.min(...possibilities.map((n) => (n - from + 1440) % 1440 || 1440))
}
export function zone(w: Word[], time: Piece<Clock> | undefined): Piece<string | number> | undefined {
  const k = time ? key(w, time.b) : ''
  return time && zones[k] !== undefined ? piece('zone', time.b, time.b + 1, zones[k], confidence.explicit) : undefined
}
export function inZone(start: Date, z: string | number): Date {
  const offset = typeof z === 'number' ? z : zoneOffsetForLocal(z, isoDate(start), hhmm(start))
  return offset === undefined
    ? start
    : new Date(
        Date.UTC(start.getFullYear(), start.getMonth(), start.getDate(), start.getHours(), start.getMinutes()) -
          offset * 3600000,
      )
}
export function frameOf(
  w: Word[],
  input: HourInput,
  guards: Piece[] = [],
): { _sentence_frame: [number, number] | null; _sentence_hint: number | null } {
  let hint: number | null = null,
    frame: [number, number] | null = null
  for (let i = 0; i < w.length; i++) {
    if (guards.some((guard) => i >= guard.a && i < guard.b)) continue
    const meal = lookup(w, i, meals),
      half = lookup(w, i, halves)
    if (meal) frame = meal._sentence_value
    if (half) hint = half._sentence_value
  }
  for (let i = 0; i < w.length; i++) {
    if (phrase(w, i, grammar.beforeLunch)) frame = [9, 12]
    if (phrase(w, i, grammar.afterLunch)) frame = [13, 17]
    if (phrase(w, i, grammar.afterWork)) frame = [input.workHours[1], input.waking[1]]
    if (phrase(w, i, grammar.beforeWork)) frame = [input.waking[0], input.workHours[0]]
  }
  if (!frame && hint !== null) frame = hint === 12 ? [18, input.waking[1]] : [input.waking[0], 12]
  return { _sentence_hint: hint, _sentence_frame: frame }
}
export const partFrame = (part: string, input: HourInput): [number, number] =>
  part === 'morning'
    ? [input.waking[0], 12]
    : part === 'midday'
      ? [11.5, 14]
      : part === 'afternoon'
        ? [12, 17]
        : [18, input.waking[1]]
const hoursSpan = (day: Date, hours: [number, number]) => ({
  start: atHour(day, hours[0]),
  end: atHour(day, hours[1] + (hours[1] < hours[0] ? 24 : 0)),
})
export function chooseHour(
  day: Date,
  minutes: number,
  input: HourInput,
  fixed: boolean,
  part: [number, number] | null,
  past: boolean,
): Date {
  const { now, workHours, waking } = input
  const slotsFor = (d: Date) => {
    const awake = hoursSpan(d, waking),
      partSpan = part ? hoursSpan(d, part) : awake
    const bounds = {
      start: new Date(Math.max(+awake.start, +partSpan.start)),
      end: new Date(Math.min(+awake.end, +partSpan.end)),
    }
    const within = (slot: Busy, rank: number) => ({
      start: new Date(Math.max(+slot.start, +bounds.start)),
      end: new Date(Math.min(+slot.end, +bounds.end)),
      rank,
    })
    const windows = (input.windows ?? [])
      .filter((w) => w.kind !== 'careful')
      .map((w) => within(w, w.kind === 'best' ? 0 : 1))
    const work = [-1, 0, 1].map((offset) => within(hoursSpan(addDays(d, offset), workHours), 2))
    return [...windows, ...work, { ...bounds, rank: 3 }]
  }
  const pick = (days: Date[]) => {
    const slots = days.flatMap(slotsFor).sort((a, b) => a.rank - b.rank || +a.start - +b.start)
    for (const slot of slots) {
      const at = new Date(past ? +slot.start : Math.max(+slot.start, +now))
      at.setSeconds(0, 0)
      if (!past && at <= now) at.setMinutes(at.getMinutes() + 1)
      at.setMinutes(Math.ceil(at.getMinutes() / 5) * 5)
      for (; endAt(at, minutes) <= slot.end; at.setMinutes(at.getMinutes() + 5))
        if (!(input.busy ?? []).some((b) => b.start < endAt(at, minutes) && b.end > at)) return new Date(at)
    }
    return null
  }
  const result = pick(fixed ? [day] : [addDays(now, -1), now, addDays(now, 1)])
  if (result) return result
  for (let offset = 1; offset <= 366; offset++) {
    const next = pick([addDays(day, offset)])
    if (next) return next
  }
  return atHour(addDays(day, 367), waking[0])
}
