import * as grammar from './words'
import * as confidence from './pieces'
import { addDays, isoDate } from '../dates'
import { dictionary, parts, weekdays, meals, is, partDays, pluralBase } from './words'
import {
  key,
  moveToAt,
  lookup,
  match,
  phrase,
  language as setLanguage,
  overlaps,
  uncovered,
  piece,
  rest,
  select,
  words,
  type Piece,
  type Word,
  type Kind,
} from './pieces'
import { readNames, readPlaces, protectedNames, type Person } from './names'
import { readQueryDays } from './query'
import { readDays, meetingDay, weekdayDate, type Day } from './when'
import {
  chooseHour,
  lastWorkHour,
  clocks,
  frameOf,
  inZone,
  lengths,
  partFrame,
  rangeMinutes,
  resolveClock,
  zone,
  type Busy,
  type Clock,
} from './hour'
export { asTitle } from './title'
export interface SentenceInput {
  now: Date
  people: Person[]
  dayFirst: boolean
  waking: [number, number]
  workHours: [number, number]
  workdays?: number[]
  weekStart?: number
  busy?: Busy[]
  windows?: Busy[]
  /** how long a meeting takes when the line does not say: half an hour */
  minutes?: number
  /** the question looks back: a weekday, a date or a month without a year is the last one */
  back?: boolean
}
export interface Sentence {
  title: string
  attendeeIds: string[]
  start: Date
  minutes: number
  place: string
  said: {
    title: boolean
    people: boolean
    day: boolean
    time: boolean
    minutes: boolean
    place: boolean
  }
  ambiguous: { name: string; ids: string[] }[]
  unknown: string[]
  suggested: boolean
  repeats: boolean
}
export interface When {
  /** An explicit calendar expression, rather than today inferred from a day part. */
  daySaid?: boolean
  span: 'day' | 'days' | 'weekend' | 'week' | 'month' | 'year' | null
  from: string | null
  to: string | null
  start: Date | null
  minutes: number | null
  part: 'morning' | 'midday' | 'afternoon' | 'evening' | null
  repeats: boolean
  rest: string
}
const repeatWords = dictionary('repeats')
interface PartPiece extends Piece<When['part']> {
  frame?: [number, number]
  tail?: Piece
}
function qualifiedPart(w: Word[], index: number, day: Piece<Day> | undefined): PartPiece | null {
  const frames = dictionary('partFrames')
  let found = lookup(w, index, frames)
  let tail: Piece | undefined
  if (!found && day?.a === index + 1 && day.value.span === 'day') {
    const joined = lookup([w[index], ...w.slice(day.b)], 0, frames)
    if (joined) {
      found = { ...joined, end: day.a }
      tail = piece('part', day.b, day.b + joined.end - 1, null, confidence.marked)
    }
  }
  if (!found) return null
  if (day && found.end === day.b && day.a > index) found = { ...found, end: day.a }
  const [part, start, end] = found.value
  const beginning = Array.from({ length: index }, (_, a) => a).find((a) => phrase(w, a, grammar.partPrefix) === index)
  return { ...piece('part', beginning ?? index, found.end, part, confidence.explicit), frame: [start, end], tail }
}
function readParts(
  w: Word[],
  day: Piece<Day> | undefined,
  time: Piece<Clock> | undefined,
  ask: boolean,
  guards: Piece[],
): PartPiece[] {
  const result: PartPiece[] = []
  for (let i = 0; i < w.length; i++) {
    const end = phrase(w, i, 'firstThing')
    if (ask && end && day?.a === end) result.push(piece('part', i, end, 'morning', confidence.named))
  }
  for (let i = 0; i < w.length; i++) {
    const qualified = qualifiedPart(w, i, day)
    if (qualified) result.push(qualified)
    const question = ask && lookup(w, i, dictionary('questionParts'))
    if (question) result.push(piece('part', i, question.end, question.value, confidence.explicit))
    const paired = lookup(w, i, partDays)
    const found = paired
      ? {
          end: i + paired.value[2],
          value: paired.value[0],
        }
      : lookup(w, i, parts)
    if (
      (lookup(w, i - 1, repeatWords)?.end ?? 0) > i ||
      !found ||
      Object.keys(meals).some((m) => match(w, i - m.split(' ').length + 1, m) === found.end)
    )
      continue
    const k = key(w, i),
      prev = key(w, i - 1)
    const contextual =
      is(k, grammar.todayPart) ||
      !!phrase(w, found.end, 'partQuestion') ||
      (ask && !!day && day.value.span !== 'day' && Object.hasOwn(grammar.english.parts, w[i].raw)) ||
      is(prev, grammar.datePrefix) ||
      day?.b === i ||
      (day?.a === found.end && is(k, grammar.partBeforeDay)) ||
      !!paired ||
      time?.b === i ||
      is(prev, grammar.inWords) ||
      is(prev, grammar.queryCurrent) ||
      Array.from({ length: i }, (_, a) => a).some((a) => phrase(w, a, grammar.partPrefix) === i) ||
      is(prev, grammar.clockMarkers) ||
      !!phrase(w, i - 1, 'clockHead') ||
      (i >= 2 && phrase(w, i - 2, grammar.partPrefix) === i)
    if (!contextual) continue
    if (time && !partFits(w, i, found.value!, time.value)) continue
    const possessive = Array.from({ length: i }, (_, a) => a).find((a) => phrase(w, a, grammar.partPrefix) === i)
    const prefixStart =
      possessive ??
      (i >= 2 && phrase(w, i - 2, grammar.partPrefix) === i
        ? i - 2
        : is(prev, grammar.clockMarkers) || moveToAt(w, i - 1) || is(prev, grammar.current) || !!phrase(w, i - 1, 'clockHead')
          ? i - 1
          : i)
    const a = guards.some((p) => overlaps(p, { a: prefixStart, b: i })) ? i : prefixStart
    result.push(piece('part', a, phrase(w, found.end, 'partQuestion') || found.end, found.value, confidence.named))
  }
  return result
}
function partFits(w: Word[], i: number, part: string, clock: Clock): boolean {
  const bounds = lookup(w, i, dictionary('partBounds'))?.value
  const hours =
    clock.meridiem !== undefined
      ? [(clock.hour % 12) + clock.meridiem]
      : clock.exact
        ? [clock.hour]
        : [clock.hour % 12, (clock.hour % 12) + 12]
  if (bounds)
    return hours.some((hour) =>
      bounds[0] > bounds[1] ? hour >= bounds[0] || hour <= bounds[1] : hour >= bounds[0] && hour <= bounds[1],
    )
  if (part === 'morning') return hours.some((hour) => hour >= 1 && hour <= 12)
  return true
}
interface Parsed {
  w: Word[]
  selected: Piece[]
  title: string
  dayValue: Day | undefined
  start: Date | null
  minutes: number | null
  part: When['part']
  repeats: boolean
  chosen: Date
  frame: [number, number] | null
  firstFree: boolean
  partSaid: boolean
  attendeeIds: string[]
  ambiguous: Sentence['ambiguous']
  unknown: string[]
  place: string
  time: boolean
}

function temporalClockEnd(w: Word[], a: number): number {
  if (!/^\d+$/.test(key(w, a))) return a
  let end = a + 1
  if ([':', '.'].includes(key(w, end)) && /^\d+$/.test(key(w, end + 1))) end += 2
  else if (is(key(w, end), grammar.clockUnits)) end++
  if (is(key(w, end), grammar.am) || is(key(w, end), grammar.pm)) end++
  const part = lookup(w, end, parts)
  return part?.end ?? end
}
function temporalEnd(w: Word[], a: number): number {
  const head =
    phrase(w, a, grammar.article) || phrase(w, a, grammar.dateDay) || lookup(w, a, grammar.english.directions)?.end
  if (head && temporalEnd(w, head) > head) return temporalEnd(w, head)
  const beforePart = lookup(w, a, parts)
  if (beforePart && temporalEnd(w, beforePart.end) > beforePart.end) return temporalEnd(w, beforePart.end)
  const month = lookup(w, a, grammar.months)
  const day = lookup(w, a, weekdays) || lookup(w, a, dictionary('relative'))
  let end = month?.end ?? day?.end ?? a
  if (month && /^\d+$/.test(key(w, end))) {
    end++
    if (phrase(w, end, grammar.ordinal)) end++
  }
  if (/^\d+$/.test(key(w, a))) {
    if (['/', '-'].includes(key(w, a + 1)) && /^\d+$/.test(key(w, a + 2))) {
      end = a + 3
      if (['/', '-'].includes(key(w, end)) && /^\d+$/.test(key(w, end + 1))) end += 2
    } else {
      const ordinalEnd = phrase(w, a + 1, grammar.ordinal) || a + 1
      const named = lookup(w, ordinalEnd, grammar.months)
      if (named) end = named.end
      else if (ordinalEnd > a + 1) end = ordinalEnd
      else return temporalClockEnd(w, a)
    }
  }
  if (end === a) return a
  const yearAt = key(w, end) === ',' ? end + 1 : end
  if (/^\d{4}$/.test(key(w, yearAt))) end = yearAt + 1
  const part = lookup(w, end, parts)
  if (part) end = part.end
  const clockAt = phrase(w, end, grammar.clockMarkers) || end
  return temporalClockEnd(w, clockAt) > clockAt ? temporalClockEnd(w, clockAt) : end
}
function movedTimes(w: Word[]): Piece[] {
  const moving = w.findIndex((_, i) => !!phrase(w, i, 'moveVerb') && !phrase(w, i, 'ordinaryMoves'))
  if (moving < 0) return []
  for (let i = moving + 1; i < w.length; i++) {
    const from = phrase(w, i, grammar.rangeStart)
    if (from) {
      for (let j = from + 1; j < w.length; j++) {
        const target = moveToAt(w, j) ? phrase(w, j, 'moveTo') || j + 1 : 0
        if (target && temporalEnd(w, target) > target && temporalEnd(w, from) > from)
          return [piece('join', i, j, null, confidence.certain)]
      }
    }
    const instead = phrase(w, i, 'insteadOf')
    if (instead && temporalEnd(w, instead) > instead)
      return [piece('join', i, temporalEnd(w, instead), null, confidence.certain)]
  }
  return []
}
function prepare(text: string, input: SentenceInput, ask: boolean, calendar?: typeof readDays) {
  // Shouting supplies no name/place evidence; offsets still address the original text.
  const shout = /\p{L}/u.test(text) && text === text.toUpperCase()
  const w = words(shout ? text.toLowerCase() : text)
  const moved = movedTimes(w)
  const ordinary: Piece[] = [...moved]
  for (let i = 0; i < w.length; i++) {
    const end = phrase(w, i, 'ordinaryPhrases')
    if (end) ordinary.push(piece('title', i, end, null, confidence.explicit, true))
  }
  let names = readNames(w, input.people, ask, true, ordinary)
  setLanguage(w, names.reserved)
  const questionGuards = ask ? w.flatMap((_, i) => {
    const end = phrase(w, i, 'personAt')
    return end ? [piece('title', i, end, null, confidence.explicit, true)] : []
  }) : []
  const places = readPlaces(w, [...ordinary, ...questionGuards]),
    allPlaces = places,
    place = places[0]
  names = readNames(w, input.people, ask, false, [...places, ...ordinary])
  const guards = [...protectedNames(names, allPlaces), ...allPlaces, ...ordinary]
  const dayCandidates = calendar?.(w, input, guards, false) ?? []
  return { w, names, allPlaces, place, guards, dayCandidates, moved }
}
function repeatedWorkday(end: number, input: SentenceInput): Piece<Day> {
  let d = input.now
  const workdays = input.workdays?.length ? input.workdays : [1, 2, 3, 4, 5]
  while (!workdays.includes(d.getDay())) d = addDays(d, 1)
  return piece('day', end, end, { from: d, to: d, span: 'day', certain: false, weekdays: workdays }, confidence.named)
}
function readRepeatedWeekdays(
  w: Word[],
  i: number,
  input: SentenceInput,
  dayCandidates: Piece<Day>[],
  repeatsPieces: Piece[],
): boolean {
  const wd = lookup(w, i, weekdays),
    plural = pluralBase(key(w, i))
  const prior = !!phrase(w, i - 1, grammar.every)
  if (!(plural || (wd && prior))) return false
  if (prior) repeatsPieces.push(piece('repeat', i - 1, i, 'weekday', confidence.marked))
  let end = wd?.end ?? i + 1
  const values = [wd?.value ?? weekdays[plural!]]
  while ([...dictionary('and'), ','].includes(key(w, end))) {
    const next = lookup(w, end + 1, weekdays)
    if (!next) break
    values.push(next.value)
    end = next.end
  }
  if (end > (wd?.end ?? i + 1)) {
    const dates = values.map((n) => weekdayDate(input.now, n)).sort((a, b) => +a - +b),
      d = dates[0]
    dayCandidates.push(
      piece(
        'day',
        i,
        end,
        {
          from: d,
          to: d,
          span: 'day',
          certain: true,
          weekday: d.getDay(),
          weekdays: values,
        },
        confidence.composite,
      ),
    )
  }
  return true
}
function readRepeats(w: Word[], input: SentenceInput, guards: Piece[], dayCandidates: Piece<Day>[]) {
  let repeats = false
  const repeatsPieces: Piece[] = []
  for (let i = 0; i < w.length; i++) {
    if (
      guards.some((p) => i >= p.a && i < p.b) ||
      dayCandidates.some((p) => p.value.composed && p.value.offset && i >= p.a && i < p.b)
    )
      continue
    const k = key(w, i),
      repeat = lookup(w, i, repeatWords)
    if (repeat) {
      repeats = true
      repeatsPieces.push(
        piece('repeat', i, repeat.end, repeat.value, confidence.marked, i === 0 && is(k, grammar.repeatKeep)),
      )
      if (repeat.value === 'weekday') dayCandidates.push(repeatedWorkday(repeat.end, input))
    }
    if (readRepeatedWeekdays(w, i, input, dayCandidates, repeatsPieces)) repeats = true
    if (
      phrase(w, i, grammar.every) &&
      (lookup(w, i + 1, weekdays) || lookup(w, i + 1, parts) || lookup(w, i + 1, dictionary('spanUnits')))
    )
      repeats = true
  }
  if (repeats)
    for (const candidate of dayCandidates)
      if (candidate.value.range && candidate.value.weekdays) {
        candidate.keep = false
        candidate.confidence = confidence.composite
      }
  if (dayCandidates.some((p) => p.value.weekdays && !p.value.range && p.value.weekdays.length > 1)) repeats = true
  return { repeats, repeatsPieces }
}
function readTimes(state: ReturnType<typeof prepare>, input: SentenceInput, ask: boolean) {
  const { w, guards, names, dayCandidates } = state
  const day = select(dayCandidates)[0] as Piece<Day> | undefined
  if (day && ask) day.keep = false
  if (day)
    for (let i = 0; i < day.b; i++) {
      const end = phrase(w, i, grammar.workEnd)
      if (end && day.a >= i && day.a < end && end < day.b) day.a = end
    }
  const durations = lengths(w, day, guards)
  const duration = select(durations, day ? [day] : [])[0] as Piece<number> | undefined
  const frameWords: Piece[] = []
  for (let i = 0; i < w.length; i++) {
    const found = lookup(w, i, dictionary('frames'))
    if (found) frameWords.push(piece('part', i, found.end, null, confidence.marked))
    const end = phrase(w, i, 'clockFrames')
    if (end && !lookup(w, i, dictionary('partFrames')) && !(ask && lookup(w, i, dictionary('questionParts'))))
      guards.push(piece('part', i, end, null, confidence.marked, true))
  }
  const temporalGuards = [...guards, ...frameWords, ...(day ? [day] : []), ...(duration ? [duration] : [])]
  const time = select(clocks(w, input, day, temporalGuards, names.reserved))[0] as Piece<Clock> | undefined
  let part = select(
    readParts(w, day, time, ask, guards).filter(
      (p) => !day || !overlaps(p, day) || (day.value.span === 'day' && p.a === day.a && p.b === day.b),
    ),
    guards,
  )[0] as PartPiece | undefined
  if (!part && day?.value.part) part = piece('part', day.b, day.b, day.value.part, confidence.named)
  let dayValue = day?.value
  if (!dayValue && ((part && is(key(w, part.a), grammar.current)) || time?.value.absolute)) {
    const from = time?.value.absolute ?? input.now
    dayValue = {
      from: from,
      to: from,
      span: 'day',
      certain: true,
    }
  }
  if (part && (is(key(w, part.a), grammar.todayPart) || (ask && !time && !dayValue)) && !dayValue)
    dayValue = {
      from: input.now,
      to: input.now,
      span: 'day',
      certain: true,
    }
  return { day, duration, frameWords, time, part, dayValue }
}
function schedule(
  state: ReturnType<typeof prepare>,
  timing: ReturnType<typeof readTimes>,
  repetition: ReturnType<typeof readRepeats>,
  input: SentenceInput,
) {
  const { w, guards } = state
  const { day, duration, time, part } = timing
  const { repeats, repeatsPieces } = repetition
  let { dayValue } = timing
  const fixed = !!dayValue
  const chosen = dayValue ? meetingDay(dayValue, input) : input.now
  const repeatingPart = repeatsPieces.find((p) =>
    ['morning', 'midday', 'afternoon', 'evening'].includes(p.value as string),
  )?.value as When['part'] | undefined
  const chosenPart = part?.value ?? repeatingPart
  const frame = frameOf(w, input, [...guards, ...(day ? [day] : [])])
  if (chosenPart) frame.hint = chosenPart === 'morning' ? 0 : chosenPart === 'midday' ? null : 12
  const bounds = part && lookup(w, part.a, dictionary('partBounds'))?.value
  if (bounds && bounds[0] > bounds[1] && time && time.value.hour <= bounds[1]) frame.hint = 0
  const timeZone = zone(w, time)
  const wall = time?.value.workEnd
    ? lastWorkHour(chosen, duration?.value ?? 30, input)
    : time
      ? resolveClock(time.value, chosen, input, fixed, frame.hint, dayValue?.weekday === undefined && !dayValue?.past)
      : null
  const minutes = duration?.value ?? (time && wall ? rangeMinutes(time.value, wall) : null)
  let start = wall && timeZone ? inZone(wall, timeZone.value) : wall
  if (
    time &&
    dayValue?.weekdays &&
    (!dayValue.range || repeats || w.slice(day?.a, day?.b).some((word) => word.key === '/'))
  ) {
    const upcoming = dayValue.weekdays
      .map((wd) => {
        let s = resolveClock(time.value, weekdayDate(input.now, wd), input, true, frame.hint)
        if (timeZone) s = inZone(s, timeZone.value)
        if (s < input.now) s = addDays(s, 7)
        return s
      })
      .sort((a, b) => +a - +b)
    start = upcoming[0]
    dayValue = { ...dayValue, from: start, to: start }
  }
  if (start && dayValue?.weekday !== undefined && !dayValue.past && start < input.now) start = addDays(start, 7)
  if (start && !fixed && timeZone && start < input.now) start = addDays(start, 1)
  return { dayValue, chosen, repeatingPart, frame, timeZone, minutes, start }
}
function parse(text: string, input: SentenceInput, ask = false, calendar = readDays): Parsed {
  const state = prepare(text, input, ask, calendar)
  const { w, names, allPlaces, place } = state
  const repetition = readRepeats(w, input, state.guards, state.dayCandidates)
  const { repeats, repeatsPieces } = repetition
  const timing = readTimes(state, input, ask)
  const { day, duration, time, part, frameWords } = timing
  const { dayValue, chosen, repeatingPart, frame, timeZone, minutes, start } = schedule(
    state,
    timing,
    repetition,
    input,
  )
  const selected: Piece[] = [...state.moved]
  for (const p of [day, duration, time, part, part?.tail, timeZone, ...repeatsPieces, ...frameWords])
    if (p && !selected.some((q) => overlaps(p, q))) selected.push(p)
  // People remain visible unless introduced by 'with'; a place owns all of its own words.
  const peoplePieces = uncovered(names.pieces, allPlaces)
  const peopleIds = peoplePieces.filter((p) => p.kind === 'person').flatMap((p) => p.value as string[])
  if (!ask) selected.push(...peoplePieces, ...(place ? [place] : []))
  const title = rest(text, w, selected, !ask)
  return {
    w,
    selected: selected,
    title: title,
    dayValue: dayValue,
    start: start,
    minutes: minutes,
    part: dayValue && 'part' in dayValue ? (dayValue.part ?? null) : (part?.value ?? repeatingPart ?? null),
    repeats: repeats,
    chosen: chosen,
    frame: part?.frame ? clippedFrame(part.frame, input) : part ? partFrame(part.value!, input) : frame.frame,
    firstFree: !!part?.frame,
    partSaid: !!part,
    attendeeIds: names.attendeeIds.filter((id) => peopleIds.includes(id)),
    ambiguous: names.ambiguous,
    unknown: names.unknown,
    place: place?.value ?? '',
    time: !!time,
  }
}
export function readSentence(text: string, input: SentenceInput): Sentence {
  const p = parse(text, input),
    minutes = p.minutes ?? input.minutes ?? 30
  let start =
    p.start ??
    chooseHour(
      p.chosen,
      minutes,
      input,
      !!p.dayValue,
      p.frame,
      !!p.dayValue?.past,
      p.dayValue?.weekday === undefined,
      p.firstFree,
      p.partSaid,
    )
  if (!p.start && p.dayValue?.weekday !== undefined && !p.dayValue.past && isoDate(start) !== isoDate(p.chosen)) {
    start = chooseHour(addDays(p.chosen, 7), minutes, input, true, p.frame, false)
  }
  return {
    title: p.title,
    attendeeIds: p.attendeeIds,
    start,
    minutes,
    place: p.place,
    ambiguous: p.ambiguous,
    unknown: p.unknown,
    repeats: p.repeats,
    suggested: !p.time,
    said: {
      title: !!p.title,
      people: !!p.attendeeIds.length,
      day: !!p.dayValue?.certain,
      time: p.time,
      minutes: p.minutes !== null,
      place: !!p.place,
    },
  }
}
function clippedFrame(frame: [number, number], input: SentenceInput): [number, number] {
  const start = Math.max(frame[0], input.waking[0])
  const end = Math.min(frame[1], input.waking[1])
  if (start < end) return [start, end]
  const nearest = Math.min(Math.max(frame[0], input.waking[0]), input.waking[1])
  return [nearest, nearest]
}
/** Who a question is about: everybody it names, wherever they stand. */
export function readPeople(
  text: string,
  input: SentenceInput,
  positions = false,
): { ids: string[]; unknown: string[]; ambiguous: Sentence['ambiguous']; mentions?: { from: number; to: number }[] } {
  const { names, w } = prepare(text, input, true)
  const original = (name: string) => {
    const index = text.toLowerCase().indexOf(name.toLowerCase())
    return index < 0 ? name : text.slice(index, index + name.length)
  }
  return {
    ids: names.attendeeIds, unknown: names.unknown.map(original), ambiguous: names.ambiguous.map(x => ({ ...x, name: original(x.name) })),
    ...(positions ? { mentions: names.reserved.map(p => ({ from: w[p.a].a, to: w[p.b - 1].b })) } : {}),
  }
}
export function readWhen(text: string, input: SentenceInput): When {
  const p = parse(text, input, true, readQueryDays),
    day = p.dayValue
  return {
    daySaid: p.selected.some(piece => piece.kind === 'day'),
    span: day?.span ?? null,
    from: day ? isoDate(day.weekday !== undefined && p.start ? p.start : day.from) : null,
    to: day ? isoDate(day.weekday !== undefined && p.start ? p.start : day.to) : null,
    start: day && isoDate(day.from) !== isoDate(day.to) ? null : p.start,
    minutes: p.minutes,
    part: p.part,
    repeats: p.repeats,
    rest: p.title,
  }
}
export function wordOwners(
  text: string,
  input: SentenceInput,
  ask = false,
): { text: string; from: number; to: number; owner: Kind; kept: boolean }[] {
  const p = parse(text, input, ask, ask ? readQueryDays : readDays)
  return p.w.map((w, i) => {
    const owner = p.selected.find((s) => i >= s.a && i < s.b)
    return {
      text: text.slice(w.a, w.b),
      from: w.a,
      to: w.b,
      owner: owner?.kind ?? 'title',
      kept: !owner || !!owner.keep,
    }
  })
}
