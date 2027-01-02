// What GURU says about the hour of a meeting. `hourOf` judges the hour, `goodTimes` and `freePart` name the better one: nothing else does.
import { WRITE } from '../../content/say'
import { addDays, hhmm, startOfDay } from '../../engine/dates'
import { markAfter } from '../../engine/sentence/choose'
import { hourSpan } from '../../engine/tide'
import { formatOf } from '../../lib/format'
import { hoursOf } from '../../reading/day'
import { atHour, readerOf, type HourKind } from '../../reading/shared'
import { freePart, goodTimes, hourOf, takenTimes, type Time } from '../../reading/times'
import type { AppData } from '../../types'
import { hourWord } from '../phrase'
import type { Question } from '../wording'
import { dayWord, daySpan } from './shared'

const M = WRITE.meeting

/** A meeting as far as its hour is judged: where it lies, and the hours in which a better time may be offered (those of the activity, else those of the person). */
export interface Spot { start: Date; minutes: number; within?: [number, number]; forIt: boolean }
/** How the hour came to be: typed by the user, chosen by GURU, or changed from `before`. */
export type How = { kind: 'named' } | { kind: 'chosen' } | { kind: 'changed'; before: { start: Date; kind: HourKind | null } }
export type State = 'over' | 'outside' | 'blind' | 'taken' | 'slow' | 'fine'

export interface Verdict {
  state: State
  /** What it thinks of the hour; empty when GURU chose an ordinary one. */
  hour: string
  /** The better time, and the time itself as the chip "Make it 3 pm" asks for it. */
  better?: { text: string; at: Date }
  /** A planned meeting begins before this one ends: the minutes until then. */
  left?: number
  next?: string
}

/** A time cut to the marks of five minutes after now, or none when half an hour no longer fits. */
function tidy(time: Time, now: Date): Time | null {
  const start = markAfter(time.start, now)
  return +time.end - +start >= 1800000 ? { ...time, start } : null
}

/** The longest free stretch of the hours of a day that is not slow. Where no hour stands out, that is the best of the day. */
export function easierPart(data: AppData, day: Date, now: Date, within?: [number, number]): Time | null {
  const [from, to] = hourSpan(within ?? data.settings.waking), end = atHour(day, to)
  const slow = hoursOf(data, day, now).windows.filter(w => w.kind === 'careful').sort((a, b) => +a.start - +b.start)
  const spans: { start: Date; end: Date }[] = []
  let cursor = atHour(day, from)
  for (const w of slow) {
    if (w.start > cursor) spans.push({ start: cursor, end: new Date(Math.min(+w.start, +end)) })
    cursor = new Date(Math.max(+cursor, +w.end))
  }
  spans.push({ start: cursor, end })
  return spans.filter(s => s.end > s.start).flatMap(s => freePart(data, { ...s, kind: 'even' as const, level: 0 }, now) ?? [])
    .flatMap(t => tidy(t, now) ?? []).sort((a, b) => +b.end - +b.start - (+a.end - +a.start) || +a.start - +b.start)[0] ?? null
}

/** The good times of the day inside the hours of the meeting, best first, and the ordinary stretch that is left when none is good. */
export function betterTimes(data: AppData, now: Date, day: Date, within?: [number, number]): { good: Time[]; easier: Time | null } {
  const good = goodTimes(data, startOfDay(day), now, within).flatMap(t => tidy(t, now) ?? [])
  return { good, easier: good.length ? null : easierPart(data, day, now, within) }
}

/** Could the whole meeting begin here: half an hour or half of it lies in the part, and the whole length is free from its start. */
export function holds(data: AppData, time: Time, minutes: number): boolean {
  const room = (+time.end - +time.start) / 60000, end = +time.start + minutes * 60000
  return room >= Math.max(Math.min(30, minutes), minutes / 2) && !takenTimes(data).some(t => +t.start < end && t.end > time.start)
}

const range = (data: AppData, time: { start: Date; end: Date }): string => formatOf(data.settings).range(time.start, time.end)
export const changeTo = (at: Date): Question => ({ intent: 'change', of: 'meeting', when: daySpan(at, hhmm(at)) })

/** The better time of the same day: its sentence, or the ordinary stretch when no hour is good. */
function betterOf(data: AppData, now: Date, spot: Spot, clash: boolean, ordinary = true, kind?: HourKind | null): Verdict['better'] {
  const { good, easier } = betterTimes(data, now, spot.start, spot.within), first = good.find(t => clash && t.kind === kind) ?? good[0]
  if (first) return { text: clash ? M.freeAt(range(data, first), first.kind === 'best' ? 'best' : 'good') : M.bestAt(range(data, first), dayWord(first.start, data, now, true, true), spot.forIt), at: first.start }
  return easier && ordinary ? { text: clash ? M.freeAt(range(data, easier), 'even') : M.easierAt(range(data, easier)), at: easier.start } : undefined
}

/** The wording of a hour that is good or best, ordinary, or slow, by how it came to be. */
function plain(kind: HourKind, spot: Spot, how: How, data: AppData, now: Date, better: Verdict['better']): string {
  const day = dayWord(spot.start, data, now, true, true)
  if (kind === 'best') return how.kind === 'named' ? M.best.named(day) : how.kind === 'chosen' ? M.best.chosen(day)
    : isSameDay(how.before.start, spot.start) ? M.best.ofDay : M.best.named(day)
  if (kind === 'good') return M.good
  if (kind === 'careful') return M.slow
  if (how.kind === 'chosen') return ''
  if (how.kind === 'changed') return how.before.kind === 'careful' ? M.easier : better ? M.ordinary : M.ordinaryForYou
  return better ? M.ordinary : `${M.works} ${M.ordinaryForYou}`
}
const isSameDay = (a: Date, b: Date): boolean => +startOfDay(a) === +startOfDay(b)

/** The hour judged: what it is, the better time, and the next meeting that begins before this one ends. */
export function judge(data: AppData, now: Date, spot: Spot, how: How): Verdict {
  const hour = hourOf(data, spot.start, spot.minutes, now), f = formatOf(data.settings)
  if (hour.end <= now) return { state: 'over', hour: M.over }
  // Without a birthday it cannot say what the hour is, but what stands in the calendar it can.
  if (!readerOf(data, now).chart) return hour.taken ? { state: 'taken', hour: M.taken } : { state: 'blind', hour: M.blind }
  if (!hour.kind) {
    const [from, to] = hourSpan(data.settings.waking)
    return { state: 'outside', hour: M.outside(f.time(atHour(spot.start, from)), f.time(atHour(spot.start, to))) }
  }
  if (hour.taken) {
    const better = betterOf(data, now, spot, true, true, hour.kind)
    return { state: 'taken', hour: better ? M.taken : M.nothingFree, better }
  }
  const slow = hour.kind === 'careful', better = hour.kind === 'best' || hour.kind === 'good' ? undefined : betterOf(data, now, spot, false, slow)
  const text = plain(hour.kind, spot, how, data, now, better)
  // A better time is named after a slow hour, and after an ordinary one that was typed or changed, unless the change made a slow hour easier.
  const shown = slow || (hour.kind === 'even' && how.kind !== 'chosen' && text !== M.easier) ? better : undefined
  const clash = takenTimes(data).filter(t => t.start > spot.start && t.start < hour.end).sort((a, b) => +a.start - +b.start)[0]
  return {
    state: slow ? 'slow' : 'fine', hour: text, better: shown,
    ...clash ? { left: Math.round((+clash.start - +spot.start) / 60000), next: M.nextBegins(hourWord(clash.start, data.settings)) } : {},
  }
}

/** The good hours of a day that could hold the whole meeting, in the order in which they are offered: the best first. */
export const offers = (data: AppData, now: Date, day: Date, spot: Spot): Time[] =>
  betterTimes(data, now, day, spot.within).good.filter(t => holds(data, t, spot.minutes))

/** The good hour after the hour of the meeting, or the first one when that hour is none of them. */
export const after = (list: Time[], at: Date): Time | null => list[list.findIndex(t => t.start <= at && at < t.end) + 1] ?? null

/** The next good hour of the same day, else the first good hour of the days after, on workdays for somebody from work. Null when none stands out in two weeks. */
export function anotherHour(data: AppData, now: Date, spot: Spot, workdays: number[] | null): Date | null {
  const same = after(offers(data, now, spot.start, spot), spot.start)
  if (same) return same.start
  const from = Math.max(+startOfDay(spot.start), +startOfDay(now))
  for (let i = 1; i <= 14; i++) {
    const day = addDays(new Date(from), i)
    if (workdays && !workdays.includes(day.getDay())) continue
    const first = offers(data, now, day, spot)[0]
    if (first) return first.start
  }
  return null
}
