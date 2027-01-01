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
  hour: number
  minute: number
  meridiem?: number
  exact?: boolean
  end?: Clock
  absolute?: Date
}
export const atHour = (day: Date, hour: number): Date => {
  const time = new Date(day)
  time.setHours(0, Math.round(hour * 60), 0, 0)
  return time
}
const endAt = (d: Date, minutes: number) => new Date(+d + minutes * 60000)
export const inside = (hour: number, hours: [number, number]) =>
  hours[1] > hours[0] ? hour >= hours[0] && hour < hours[1] : hour >= hours[0] || hour < hours[1]
function quantity(w: Word[], i: number): { n: number; end: number } | null {
  let n = num(w, i),
    end = i + 1
  if (n === null) return null
  if (key(w, end) === '.' && /^\d+$/.test(key(w, end + 1))) {
    n += Number('0.' + key(w, end + 1))
    end += 2
  }
  if (n === 0.5 && is(key(w, end), grammar.numberArticles)) end++
  return { n, end: end }
}
export function lengths(w: Word[], day: Piece<Day> | undefined, guards: Piece[]): Piece<number>[] {
  const out: Piece<number>[] = []
  for (let i = 0; i < w.length; i++) {
    const clockH = w[i].locale > 0
    const q = quantity(w, i)
    if (!q) continue
    if ([':', '.'].includes(key(w, i - 1))) continue
    if (num(w, i - 1) === 0.5 && is(key(w, i), grammar.numberArticles)) continue
    let { n, end: end } = q,
      unit = key(w, end),
      hyphen = unit === '-'
    if (hyphen) unit = key(w, ++end)
    const factor = units[unit]
    if (
      !factor ||
      factor >= 1440 ||
      is(key(w, i - 1), grammar.delayBefore) ||
      (is(key(w, i - 1), grammar.rangeEnd) && day?.b !== i) ||
      !!phrase(w, end + 1, grammar.delayAfter)
    )
      continue
    if (is(unit, grammar.pm) && (!clockH || n <= 12 || key(w, end + 1) === '.')) continue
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
      (n >= 1 && (clockH || n > 4 || is(key(w, i - 1), grammar.clockMarkers)))
    )
      continue
    end++
    let minutes = n * factor
    const next = quantity(w, end)
    if (factor === 60 && next && units[key(w, next.end)] === 1) {
      minutes += next.n
      end = next.end + 1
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
): { end: number; value: Clock; explicit: boolean; word: boolean } | null {
  const k = key(w, i),
    noon = phrase(w, i, grammar.noon),
    midnight = phrase(w, i, grammar.midnight)
  if (noon || midnight)
    return {
      end: noon || midnight,
      value: { hour: noon ? 12 : 0, minute: 0, exact: true },
      explicit: true,
      word: false,
    }
  const n = num(w, i),
    word = !/^\d+$/.test(k)
  if (
    n === null ||
    (word && is(k, grammar.nonHours)) ||
    is(key(w, i + 1), grammar.ordinal) ||
    n < 0 ||
    n > 2359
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
  return finishClock(w, end, hour, minute, exact, explicit, word)
}
function finishClock(w: Word[], end: number, hour: number, minute: number, exact: boolean, explicit: boolean, word: boolean): ReturnType<typeof clock> {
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
interface ClockRead { w: Word[]; input: HourInput; day: Piece<Day> | undefined; names: Piece[]; out: Piece<Clock>[]; blocked: (a: number, b: number) => boolean }
export function clocks(
  w: Word[],
  input: HourInput,
  day: Piece<Day> | undefined,
  guards: Piece[],
  names: Piece[],
): Piece<Clock>[] {
  const out: Piece<Clock>[] = []
  const blocked = (a: number, b: number) => guards.some((g) => overlaps(g, { a, b }))
  const state: ClockRead = { w, input, day, names, out, blocked }
  for (let i = 0; i < w.length; i++) {
    if (w[i].opaque) continue
    readRelativeClock(state, i)
    readWordClock(state, i)
    readNumericClock(state, i)
  }
  for (const candidate of out) if (day && candidate.a < day.b && candidate.b > day.b) candidate.a = day.b
  return out.filter((p) => !blocked(p.a, p.b))
}
function readRelativeClock(state: ClockRead, i: number): void {
  const { w, input, out } = state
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
          hour: input.now.getHours(),
          minute: input.now.getMinutes(),
          absolute: minuteNow,
        },
        confidence.certain,
      ),
    )
  const q = quantity(w, is(k, grammar.delayBefore) ? i + 1 : i)
  if (
    q &&
    (is(k, grammar.delayBefore) || !!phrase(w, q.end + 1, grammar.delayAfter)) &&
    grammar.shortUnit(units[key(w, q.end)])
  ) {
    let delay = q.n * units[key(w, q.end)],
      end = q.end + 1
    if (phrase(w, end, grammar.andHalf)) {
      delay += 30
      end = phrase(w, end, grammar.andHalf)
    }
    if (phrase(w, end, grammar.delayAfter)) end++
    const absolute = endAt(minuteNow, delay)
    out.push(
      piece(
        'time',
        i,
        end,
        {
          hour: absolute.getHours(),
          minute: absolute.getMinutes(),
          absolute: absolute,
        },
        confidence.certain,
      ),
    )
  }
}
function readWordClock(state: ClockRead, i: number): void {
  const { w, input, out } = state
  const k = key(w, i)
  if (phrase(w, i, grammar.allDay))
    out.push(
      piece(
        'time',
        i,
        phrase(w, i, grammar.allDay),
        {
          hour: input.workHours[0],
          minute: 0,
          exact: true,
          end: { hour: input.workHours[1], minute: 0, exact: true },
        },
        confidence.certain,
      ),
    )
  if (
    (is(k, grammar.half) || is(k, grammar.quarter)) &&
    ((is(key(w, i + 1), grammar.past) || is(key(w, i + 1), grammar.untilHour)) && num(w, i + 2) !== null || is(k, grammar.half) && num(w, i + 1) !== null && !is(key(w, i + 1), grammar.numberArticles))
  ) {
    const delta = is(k, grammar.half) ? 30 : 15,
      to = is(key(w, i + 1), grammar.untilHour),
      joined = is(key(w, i + 1), grammar.past) || to,
      hour = num(w, i + (joined ? 2 : 1))! - (to ? 1 : 0)
    out.push(
      piece(
        'time',
        prefix(w, i, [...terms(grammar.clockMarkers), ...terms(grammar.inWords), ...terms(grammar.rangeStart)]),
        i + (joined ? 3 : 2),
        { hour: (hour + 12) % 12 || 12, minute: to ? 60 - delta : delta },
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
        { hour: input.workHours[1], minute: 0, exact: true },
        confidence.certain,
      ),
    )
}
function readClockRange(state: ClockRead, i: number, c: NonNullable<ReturnType<typeof clock>>): boolean {
  const { w, out, blocked, day } = state
  const firstPart = phrase(w,c.end,grammar.rangeJoin) && /^\d/.test(key(w,c.end+1)) ? null : lookup(w, c.end, parts)
  const join = firstPart?.end ?? c.end
  const connector = key(w, join)
  if (is(connector, grammar.rangeJoin) || phrase(w,join,grammar.rangeJoin)) {
    const end = clock(w, join + 1)
    if (end) {
      const lastPart = lookup(w, end.end, parts)
      const half = (part: string) => part === 'morning' ? 0 : 12
      if (firstPart && c.value.meridiem === undefined && !c.value.exact) c.value.meridiem = half(firstPart.value)
      if (lastPart && !blocked(end.end,lastPart.end) && !(c.value.exact && !firstPart && end.value.hour < c.value.hour)) {
        if (end.value.meridiem === undefined && !end.value.exact) end.value.meridiem = half(lastPart.value)
        end.end = lastPart.end
      }
    }
    if (
      end &&
      !blocked(join + 1, end.end) &&
      (c.value.hour !== end.value.hour ||
        c.value.minute !== end.value.minute ||
        c.value.meridiem !== end.value.meridiem) &&
      (day ||
        is(key(w, i - 1), grammar.clockMarkers) ||
        is(key(w, i - 1), grammar.rangeStart) ||
        c.explicit ||
        end.explicit)
    ) {
      let a = prefix(w, i, [...terms(grammar.clockMarkers), ...terms(grammar.inWords), ...terms(grammar.rangeStart)])
      if (is(key(w, a - 1), grammar.rangeStart)) a--
      out.push(
        piece(
          'time',
          a,
          end.end,
          { ...c.value, end: end.value },
          c.explicit || end.explicit ? confidence.explicit : confidence.context,
        ),
      )
      return true
    }
  }
  return false
}
function readNumericClock(state: ClockRead, i: number): void {
  const { w, day, names, out, blocked } = state
  const k = key(w, i)
  const clockH = w[i].locale > 0
  const counts = dictionary('counts')
  if (is(key(w, i - 1), 'clockFrames') || phrase(w, i - 1, 'clockFrames')) return
  const c = clock(w, i)
  if (c && w[c.end]?.locale === 0 && is(key(w, c.end), 'clockFinish') && !/^\d/.test(key(w, c.end + 1))) c.end++
  if (
    !c ||
    blocked(i, c.end) ||
    counts.includes(key(w, c.end)) ||
    grammar.shortUnit(units[key(w, c.end)]) ||
    ['%', '$', '#'].includes(key(w, i - 1)) ||
    (is(key(w, i - 1), 'numberedNouns') && !c.explicit) ||
    (/^[A-Z]{2,3}$/.test(w[i - 1]?.text ?? '') && /^\d{3,}$/.test(k)) ||
    key(w, c.end) === '%' ||
    (is(key(w, i - 1), grammar.rangeEnd) && day?.b !== i)
  )
    return
  if (
    (key(w, i - 1) === '-' && w[i - 1].b === w[i].a && /^\d/.test(key(w,i-2))) ||
    (key(w, c.end) === '-' && /^\d{3,}$/.test(key(w, c.end + 1)) && !day && !is(key(w, i - 1), grammar.clockMarkers))
  )
    return
  if (c.word && !is(key(w, i - 1), grammar.clockMarkers) && !c.explicit) return
  if (key(w, c.end) === '-' && /^\d{3,}$/.test(k) && key(w, c.end + 2) === '-') return
  if (key(w, c.end) === '/' || key(w, i - 1) === '/') return
  if (readClockRange(state, i, c)) return
  const before = key(w, i - 1),
    after = c.end === w.length || day?.a === c.end || parts[key(w, c.end)] !== undefined
  const personBefore = names.some((p) => p.b === i),
    mealBefore = Object.keys(meals).some((m) => match(w, i - m.split(' ').length, m) === i)
  const dayBefore =
    day?.b === i || (day?.b === i - 1 && (key(w, i - 1) === ',' || parts[key(w, i - 1)] !== undefined))
  const marked = is(before, grammar.clockMarkers) || is(before, grammar.rangeStart)
  const dayAfter = k.length >= 3 && (day?.a === c.end || day?.a === c.end + 1 && !!parts[key(w, c.end)])
  const standup = is(before, 'standups') && c.end === w.length && k.length >= 3
  if (!c.explicit && !marked && !dayBefore && !dayAfter && !standup && !((personBefore || mealBefore) && after)) return
  if (/^\d{4}$/.test(k) && !k.startsWith('0') && !marked && !dayBefore && !dayAfter && !standup && !is(key(w, i + 1), grammar.am) && !is(key(w, i + 1), grammar.pm)) return
  if (/^\d{4}$/.test(k) && (Number(k) >= 1900 && Number(k) <= 2100) && !marked && !c.explicit) return
  // A short English h suffix is a length except in a clock position.
  if (
    is(key(w, i + 1), grammar.compactHour) &&
    c.value.hour <= 4 &&
    !clockH &&
    !marked &&
    !dayBefore &&
    c.end === i + 2
  )
    return
  out.push(
    piece(
      'time',
      prefix(w, i, [...terms(grammar.clockMarkers), ...terms(grammar.inWords), ...terms(grammar.rangeStart)]),
      c.end,
      c.value,
      c.explicit ? confidence.explicit : confidence.context,
    ),
  )
}
export function resolveClock(
  c: Clock,
  day: Date,
  input: HourInput,
  fixed: boolean,
  hint: number | null,
  nextHalf = false,
): Date {
  if (c.absolute) return new Date(c.absolute)
  let hour = c.hour
  if (c.meridiem !== undefined) hour = (hour % 12) + c.meridiem
  else if (!c.exact) {
    const base = hour % 12,
      choices = [base, base + 12],
      awake = choices.filter((h) => inside(h + c.minute / 60, input.waking))
    if (hint !== null) hour = base + hint
    else if (c.end?.meridiem !== undefined) {
      const end = (c.end.hour % 12) + c.end.meridiem
      hour =
        base + c.end.meridiem + c.minute / 60 <
        end + c.end.minute / 60
          ? base + c.end.meridiem
          : base
    } else if (c.end && c.end.hour === 12) hour = base
    else if (!fixed || (nextHalf && isoDate(day) === isoDate(input.now)))
      hour = awake.find((h) => atHour(day, h + c.minute / 60) > input.now) ?? awake[0] ?? base
    else hour = awake.find((h) => inside(h + c.minute / 60, input.workHours)) ?? awake[0] ?? base
  }
  let start = atHour(day, hour + c.minute / 60)
  if (!fixed && start < input.now) start = addDays(start, 1)
  return start
}
export function rangeMinutes(c: Clock, start: Date): number | null {
  if (!c.end) return null
  const end = c.end,
    from = start.getHours() * 60 + start.getMinutes()
  const possibilities =
    end.meridiem !== undefined
      ? [(end.hour % 12) * 60 + end.meridiem * 60 + end.minute]
      : end.exact
        ? [end.hour * 60 + end.minute]
        : [
            (end.hour % 12) * 60 + end.minute,
            ((end.hour % 12) + 12) * 60 + end.minute,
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
): { frame: [number, number] | null; hint: number | null } {
  let hint: number | null = null,
    frame: [number, number] | null = null
  for (let i = 0; i < w.length; i++) {
    if (guards.some((guard) => i >= guard.a && i < guard.b)) continue
    const meal = lookup(w, i, meals),
      half = lookup(w, i, halves)
    if (meal) frame = meal.value
    if (half && (w[i].locale === 0 || !parts[key(w, i)])) hint = half.value
  }
  for (let i = 0; i < w.length; i++) {
    const found = lookup(w, i, dictionary('frames'))
    if (found) {
      frame = { workTail: [input.workHours[1] - 2, input.workHours[1]], workStart: [input.workHours[0], input.workHours[0] + 2], midday: [12, 14], afterWork: [input.workHours[1], input.waking[1]], beforeWork: [input.waking[0], input.workHours[0]], afterLunch: [13, input.workHours[1]], beforeLunch: [input.workHours[0], 12] }[found.value] as [number, number]
    }
    if (phrase(w, i, grammar.beforeLunch)) frame = [9, 12]
    if (phrase(w, i, grammar.afterLunch)) frame = [13, 17]
    if (phrase(w, i, grammar.afterWork)) frame = [input.workHours[1], input.waking[1]]
    if (phrase(w, i, grammar.beforeWork)) frame = [input.waking[0], input.workHours[0]]
  }
  if (!frame && hint !== null) frame = hint === 12 ? [18, input.waking[1]] : [input.waking[0], 12]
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
    const firstFree = fixed && stay && isoDate(day) === isoDate(now)
    const slots = days.flatMap(slotsFor).sort((a, b) => firstFree ? +a.start - +b.start || a.rank - b.rank : a.rank - b.rank || +a.start - +b.start)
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
