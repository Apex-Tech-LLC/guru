import * as grammar from './words'
import * as confidence from './pieces'
import { addDays, isoDate } from '../dates'
import { languages, dictionary, parts, weekdays, meals, is, partDays, pluralBase } from './words'
import {
  key,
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
import { readDays, readQueryDays, meetingDay, weekdayDate, type Day } from './when'
import {
  chooseHour,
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
function language(w: Word[]) {
  return languages[w[0]?._sentence_locale ?? 0]
}
function readParts(
  w: Word[],
  day: Piece<Day> | undefined,
  time: Piece<Clock> | undefined,
): Piece<When['part']>[] {
  const result: Piece<When['part']>[] = []
  for (let i = 0; i < w.length; i++) {
    const paired = lookup(w, i, partDays)
    const found = paired
      ? {
          _sentence_end: i + paired._sentence_value[2],
          _sentence_value: paired._sentence_value[0],
        }
      : lookup(w, i, parts)
    if (
      !found ||
      Object.keys(meals).some((m) => match(w, i - m.split(' ').length + 1, m) === found._sentence_end)
    )
      continue
    const k = key(w, i),
      prev = key(w, i - 1)
    const contextual =
      is(k, grammar.todayPart) ||
      is(prev, grammar.datePrefix) ||
      day?.b === i ||
      (day?.a === found._sentence_end && is(k, grammar.partBeforeDay)) ||
      !!paired ||
      time?.b === i ||
      is(prev, grammar.inWords) ||
      is(prev, grammar.clockMarkers) ||
      (i >= 2 && phrase(w, i - 2, grammar.partPrefix) === i)
    if (!contextual) continue
    const a =
      i >= 2 && phrase(w, i - 2, grammar.partPrefix) === i
        ? i - 2
        : is(prev, grammar.clockMarkers) || is(prev, grammar.current)
          ? i - 1
          : i
    result.push(piece('part', a, found._sentence_end, found._sentence_value, confidence.named))
  }
  return result
}
interface Parsed {
  w: Word[]
  _sentence_selected: Piece[]
  _sentence_title: string
  _sentence_dayValue: Day | undefined
  _sentence_start: Date | null
  _sentence_minutes: number | null
  _sentence_part: When['part']
  _sentence_repeats: boolean
  _sentence_chosen: Date
  _sentence_frame: [number, number] | null
  _sentence_attendeeIds: string[]
  _sentence_ambiguous: Sentence['ambiguous']
  _sentence_unknown: string[]
  _sentence_place: string
  _sentence_time: boolean
}
function parse(text: string, input: SentenceInput, ask = false, calendar = readDays): Parsed {
  const w = words(text)
  let names = readNames(w, input.people, ask, true)
  setLanguage(w, names._sentence_reserved)
  names = readNames(w, input.people, ask)
  const places = readPlaces(w),
    allPlaces = places,
    place = places[0]
  const guards = [...protectedNames(names, allPlaces), ...allPlaces]
  const locale = language(w)
  const dayCandidates = calendar(w, input, guards, locale.dayFirst)
  let repeats = false
  const repeatsPieces: Piece[] = []
  for (let i = 0; i < w.length; i++) {
    if (guards.some((p) => i >= p.a && i < p.b)) continue
    const k = key(w, i),
      repeat = lookup(w, i, repeatWords)
    if (repeat) {
      repeats = true
      repeatsPieces.push(
        piece(
          'repeat',
          i,
          repeat._sentence_end,
          repeat._sentence_value,
          confidence.marked,
          i === 0 && is(k, grammar.repeatKeep),
        ),
      )
      if (repeat._sentence_value === 'weekday') {
        let d = input.now
        const workdays = input.workdays?.length ? input.workdays : [1, 2, 3, 4, 5]
        while (!workdays.includes(d.getDay())) d = addDays(d, 1)
        dayCandidates.push(
          piece(
            'day',
            repeat._sentence_end,
            repeat._sentence_end,
            {
              _sentence_from: d,
              _sentence_to: d,
              _sentence_span: 'day',
              _sentence_certain: false,
              _sentence_weekdays: workdays,
            },
            confidence.named,
          ),
        )
      }
    }
    const wd = lookup(w, i, weekdays)
    const plural = pluralBase(k)
    const prior = is(key(w, i - 1), grammar.every)
    if (plural || (wd && prior)) {
      repeats = true
      if (prior) repeatsPieces.push(piece('repeat', i - 1, i, 'weekday', confidence.marked))
      let end = wd?._sentence_end ?? i + 1,
        values = [wd?._sentence_value ?? weekdays[plural!]]
      while ([...dictionary('and'), ','].includes(key(w, end))) {
        const next = lookup(w, end + 1, weekdays)
        if (!next) break
        values.push(next._sentence_value)
        end = next._sentence_end
      }
      if (end > (wd?._sentence_end ?? i + 1)) {
        const dates = values.map((n) => weekdayDate(input.now, n)).sort((a, b) => +a - +b),
          d = dates[0]
        dayCandidates.push(
          piece(
            'day',
            i,
            end,
            {
              _sentence_from: d,
              _sentence_to: d,
              _sentence_span: 'day',
              _sentence_certain: true,
              _sentence_weekday: d.getDay(),
              _sentence_weekdays: values,
            },
            confidence.composite,
          ),
        )
      }
    }
    if (is(k, grammar.every)) repeats = true
  }
  if (repeats)
    for (const candidate of dayCandidates)
      if (candidate._sentence_value._sentence_range && candidate._sentence_value._sentence_weekdays) {
        candidate._sentence_keep = false
        candidate._sentence_confidence = confidence.composite
      }
  const day = select(dayCandidates)[0] as Piece<Day> | undefined
  if (day && ask) day._sentence_keep = false
  const durations = lengths(w, locale.clockH, day, guards)
  const duration = select(durations, day ? [day] : [])[0] as Piece<number> | undefined
  const temporalGuards = [...guards, ...(day ? [day] : []), ...(duration ? [duration] : [])]
  const time = select(clocks(w, input, day, temporalGuards, names._sentence_reserved, locale.clockH))[0] as
    Piece<Clock> | undefined
  const part = select(readParts(w, day, time), guards)[0] as Piece<When['part']> | undefined
  let dayValue = day?._sentence_value
  if (
    !dayValue &&
    ((part && is(key(w, part.a), grammar.current)) || time?._sentence_value._sentence_absolute)
  ) {
    const from = time?._sentence_value._sentence_absolute ?? input.now
    dayValue = {
      _sentence_from: from,
      _sentence_to: from,
      _sentence_span: 'day',
      _sentence_certain: true,
    }
  }
  if (part && is(key(w, part.a), grammar.todayPart) && !dayValue)
    dayValue = {
      _sentence_from: input.now,
      _sentence_to: input.now,
      _sentence_span: 'day',
      _sentence_certain: true,
    }
  const fixed = !!dayValue
  const chosen = dayValue ? meetingDay(dayValue, input) : input.now
  const frame = frameOf(w, input, [...guards, ...(day ? [day] : [])])
  if (part)
    frame._sentence_hint =
      part._sentence_value === 'morning' ? 0 : part._sentence_value === 'midday' ? null : 12
  const timeZone = zone(w, time)
  const wall = time
    ? resolveClock(
        time._sentence_value,
        chosen,
        input,
        fixed,
        frame._sentence_hint,
        dayValue?._sentence_weekday === undefined && !dayValue?._sentence_past,
      )
    : null
  const minutes =
    duration?._sentence_value ?? (time && wall ? rangeMinutes(time._sentence_value, wall) : null)
  let start = wall && timeZone ? inZone(wall, timeZone._sentence_value) : wall
  if (
    time &&
    dayValue?._sentence_weekdays &&
    (!dayValue._sentence_range || repeats || w.slice(day?.a, day?.b).some((word) => word.key === '/'))
  ) {
    const upcoming = dayValue._sentence_weekdays
      .map((wd) => {
        let s = resolveClock(
          time._sentence_value,
          weekdayDate(input.now, wd),
          input,
          true,
          frame._sentence_hint,
        )
        if (timeZone) s = inZone(s, timeZone._sentence_value)
        if (s < input.now) s = addDays(s, 7)
        return s
      })
      .sort((a, b) => +a - +b)
    start = upcoming[0]
    dayValue = { ...dayValue, _sentence_from: start, _sentence_to: start }
  }
  if (start && dayValue?._sentence_weekday !== undefined && !dayValue._sentence_past && start < input.now)
    start = addDays(start, 7)
  if (start && !fixed && timeZone && start < input.now) start = addDays(start, 1)
  const selected: Piece[] = []
  for (const p of [day, duration, time, part, timeZone, ...repeatsPieces])
    if (p && !selected.some((q) => overlaps(p, q))) selected.push(p)
  // People remain visible unless introduced by 'with'; a place owns all of its own words.
  const peoplePieces = uncovered(names._sentence_pieces, allPlaces)
  const peopleIds = peoplePieces
    .filter((p) => p._sentence_kind === 'person')
    .flatMap((p) => p._sentence_value as string[])
  if (!ask) selected.push(...peoplePieces, ...(place ? [place] : []))
  const title = rest(text, w, selected, !ask, !ask)
  const repeatingPart = repeatsPieces.find((p) =>
    ['morning', 'midday', 'afternoon', 'evening'].includes(p._sentence_value as string),
  )?._sentence_value as When['part'] | undefined
  return {
    w,
    _sentence_selected: selected,
    _sentence_title: title,
    _sentence_dayValue: dayValue,
    _sentence_start: start,
    _sentence_minutes: minutes,
    _sentence_part: part?._sentence_value ?? repeatingPart ?? null,
    _sentence_repeats: repeats,
    _sentence_chosen: chosen,
    _sentence_frame: part ? partFrame(part._sentence_value!, input) : frame._sentence_frame,
    _sentence_attendeeIds: names._sentence_attendeeIds.filter((id) => peopleIds.includes(id)),
    _sentence_ambiguous: names._sentence_ambiguous,
    _sentence_unknown: names._sentence_unknown,
    _sentence_place: place?._sentence_value ?? '',
    _sentence_time: !!time,
  }
}
export function readSentence(text: string, input: SentenceInput): Sentence {
  const p = parse(text, input),
    minutes = p._sentence_minutes ?? 30
  let start =
    p._sentence_start ??
    chooseHour(
      p._sentence_chosen,
      minutes,
      input,
      !!p._sentence_dayValue,
      p._sentence_frame,
      !!p._sentence_dayValue?._sentence_past,
    )
  if (
    !p._sentence_start &&
    p._sentence_dayValue?._sentence_weekday !== undefined &&
    !p._sentence_dayValue._sentence_past &&
    isoDate(start) !== isoDate(p._sentence_chosen)
  ) {
    start = chooseHour(addDays(p._sentence_chosen, 7), minutes, input, true, p._sentence_frame, false)
  }
  return {
    title: p._sentence_title,
    attendeeIds: p._sentence_attendeeIds,
    start,
    minutes,
    place: p._sentence_place,
    ambiguous: p._sentence_ambiguous,
    unknown: p._sentence_unknown,
    repeats: p._sentence_repeats,
    suggested: !p._sentence_time,
    said: {
      title: !!p._sentence_title,
      people: !!p._sentence_attendeeIds.length,
      day: !!p._sentence_dayValue?._sentence_certain,
      time: p._sentence_time,
      minutes: p._sentence_minutes !== null,
      place: !!p._sentence_place,
    },
  }
}
export function readWhen(text: string, input: SentenceInput): When {
  const p = parse(text, input, true, readQueryDays),
    day = p._sentence_dayValue
  return {
    span: day?._sentence_span ?? null,
    from: day ? isoDate(day._sentence_from) : null,
    to: day ? isoDate(day._sentence_to) : null,
    start: p._sentence_start,
    minutes: p._sentence_minutes,
    part: p._sentence_part,
    repeats: p._sentence_repeats,
    rest: p._sentence_title,
  }
}
export function wordOwners(
  text: string,
  input: SentenceInput,
  ask = false,
): { text: string; from: number; to: number; owner: Kind; kept: boolean }[] {
  const p = parse(text, input, ask, ask ? readQueryDays : readDays)
  return p.w.map((w, i) => {
    const owner = p._sentence_selected.find((s) => i >= s.a && i < s.b)
    return {
      text: w._sentence_text,
      from: w.a,
      to: w.b,
      owner: owner?._sentence_kind ?? 'title',
      kept: !owner || !!owner._sentence_keep,
    }
  })
}
