import type { AppData, ChatCard } from '../../types'
import { addDays, isoDate, monthName, parseIsoDate, startOfDay } from '../../engine/dates'
import { almanac } from '../../engine/almanac'
import { formatOf } from '../../lib/format'
import { dayReading, type DayReading, type WindowRow } from '../../reading/day'
import { planDay, weekReading, type PlanDay } from '../../reading/plan'
import { atHour, cap, dayNumber } from '../../reading/shared'
import { listOf } from '../../screens/me/say'
import { numberWord, spanWords } from '../phrase'
import type { Answer, Answers, DayIntent, Reply, Span, Understood } from '../types'
import { nextQuestions, type Question } from '../wording'
import { bestTime } from './best'
import { goodTime } from './good'
import { agenda, free } from './agenda'
import { life, whenIs, year } from './year'
import { why } from './why'
export { daySpan, dayWord } from './shared'
import { daySpan, dayWord } from './shared'

export function daysOf(span: Span): Date[] {
  const from = startOfDay(parseIsoDate(span.from)), count = dayNumber(parseIsoDate(span.to)) - dayNumber(from) + 1
  return Array.from({ length: count }, (_, i) => addDays(from, i))
    .filter(day => span.kind !== 'weekend' || day.getDay() === 0 || day.getDay() === 6)
}

export const clockOf = (day: Date): string => `${String(day.getHours()).padStart(2, '0')}:${String(day.getMinutes()).padStart(2, '0')}`

export function ofSpan(span: Span, data: AppData, now: Date): string {
  const words = spanWords(span, data, now)
  return /^(?:in |from |on )/.test(words) ? words : `of ${words}`
}

export const bareDay = (day: Date, data: AppData, now: Date) => dayWord(day, data, now, true, true).replace(/^on /, '')

export function coming(now: Date, kind: 'week' | 'weekend' | 'month', data: AppData, next = false): Span {
  const day = startOfDay(now)
  if (kind === 'month') {
    const from = new Date(day.getFullYear(), day.getMonth() + 1, 1)
    return { kind, from: isoDate(from), to: isoDate(new Date(from.getFullYear(), from.getMonth() + 1, 0)) }
  }
  const from = kind === 'week'
    ? addDays(day, -((day.getDay() - formatOf(data.settings).weekStart + 7) % 7) + 7)
    : addDays(day, day.getDay() === 0 ? -1 : 6 - day.getDay())
  return { kind, from: isoDate(addDays(from, next ? 7 : 0)), to: isoDate(addDays(from, (kind === 'week' ? 6 : 1) + (next ? 7 : 0))) }
}

export function noBirthday(u: Understood, data: AppData, now: Date, say = "I can't tell yet.") {
  return {
    text: `${say} Add your birthday, and I can tell you which days and hours are yours.`,
    cards: [{ type: 'rows', items: [{ icon: 'sun', title: 'Add your birthday', to: { href: '#/welcome/1' } }] }] as ChatCard[],
    replies: nextQuestions([{ intent: 'agenda', when: daySpan(now) }, { intent: 'when-is', topic: 'full-moon' }, { intent: 'reach' }], u, data, now),
    topic: u
  }
}

export const dayCard = (r: DayReading): ChatCard[] => r.level === null ? [] : [{ type: 'day', date: r.date, level: r.level, text: r.say }]

export function partHours(part?: Span['part']): [number, number] {
  if (part === 'morning') return [0, 12]
  if (part === 'midday') return [11, 14]
  if (part === 'afternoon') return [12, 18]
  if (part === 'evening') return [18, 24]
  return [0, 24]
}

export const inPart = (w: { start: Date }, part?: Span['part']) => {
  const h = w.start.getHours() + w.start.getMinutes() / 60, [a, b] = partHours(part)
  return h >= a && h < b
}

const asOffered = (w: WindowRow) => ({ at: w.start.toISOString(), minutes: (+w.end - +w.start) / 60000 })

export function timeWords(w: { start: Date; end: Date }, data: AppData, now: Date): string {
  const f = formatOf(data.settings)
  return +w.start <= +now && w.end > now ? `now, until ${f.time(w.end)}` : `from ${f.range(w.start, w.end)}`
}

/** The same time as the subject of a sentence: "From now until 11 am is good for both of you." */
export const timeSubject = (w: { start: Date; end: Date }, data: AppData, now: Date): string =>
  timeWords(w, data, now).replace(/^now, until/, 'from now until')

/** A time with its day: "on Tuesday from 8 to 9 pm", "on Sunday, 17 January, from 1 to 2 pm", and while it runs "now, until 4:20 pm". */
export function dayAndTime(w: { start: Date; end: Date }, data: AppData, now: Date, day = dayWord(w.start, data, now, true, true)): string {
  const time = timeWords(w, data, now)
  return time.startsWith('now') ? time : `${day}${/\d/.test(day) ? ',' : ''} ${time}`
}

function nearTet(day: Date): boolean {
  for (let i = -7; i <= 7; i++) { const l = almanac(addDays(day, i)).lunar; if (l.month === 1 && l.day === 1 && !l.leap) return true }
  return false
}

function dayNext(u: Understood, data: AppData, now: Date, day: Date, hasTime: boolean): Question[] {
  const tomorrow = daySpan(addDays(day, 1)), asked = daySpan(day)
  if (dayNumber(day) - dayNumber(now) > 6) return [
    { intent: 'why', of: 'day' },
    ...(nearTet(day) ? [{ intent: 'when-is' as const, topic: 'tet' }] : []),
    { intent: 'day', when: coming(now, 'weekend', data) },
    { intent: 'day', when: coming(now, 'week', data) }
  ]
  if (u.topic === 'skip') return [
    { intent: 'best-time', when: asked },
    { intent: 'day', when: daySpan(addDays(now, 1)) },
    { intent: 'agenda', when: asked }
  ]
  if (u.topic === 'do') return [
    { intent: 'day', when: asked, topic: 'skip' },
    { intent: 'why', of: 'day' },
    { intent: 'agenda', when: asked }
  ]
  if (u.when?.part) return u.when.part === 'morning'
    ? [{ intent: 'day', when: asked }, { intent: 'agenda', when: asked }, { intent: 'best-time', when: asked }]
    : [{ intent: 'agenda', when: asked }, { intent: 'day', when: tomorrow }, { intent: 'day', when: asked, topic: 'skip' }]
  return hasTime
    ? [{ intent: 'why', of: 'day' }, { intent: 'agenda', when: asked }, { intent: 'day', when: tomorrow }]
    : [{ intent: 'day', when: tomorrow }, { intent: 'agenda', when: tomorrow }, { intent: 'reach' }]
}

function slowWords(windows: WindowRow[], data: AppData): string {
  const ranges = windows.map(w => `from ${formatOf(data.settings).range(w.start, w.end)}`)
  return `Go easy ${listOf(ranges)}.`
}

function pastDay(u: Understood, data: AppData, now: Date, r: DayReading, span: Span): Reply {
  const day = parseIsoDate(r.date), subject = cap(bareDay(day, data, now))
  const cards = dayCard(r), rated = data.pulses.filter(p => p.date === isoDate(day)
    && !p.meetingId
    && new Date(p.at) <= now).sort((a, b) => b.at.localeCompare(a.at))[0]
  let text = `${subject} was a ${r.quality} day.`
  if (rated) {
    let match = 'did not match'
    if (rated.rating === 'spot_on') match = 'matched'
    else if (rated.rating === 'mixed') match = 'matched in part'
    text += ` You said that it ${match}.`
  }
  if (!rated) cards.push({
    type: 'rows',
    items: [{
      title: `Did ${isoDate(day) === isoDate(addDays(now, -1)) ? 'yesterday' : formatOf(data.settings).day(day)} match?`,
      to: { sheet: 'rate', id: isoDate(day) }
    }]
  })
  return {
    text,
    cards,
    replies: nextQuestions([
      { intent: 'day', when: daySpan(now) },
      { intent: 'worked' },
      { intent: 'day', when: daySpan(addDays(now, 1)) }
    ], u, data, now),
    topic: { ...u, when: span }
  }
}

const oneDay: Answer = (u, data, now) => {
  const day = parseIsoDate(u.when?.from ?? isoDate(now)), r = dayReading(data, day, now)
  const span = u.when ?? daySpan(day)
  if (!r.quality) {
    if (u.topic === 'do' || u.topic === 'skip') {
      const line = u.topic === 'do' ? r.do[0] : `Skip ${r.skip[0].charAt(0).toLowerCase() + r.skip[0].slice(1)}`
      return noBirthday({ ...u, when: span }, data, now, line)
    }
    return noBirthday({ ...u, when: span }, data, now, r.say)
  }
  const past = isoDate(day) < isoDate(now), subject = cap(bareDay(day, data, now))
  const windows = r.windows.filter(w => w.end > now && inPart(w, span.part))
  const good = windows.filter(w => w.kind !== 'careful').sort((a, b) => Number(b.kind === 'best') - Number(a.kind === 'best')
    || b.level - a.level)
  const best = good[0], slow = windows.filter(w => w.kind === 'careful')
  const cards = dayCard(r)
  let text: string
  if (past) return pastDay(u, data, now, r, span)
  const bestSays = best ? `${timeWords(best, data, now)}, for ${best.title.replace(/\.$/, '')}.` : 'No hour stands out.'
  if (u.topic === 'skip') {
    const advice = r.skip[0].charAt(0).toLowerCase() + r.skip[0].slice(1)
    const hours = slow.length ? slowWords(slow, data) : `No slow hour is left ${spanWords(daySpan(day), data, now)}.`
    text = `Skip ${advice} ${hours}`
    cards.length = 0
  }
  else if (u.topic === 'do') text = `${r.do[0]}${best
    ? ` Your best time is ${timeWords(best, data, now)}.`
    : isoDate(day) === isoDate(now) ? ' No good hour is left today.' : ' No hour stands out.'}`
  else if (span.part) {
    const over = atHour(day, partHours(span.part)[1]) <= now
    const all = r.windows.filter(w => w.kind !== 'careful' && w.end > now).sort((a, b) => b.level - a.level)[0]
    text = over
      ? `${cap(spanWords(span, data, now))} is over.${all
        ? ` Your best time ${dayWord(day, data, now, true, true)} is ${timeWords(all, data, now)}, for ${all.title.replace(/\.$/, '')}.`
        : ' No hour stands out.'}`
      : best
        ? `Your best time ${spanWords(span, data, now)} is ${bestSays}${slow.length ? ` ${slowWords(slow, data)}` : ''}`
        : `An ordinary ${span.part}. No hour stands out.`
    if (!best && !over) cards.length = 0
  } else if (best) text = `${subject} is a ${r.quality} day. Your best time is ${bestSays}`
  else if (isoDate(day) === isoDate(now) && r.windows.some(w => w.kind !== 'careful')) {
    let next: WindowRow | undefined
    for (let i = 1; i <= 8 && !next; i++) next = dayReading(data, addDays(day, i), now).windows.find(w => w.kind === 'best')
    text = `${subject} is a ${r.quality} day${r.quality === 'strong' ? ', but' : ', and'} its good hours are over.`
    if (next) text += ` Your next good time is ${dayAndTime(next, data, now)}.`
  } else text = `${subject} is a ${r.quality} day. No hour stands out.`
  return {
    text,
    cards,
    replies: nextQuestions(dayNext(u, data, now, day, !!best), u, data, now),
    topic: { ...u, when: span, ...(best ? { offered: [asOffered(best)] } : {}) }
  }
}

function manyQuestions(u: Understood, data: AppData, now: Date, left: PlanDay[], selected: PlanDay[], best: PlanDay, month: boolean): Question[] {
  const span = u.when!, nextWeek = { intent: 'day' as const, when: coming(now, 'week', data) }
  const weekend = { intent: 'day' as const, when: coming(now, 'weekend', data) }
  const nextMonth = { intent: 'day' as const, when: coming(now, 'month', data) }
  const tet = span.kind === 'month' && daysOf(span).map(day => almanac(day).lunar).some(l => l.month === 1 && l.day === 1 && !l.leap)
  if (u.pick === 'worst') return [{ intent: 'day', when: span }, weekend, { intent: 'best-time', when: daySpan(now) }]
  if (month) return [
    { intent: 'day', when: daySpan(parseIsoDate(best.date)), again: true },
    ...(tet ? [{ intent: 'when-is' as const, topic: 'tet' }] : []),
    nextWeek, { intent: 'when-is', topic: 'full-moon' }
  ]
  if (span.kind === 'weekend') {
    if (span.from !== weekend.when.from) return [weekend, nextWeek, nextMonth]
    return [{ intent: 'agenda', when: daySpan(parseIsoDate(left[0].date)) }, nextWeek, { intent: 'reach' }]
  }
  if (span.from <= isoDate(now)) return [{ intent: 'day', when: daySpan(addDays(now, 1)) }, weekend, nextWeek]
  return [
    { intent: 'agenda', when: daySpan(parseIsoDate(selected[0].date)) },
    { intent: 'day', when: daySpan(parseIsoDate(selected[0].date)) }, nextMonth
  ]
}

function rangeAdvice(u: Understood, data: AppData, now: Date, left: PlanDay[], best: PlanDay): Reply {
  const span = u.when!, label = spanWords(span, data, now)
  const named = (date: string) => bareDay(parseIsoDate(date), data, now)
  const chosen = u.topic === 'do' ? best : [...left].sort((a, b) => (a.score ?? 0) - (b.score ?? 0))[0]
  const single = oneDay({ ...u, when: daySpan(parseIsoDate(chosen.date)) }, data, now, ''), lead = u.topic === 'do'
    ? `${cap(named(chosen.date))} is your best day ${label}.`
    : `${cap(named(chosen.date))} is the quietest day ${ofSpan(span, data, now)}.`
  const skip = dayReading(data, parseIsoDate(chosen.date), now).skip[0].replace(/^./, c => c.toLowerCase())
  const advice = u.topic === 'skip' ? `Skip ${skip}` : single.text
  return {
    ...single,
    text: `${lead} ${advice}`,
    cards: dayCard(dayReading(data, parseIsoDate(chosen.date), now)),
    topic: { ...u, offered: [{ at: chosen.date, minutes: 1440 }] }
  }
}

function longSummary(u: Understood, data: AppData, now: Date, ranked: PlanDay[], strong: PlanDay[], best: PlanDay) {
  const span = u.when!, from = parseIsoDate(span.from), label = spanWords(span, data, now)
  const named = (date: string) => bareDay(parseIsoDate(date), data, now)
  let selected: PlanDay[], text: string
  const name = span.kind === 'month' ? monthName(from.getMonth()) : label, begun = span.from <= isoDate(now)
  const suffix = begun ? ' left' : ''
  selected = ranked.filter(d => d.quality === 'strong').slice(0, 3).sort((a, b) => a.date.localeCompare(b.date))
  if (!selected.length) selected = [best]
  text = strong.length === 1
    ? `${cap(name)} has one strong day${suffix}, ${named(strong[0].date)}.`
    : strong.length
      ? `${cap(name)} has ${strong.length} strong days${suffix}. The strongest is ${named(best.date)}.`
      : `No strong day is left ${span.kind === 'month' ? `in ${name}` : label}. The best is ${named(best.date)}.`
  if (span.kind !== 'month') {
    const n = strong.length, quantity = n > 10 ? `There are ${n}` : numberWord(n)
    const noun = n === 1 ? 'strong day' : 'strong days'
    text = n
      ? `${quantity} ${noun}${begun ? n === 1 ? ' is left' : ' are left' : ''} ${label}. The strongest is ${named(best.date)}.`
      : `No strong day${begun ? ' is left' : ''} ${label}. The best is ${named(best.date)}.`
  }
  return { selected, text }
}

function shortSummary(span: Span, strong: PlanDay[], best: PlanDay, data: AppData, now: Date): string {
  if (span.kind === 'week') return weekReading(data, parseIsoDate(span.from), now).line
  const label = spanWords(span, data, now)
  if (!strong.length) return `No strong day ${label}. ${cap(bareDay(parseIsoDate(best.date), data, now))} is the best of it.`
  const quantity = strong.length > 10 ? `There are ${strong.length}` : numberWord(strong.length)
  const names = listOf(strong.map(d => d.when === 'today' ? 'today' : d.weekday))
  return `${quantity} strong ${strong.length === 1 ? 'day' : 'days'} ${label}: ${names}.`
}

const manyDays: Answer = (u, data, now) => {
  const span = u.when!, from = parseIsoDate(span.from)
  const count = dayNumber(parseIsoDate(span.to)) - dayNumber(from) + 1, all = daysOf(span).map(day => planDay(data, day, now))
  const left = all.filter(d => d.when !== 'past'), ranked = [...left].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
  const strong = left.filter(d => d.quality === 'strong'), month = span.kind === 'month' || count > 14
  const best = ranked[0]
  const named = (date: string) => bareDay(parseIsoDate(date), data, now)
  if (!best) return { text: 'That time is over.', cards: [], replies: nextQuestions([{ intent: 'day' }], u, data, now), topic: u }
  if (best.quality === null) return noBirthday(u, data, now)
  let selected = strong.length ? strong.slice(0, 3) : [best]
  let text: string
  if (u.topic === 'do' || u.topic === 'skip') return rangeAdvice(u, data, now, left, best)
  if (u.pick === 'worst') {
    selected = [[...left].sort((a, b) => (a.score ?? 0) - (b.score ?? 0))[0]]
    text = `${cap(named(selected[0].date))} is the quietest day ${ofSpan(span, data, now)}. Keep it for small things.`
  }
  else if (span.kind === 'weekend' && all.length <= 2) {
    const a = left[0], b = left[1]
    const top = [...left].filter(d => d.best).sort((a, b) => b.best!.level - a.best!.level)[0]
    text = b
      ? a.quality === b.quality ? `Both days are ${a.quality}.` : `${a.weekday} is ${a.quality} and ${b.weekday} is ${b.quality}.`
      : `${cap(named(a.date))} is a ${a.quality} day.`
    if (top?.best) text += ` Your best time is ${dayAndTime(top.best, data, now, `on ${top.weekday}`)}.`
    selected = left
  } else if (month) {
    const summary = longSummary(u, data, now, ranked, strong, best)
    selected = summary.selected
    text = summary.text
  } else text = shortSummary(span, strong, best, data, now)
  const cards = selected.flatMap(d => dayCard(dayReading(data, parseIsoDate(d.date), now)))
  if (!u.pick
    && (span.kind === 'week'
      || span.kind === 'month')) cards.push({
        type: 'rows',
        items: [{
          icon: 'plan',
          title: `See the whole ${span.kind}`,
          to: { href: `#/plan/${span.kind}/${span.kind === 'month' ? span.from.slice(0, 7) : span.from}` }
        }]
      })
  const questions = manyQuestions(u, data, now, left, selected, best, month)
  const namedFirst = month ? [best, ...selected.filter(d => d.date !== best.date)] : selected
  return {
    text,
    cards,
    replies: nextQuestions(questions, u, data, now),
    topic: { ...u, offered: namedFirst.map(d => ({ at: d.date, minutes: 1440 })) }
  }
}

const day: Answer = (u, data, now, zone) => u.intent === 'why'
  ? why(u, data, now, zone)
  : u.when
    && u.when.from !== u.when.to ? manyDays(u, data, now, zone) : oneDay(u, data, now, zone)
export const days: Answers<DayIntent> = { day, 'best-time': bestTime, 'good-time': goodTime, agenda, free, year, life, 'when-is': whenIs }
