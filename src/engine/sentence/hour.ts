import * as grammar from './words'
import * as confidence from './pieces'
import { addDays, hhmm, isoDate, zoneOffsetForLocal } from '../dates'
import { activityFrame } from './activity'
import { goodStart, ordinaryStart } from './choose'
import { dictionary, halves, meals, units, parts, is, terms, zones } from './words'
import {
  key,
  lookup,
  match,
  num,
  phrase,
  overlaps,
  uncovered,
  piece,
  prefix,
  quantity,
  moveToAt,
  type Piece,
  type Word,
} from './pieces'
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
  hour: number
  minute: number
  meridiem?: number
  exact?: boolean
  end?: Clock
  absolute?: Date
  workEnd?: boolean
}
export const atHour = (day: Date, hour: number): Date => {
  const time = new Date(day)
  time.setHours(0, Math.round(hour * 60), 0, 0)
  return time
}
const endAt = (d: Date, minutes: number) => new Date(+d + minutes * 60000)
export const inside = (hour: number, hours: [number, number]) =>
  hours[1] > hours[0] ? hour >= hours[0] && hour < hours[1] : hour >= hours[0] || hour < hours[1]
function nativeClockPart(tokens: Word[], index: number): boolean {
  let parsed = clock(tokens, index)
  if (!parsed) return false
  if (phrase(tokens, parsed.end, grammar.rangeJoin)) parsed = clock(tokens, parsed.end + 1)
  if (!parsed) return false
  const part = lookup(tokens, parsed.end, grammar.vietnamese.parts)
  return !!part
}
export function lengths(tokens: Word[], day: Piece<Day> | undefined, guards: Piece[]): Piece<number>[] {
  const out: Piece<number>[] = []
  const moments = tokens.flatMap((_, a) => {
    if (day && a >= day.a && a < day.b) return []
    const value = relativeQuantity(tokens, a)
    return value ? [{ a, b: value.end }] : []
  })
  for (let index = 0; index < tokens.length; index++) {
    const clockH = tokens[index].locale > 0
    const q = quantity(tokens, index)
    if (!q || moments.some((p) => index >= p.a && index < p.b)) continue
    if ([':', '.'].includes(key(tokens, index - 1))) continue
    if (num(tokens, index - 1) === 0.5 && is(key(tokens, index), grammar.numberArticles)) continue
    let { n, end: end } = q,
      unit = key(tokens, end),
      hyphen = unit === '-'
    if (hyphen) unit = key(tokens, ++end)
    const factor = units[unit]
    if (
      !factor ||
      factor >= 1440 ||
      (!!phrase(tokens, index - 1, grammar.delayBefore) && !phrase(tokens, index - 1, 'durationPrefix') && day?.b !== index) ||
      (is(key(tokens, index - 1), grammar.rangeEnd) && day?.b !== index) ||
      !!phrase(tokens, end + 1, grammar.delayAfter)
    )
      continue
    if (is(unit, grammar.pm) && (!clockH || n <= 12 || key(tokens, end + 1) === '.')) continue
    if (is(unit, grammar.shortMinute) && ![5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120].includes(n)) continue
    if (
      is(unit, grammar.compactHour) &&
      (clockH ||
        nativeClockPart(tokens, index) ||
        n > 4 ||
        is(key(tokens, index - 1), grammar.clockMarkers) ||
        (day?.b === index &&
          !tokens.some(
            (_, j) =>
              j !== index &&
              (is(key(tokens, j - 1), grammar.clockMarkers) || is(key(tokens, j - 1), grammar.rangeStart)) &&
              num(tokens, j) !== null,
          )))
    )
      continue
    if (
      is(unit, grammar.clockUnits) &&
      !is(unit, grammar.compactHour) &&
      n >= 1 &&
      (clockH || n > 4 || is(key(tokens, index - 1), grammar.clockMarkers))
    )
      continue
    end++
    let minutes = n * factor
    const next = quantity(tokens, end)
    if (factor === 60 && next && units[key(tokens, next.end)] === 1) {
      minutes += next.n
      end = next.end + 1
    } else if (factor === 60 && num(tokens, end) !== null && tokens[end - 1].b === tokens[end].a) {
      minutes += num(tokens, end)!
      end++
    }
    if (phrase(tokens, end, grammar.andHalf)) {
      minutes += factor / 2
      end = phrase(tokens, end, grammar.andHalf)
    }
    if (is(key(tokens, end), grammar.halfSuffix)) {
      minutes += factor / 2
      end++
    }
    const a = is(key(tokens, index - 1), grammar.forWords) || phrase(tokens, index - 1, 'durationPrefix') ? index - 1 : index
    out.push(piece('minutes', a, end, minutes, hyphen ? confidence.explicit : confidence.named))
  }
  return uncovered(out, guards)
}
function clock(tokens: Word[], index: number): { end: number; value: Clock; explicit: boolean; word: boolean } | null {
  const k = key(tokens, index),
    noon = phrase(tokens, index, grammar.noon),
    midnight = phrase(tokens, index, grammar.midnight)
  if (noon || midnight)
    return {
      end: noon || midnight,
      value: { hour: noon ? 12 : 0, minute: 0, exact: true },
      explicit: true,
      word: false,
    }
  const n = num(tokens, index),
    word = !/^\d+$/.test(k)
  if (
    n === null ||
    (word && is(k, grammar.nonHours)) ||
    is(key(tokens, index + 1), grammar.ordinal) ||
    n < 0 ||
    n > 2359
  )
    return null
  let hour = n,
    minute = 0,
    end = index + 1,
    explicit = false,
    exact = false
  const unit = key(tokens, end)
  if ([':', '.'].includes(unit) || is(unit, grammar.clockUnits)) {
    if (
      num(tokens, end + 1) !== null &&
      /^\d{1,2}$/.test(key(tokens, end + 1)) &&
      ([':', '.'].includes(unit) || tokens[end].b === tokens[end + 1].a)
    ) {
      minute = num(tokens, end + 1)!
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
  } else if (
    word &&
    !/^\d+$/.test(key(tokens, end)) &&
    num(tokens, end) !== null &&
    num(tokens, end)! >= 10 &&
    num(tokens, end)! < 60
  ) {
    minute = num(tokens, end)!
    end++
  }
  if (hour > 23 || minute > 59 || ([':', '.'].includes(unit) && key(tokens, index + 2).length !== 2)) return null
  if (is(key(tokens, end), grammar.halfSuffix)) {
    minute = 30
    end++
    explicit = true
  }
  if (is(key(tokens, end), grammar.minusMinutes) && num(tokens, end + 1) !== null) {
    hour--
    minute = 60 - num(tokens, end + 1)!
    end += 2
    explicit = true
  }
  return finishClock(tokens, end, hour, minute, exact, explicit, word)
}
function finishClock(
  tokens: Word[],
  end: number,
  hour: number,
  minute: number,
  exact: boolean,
  explicit: boolean,
  word: boolean,
): ReturnType<typeof clock> {
  let meridiem: number | undefined
  if (is(key(tokens, end), grammar.am) || is(key(tokens, end), grammar.pm)) {
    const short = key(tokens, end).length === 1
    if (!short || tokens[end].a === tokens[end - 1].b || key(tokens, end + 1) === '.') {
      meridiem = is(key(tokens, end), grammar.pm) ? 12 : 0
      end++
      if (key(tokens, end) === '.' && is(key(tokens, end + 1), grammar.dottedMinute)) {
        end += 2
        if (key(tokens, end) === '.') end++
      }
      explicit = true
    }
  }
  if (meridiem !== undefined && hour > 12) return null
  if (phrase(tokens, end, grammar.clockSuffix)) {
    end = phrase(tokens, end, grammar.clockSuffix)
    explicit = true
  }
  if (hour === 0 || hour > 12) exact = true
  return {
    end: end,
    value: {
      hour: hour,
      minute: minute,
      meridiem: meridiem,
      exact: exact,
    },
    explicit: explicit,
    word: word,
  }
}
interface ClockRead {
  tokens: Word[]
  input: HourInput
  day: Piece<Day> | undefined
  names: Piece[]
  out: Piece<Clock>[]
  blocked: (a: number, b: number) => boolean
}
export function clocks(
  tokens: Word[],
  input: HourInput,
  day: Piece<Day> | undefined,
  guards: Piece[],
  names: Piece[],
): Piece<Clock>[] {
  const out: Piece<Clock>[] = []
  const blocked = (a: number, b: number) => guards.some((g) => overlaps(g, { a, b }))
  const state: ClockRead = { tokens, input, day, names, out, blocked }
  for (let index = 0; index < tokens.length; index++) {
    if (tokens[index].opaque) continue
    readRelativeClock(state, index)
    readWordClock(state, index)
    readNumericClock(state, index)
  }
  for (const candidate of out) if (day && candidate.a < day.b && candidate.b > day.b) candidate.a = day.b
  return out.filter((p) => !blocked(p.a, p.b))
}
function relativeQuantity(tokens: Word[], index: number) {
  if (index < 0) return null
  const head = phrase(tokens, index, grammar.delayBefore)
  const q = quantity(tokens, head || index)
  if (!q || !grammar.shortUnit(units[key(tokens, q.end)])) return null
  const afterClock =
    phrase(tokens, index, 'relativeAfter') &&
    (is(key(tokens, q.end), grammar.compactHour) || lookup(tokens, q.end + 1, parts))
  if (afterClock) return null
  const factor = units[key(tokens, q.end)]
  let end = q.end + 1,
    minutes = q.n * factor
  const half = phrase(tokens, end, grammar.andHalf) || phrase(tokens, end, grammar.halfSuffix)
  if (half) {
    minutes += factor / 2
    end = half
  }
  const tail = phrase(tokens, end, grammar.delayAfter) || phrase(tokens, end, grammar.fromNow)
  const lengthHead = !!phrase(tokens, index, 'durationPrefix')
  return (head && !lengthHead) || tail ? { minutes, end: tail || end } : null
}
function readRelativeClock(state: ClockRead, index: number): void {
  const { tokens, input, out } = state
  if (state.day && index >= state.day.a && index < state.day.b) return
  const minuteNow = new Date(input.now)
  minuteNow.setSeconds(0, 0)
  if (phrase(tokens, index, grammar.now))
    out.push(
      piece(
        'time',
        index,
        phrase(tokens, index, grammar.now),
        {
          hour: input.now.getHours(),
          minute: input.now.getMinutes(),
          absolute: minuteNow,
        },
        confidence.certain,
      ),
    )
  const relative = relativeQuantity(tokens, index)
  if (!relative) return
  const absolute = endAt(minuteNow, relative.minutes)
  out.push(
    piece(
      'time',
      index,
      relative.end,
      { hour: absolute.getHours(), minute: absolute.getMinutes(), absolute },
      confidence.certain,
    ),
  )
}

function readWordClock(state: ClockRead, index: number): void {
  const { tokens, input, out } = state
  const k = key(tokens, index)
  if (phrase(tokens, index, grammar.allDay))
    out.push(
      piece(
        'time',
        index,
        phrase(tokens, index, grammar.allDay),
        {
          hour: input.workHours[0],
          minute: 0,
          exact: true,
          end: { hour: input.workHours[1], minute: 0, exact: true, workEnd: !!phrase(tokens, index, 'workEndSlot') },
        },
        confidence.certain,
      ),
    )
  if (
    (is(k, grammar.half) || is(k, grammar.quarter)) &&
    (((is(key(tokens, index + 1), grammar.past) || is(key(tokens, index + 1), grammar.untilHour)) &&
      num(tokens, index + 2) !== null) ||
      (is(k, grammar.half) && num(tokens, index + 1) !== null && !is(key(tokens, index + 1), grammar.numberArticles)))
  ) {
    const delta = is(k, grammar.half) ? 30 : 15,
      to = is(key(tokens, index + 1), grammar.untilHour),
      joined = is(key(tokens, index + 1), grammar.past) || to,
      hour = num(tokens, index + (joined ? 2 : 1))! - (to ? 1 : 0)
    out.push(
      piece(
        'time',
        prefix(tokens, index, [
          ...terms(grammar.clockMarkers),
          ...terms(grammar.inWords),
          ...terms(grammar.rangeStart),
        ]),
        index + (joined ? 3 : 2),
        { hour: (hour + 12) % 12 || 12, minute: to ? 60 - delta : delta },
        confidence.explicit,
      ),
    )
  }
  if (phrase(tokens, index, grammar.workEnd))
    out.push(
      piece(
        'time',
        prefix(tokens, index, terms(grammar.clockMarkers)),
        phrase(tokens, index, grammar.workEnd),
        { hour: input.workHours[1], minute: 0, exact: true, workEnd: !!phrase(tokens, index, 'workEndSlot') },
        confidence.certain,
      ),
    )
}
function readClockRange(state: ClockRead, index: number, parsedClock: NonNullable<ReturnType<typeof clock>>): boolean {
  const { tokens, out, blocked, day } = state
  const firstPart =
    phrase(tokens, parsedClock.end, grammar.rangeJoin) && /^\d/.test(key(tokens, parsedClock.end + 1))
      ? null
      : lookup(tokens, parsedClock.end, parts)
  const join = firstPart?.end ?? parsedClock.end
  const connector = key(tokens, join)
  if (is(connector, grammar.rangeJoin) || phrase(tokens, join, grammar.rangeJoin)) {
    const end = clock(tokens, join + 1)
    if (end) {
      const lastPart = lookup(tokens, end.end, parts)
      const half = (part: string) => (part === 'morning' ? 0 : 12)
      if (firstPart && parsedClock.value.meridiem === undefined && !parsedClock.value.exact)
        parsedClock.value.meridiem = half(firstPart.value)
      if (
        lastPart &&
        !blocked(end.end, lastPart.end) &&
        !(parsedClock.value.exact && !firstPart && end.value.hour < parsedClock.value.hour)
      ) {
        if (end.value.meridiem === undefined && !end.value.exact) end.value.meridiem = half(lastPart.value)
        end.end = lastPart.end
      }
    }
    if (
      end &&
      !blocked(join + 1, end.end) &&
      (parsedClock.value.hour !== end.value.hour ||
        parsedClock.value.minute !== end.value.minute ||
        parsedClock.value.meridiem !== end.value.meridiem) &&
      (day ||
        is(key(tokens, index - 1), grammar.clockMarkers) ||
        is(key(tokens, index - 1), grammar.rangeStart) ||
        parsedClock.explicit ||
        end.explicit)
    ) {
      let a = prefix(tokens, index, [
        ...terms(grammar.clockMarkers),
        ...terms(grammar.inWords),
        ...terms(grammar.rangeStart),
      ])
      if (is(key(tokens, a - 1), grammar.rangeStart)) a--
      out.push(
        piece(
          'time',
          a,
          end.end,
          { ...parsedClock.value, end: end.value },
          parsedClock.explicit || end.explicit ? confidence.explicit : confidence.context,
        ),
      )
      return true
    }
  }
  return false
}
function readNumericClock(state: ClockRead, index: number): void {
  const { tokens, day, out, blocked } = state
  const k = key(tokens, index)
  const counts = dictionary('counts')
  if (is(key(tokens, index - 1), 'clockFrames') || phrase(tokens, index - 1, 'clockFrames')) return
  const parsedClock = clock(tokens, index)
  if (
    parsedClock &&
    tokens[parsedClock.end]?.locale === 0 &&
    is(key(tokens, parsedClock.end), 'clockFinish') &&
    !/^\d/.test(key(tokens, parsedClock.end + 1))
  )
    parsedClock.end++
  if (
    !parsedClock ||
    blocked(index, parsedClock.end) ||
    counts.includes(key(tokens, parsedClock.end)) ||
    grammar.shortUnit(units[key(tokens, parsedClock.end)]) ||
    ['%', '$', '#'].includes(key(tokens, index - 1)) ||
    (is(key(tokens, index - 1), 'numberedNouns') && !parsedClock.explicit) ||
    (/^[A-Z]{2,3}$/.test(tokens[index - 1]?.text ?? '') && /^\d{3,}$/.test(k)) ||
    key(tokens, parsedClock.end) === '%' ||
    (is(key(tokens, index - 1), grammar.rangeEnd) && day?.b !== index)
  )
    return
  if (
    (key(tokens, index - 1) === '-' &&
      tokens[index - 1].b === tokens[index].a &&
      /^\d/.test(key(tokens, index - 2))) ||
    (key(tokens, parsedClock.end) === '-' &&
      /^\d{3,}$/.test(key(tokens, parsedClock.end + 1)) &&
      !day &&
      !is(key(tokens, index - 1), grammar.clockMarkers))
  )
    return
  if (
    parsedClock.word &&
    !is(key(tokens, index - 1), grammar.clockMarkers) &&
    !parsedClock.explicit &&
    bareClockStart(tokens, index) === null
  )
    return
  if (key(tokens, parsedClock.end) === '-' && /^\d{3,}$/.test(k) && key(tokens, parsedClock.end + 2) === '-')
    return
  if (key(tokens, parsedClock.end) === '/' || key(tokens, index - 1) === '/') return
  if (readClockRange(state, index, parsedClock)) return
  if (!clockPosition(state, index, parsedClock)) return
  const bareStart = bareClockStart(tokens, index)
  const tail = phrase(tokens, parsedClock.end, 'bareClockTail')
  if (
    tail &&
    !phrase(tokens, parsedClock.end, 'insteadOf') &&
    (bareStart !== null || is(key(tokens, index - 1), grammar.clockMarkers))
  )
    parsedClock.end = tail
  out.push(
    piece(
      'time',
      bareStart ??
        prefix(tokens, index, [
          ...terms(grammar.clockMarkers),
          ...terms(grammar.inWords),
          ...terms(grammar.rangeStart),
        ]),
      parsedClock.end,
      parsedClock.value,
      parsedClock.explicit ? confidence.explicit : confidence.context,
    ),
  )
}
function bareClockStart(tokens: Word[], index: number): number | null {
  for (let a = Math.max(0, index - 4); a < index; a++) if (phrase(tokens, a, 'bareClockHead') === index) return a
  return null
}
export function lastWorkHour(day: Date, minutes: number, input: HourInput): Date {
  const end = atHour(day, input.workHours[1])
  const first = atHour(day, input.workHours[0])
  for (let time = new Date(+end - minutes * 60000); time >= first; time = new Date(+time - 5 * 60000)) {
    const finish = endAt(time, minutes)
    if (!(input.busy ?? []).some((slot) => time < slot.end && finish > slot.start)) return time
  }
  return first
}
function clockPosition(
  state: ClockRead,
  index: number,
  parsedClock: NonNullable<ReturnType<typeof clock>>,
): boolean {
  const { tokens, day, names } = state
  const k = key(tokens, index)
  const clockH = tokens[index].locale > 0
  const before = key(tokens, index - 1),
    after =
      parsedClock.end === tokens.length ||
      day?.a === parsedClock.end ||
      parts[key(tokens, parsedClock.end)] !== undefined
  const personBefore = names.some((p) => p.b === index),
    mealBefore = Object.keys(meals).some((m) => match(tokens, index - m.split(' ').length, m) === index)
  const dayBefore =
    day?.b === index ||
    (day?.b === index - 1 && (key(tokens, index - 1) === ',' || parts[key(tokens, index - 1)] !== undefined))
  const marked =
    is(before, grammar.clockMarkers) ||
    is(before, grammar.rangeStart) ||
    bareClockStart(tokens, index) !== null ||
    moveToAt(tokens, index - 1)
  const dayAfter =
    k.length >= 3 &&
    (day?.a === parsedClock.end || (day?.a === parsedClock.end + 1 && !!parts[key(tokens, parsedClock.end)]))
  const standup = is(before, 'standups') && parsedClock.end === tokens.length && k.length >= 3
  if (
    !parsedClock.explicit &&
    !marked &&
    !dayBefore &&
    !dayAfter &&
    !standup &&
    !((personBefore || mealBefore) && after)
  )
    return false
  if (
    /^\d{4}$/.test(k) &&
    !k.startsWith('0') &&
    !marked &&
    !dayBefore &&
    !dayAfter &&
    !standup &&
    !is(key(tokens, index + 1), grammar.am) &&
    !is(key(tokens, index + 1), grammar.pm)
  )
    return false
  if (/^\d{4}$/.test(k) && Number(k) >= 1900 && Number(k) <= 2100 && !marked && !parsedClock.explicit)
    return false
  // A short English h suffix is a length except in a clock position.
  if (
    is(key(tokens, index + 1), grammar.compactHour) &&
    parsedClock.value.hour <= 4 &&
    !clockH &&
    !nativeClockPart(tokens, index) &&
    !marked &&
    !dayBefore &&
    parsedClock.end === index + 2
  )
    return false
  return true
}
export function resolveClock(
  parsedClock: Clock,
  day: Date,
  input: HourInput,
  fixed: boolean,
  hint: number | null,
  nextHalf = false,
): Date {
  if (parsedClock.absolute) return new Date(parsedClock.absolute)
  let hour = parsedClock.hour
  if (parsedClock.meridiem !== undefined) hour = (hour % 12) + parsedClock.meridiem
  else if (!parsedClock.exact) {
    const base = hour % 12,
      choices = [base, base + 12],
      awake = choices.filter((h) => inside(h + parsedClock.minute / 60, input.waking))
    if (hint !== null) hour = base + hint
    else if (parsedClock.end?.meridiem !== undefined) {
      const end = (parsedClock.end.hour % 12) + parsedClock.end.meridiem
      hour =
        base + parsedClock.end.meridiem + parsedClock.minute / 60 < end + parsedClock.end.minute / 60
          ? base + parsedClock.end.meridiem
          : base
    } else if (parsedClock.end && parsedClock.end.hour === 12) hour = base
    else if (!fixed || (nextHalf && isoDate(day) === isoDate(input.now)))
      hour = awake.find((h) => atHour(day, h + parsedClock.minute / 60) > input.now) ?? awake[0] ?? base
    else hour = awake.find((h) => inside(h + parsedClock.minute / 60, input.workHours)) ?? awake[0] ?? base
  }
  let start = atHour(day, hour + parsedClock.minute / 60)
  if (!fixed && start < input.now) start = addDays(start, 1)
  return start
}
export function rangeMinutes(parsedClock: Clock, start: Date): number | null {
  if (!parsedClock.end) return null
  const end = parsedClock.end,
    from = start.getHours() * 60 + start.getMinutes()
  const possibilities =
    end.meridiem !== undefined
      ? [(end.hour % 12) * 60 + end.meridiem * 60 + end.minute]
      : end.exact
        ? [end.hour * 60 + end.minute]
        : [(end.hour % 12) * 60 + end.minute, ((end.hour % 12) + 12) * 60 + end.minute]
  return Math.min(...possibilities.map((n) => (n - from + 1440) % 1440 || 1440))
}
export function zone(tokens: Word[], time: Piece<Clock> | undefined): Piece<string | number> | undefined {
  const k = time ? key(tokens, time.b) : ''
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
  tokens: Word[],
  input: HourInput,
  guards: Piece[] = [],
): { frame: [number, number] | null; hint: number | null } {
  const guarded = (index: number) => guards.some((guard) => index >= guard.a && index < guard.b)
  let hint: number | null = null,
    byActivity = false,
    frame: [number, number] | null = activityFrame(tokens, input.waking, guarded)
  for (let index = 0; index < tokens.length; index++) {
    if (guarded(index)) continue
    const half = lookup(tokens, index, halves)
    if (half && (tokens[index].locale === 0 || !parts[key(tokens, index)])) {
      hint = half.value
      // A word for what takes place has its frame from its activity: "party planning call" has none.
      byActivity = !!lookup(tokens, index, meals) || !!lookup(tokens, index, dictionary('occasions'))
    }
  }
  for (let index = 0; index < tokens.length; index++) {
    const found = lookup(tokens, index, dictionary('frames'))
    if (found) {
      frame = {
        workTail: [input.workHours[1] - 2, input.workHours[1]],
        workStart: [input.workHours[0], input.workHours[0] + 2],
        midday: [12, 14],
        afterWork: [input.workHours[1], input.waking[1]],
        beforeWork: [input.waking[0], input.workHours[0]],
        afterLunch: [13, input.workHours[1]],
        beforeLunch: [input.workHours[0], 12],
      }[found.value] as [number, number]
    }
    if (phrase(tokens, index, grammar.beforeLunch)) frame = [9, 12]
    if (phrase(tokens, index, grammar.afterLunch)) frame = [13, 17]
    if (phrase(tokens, index, grammar.afterWork)) frame = [input.workHours[1], input.waking[1]]
    if (phrase(tokens, index, grammar.beforeWork)) frame = [input.waking[0], input.workHours[0]]
  }
  if (!frame && hint !== null && !byActivity) frame = hint === 12 ? [18, input.waking[1]] : [input.waking[0], 12]
  return { hint: hint, frame: frame }
}
export const partFrame = (part: string, input: HourInput): [number, number] =>
  part === 'morning'
    ? [input.waking[0], 12]
    : part === 'midday'
      ? [11.5, 14]
      : part === 'afternoon'
        ? [13, 17]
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
  stay = false,
  firstFreeFrame = false,
  partSaid = false,
): Date {
  const { now, workHours, waking } = input
  if (part && part[0] === part[1]) {
    const nearest = atHour(day, part[0])
    return !fixed && nearest < now ? addDays(nearest, 1) : nearest
  }
  const boundsOf = (d: Date) => {
    const awake = hoursSpan(d, waking),
      partSpan = part ? hoursSpan(d, part) : awake
    return {
      start: new Date(Math.max(+awake.start, +partSpan.start)),
      end: new Date(Math.min(+awake.end, +partSpan.end)),
    }
  }
  const slotsFor = (d: Date) => {
    const bounds = boundsOf(d)
    const within = (slot: Busy, rank: number) => ({
      start: new Date(Math.max(+slot.start, +bounds.start)),
      end: new Date(Math.min(+slot.end, +bounds.end)),
      rank,
    })
    const windows = (input.windows ?? [])
      .filter((tokens) => tokens.kind !== 'careful')
      .map((tokens) => within(tokens, tokens.kind === 'best' ? 0 : 1))
    const work = [-1, 0, 1].map((offset) => within(hoursSpan(addDays(d, offset), workHours), 2))
    return [...windows, ...work, { ...bounds, rank: 3 }]
  }
  // A part of the day that was said, today, takes the first free hour in it; every other line takes the best good part.
  const good = input.windows !== undefined && !firstFreeFrame && !past && !(partSaid && fixed && stay && isoDate(day) === isoDate(now))
  const pickGood = (days: Date[]): Date | null => {
    const busy = input.busy ?? [], windows = input.windows ?? []
    const best = goodStart(days, minutes, now, windows, busy, (d) => boundsOf(d))
    if (best) return best
    const slots = days.flatMap(slotsFor).filter((slot) => slot.rank >= 2).sort((a, b) => a.rank - b.rank || +a.start - +b.start)
    return ordinaryStart(slots, minutes, now, windows, busy)
  }
  const pick = (days: Date[]) => {
    if (good) return pickGood(days)
    const firstFree = firstFreeFrame || (fixed && stay && isoDate(day) === isoDate(now))
    const slots = days
      .flatMap(slotsFor)
      .sort((a, b) => (firstFree ? +a.start - +b.start || a.rank - b.rank : a.rank - b.rank || +a.start - +b.start))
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
  if (fixed && stay) return atHour(day, (part ?? workHours)[0])
  for (let offset = 1; offset <= 366; offset++) {
    const next = pick([addDays(day, offset)])
    if (next) return next
  }
  return atHour(addDays(day, 367), waking[0])
}
