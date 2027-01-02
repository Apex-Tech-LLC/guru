import { toTT } from 'celestine'
import { findLunarPhases } from 'celestine/events'
import type { AppData, ChatCard } from '../../types'
import { almanac } from '../../engine/almanac'
import { jdFromDate } from '../../engine/astro'
import { addDays, isoDate, monthName, parseIsoDate, startOfDay } from '../../engine/dates'
import { nextKeep } from '../../engine/keep'
import { nextBirthdayDate } from '../../engine/people'
import { formatOf } from '../../lib/format'
import { lifeReading, yearReading, type CycleRow } from '../../reading/plan'
import { dayNumber } from '../../reading/shared'
import { numberWord, spanWords } from '../phrase'
import type { Answer, Span } from '../types'
import { nextQuestions, type Question } from '../wording'
import { agendaCards, bounds } from './agenda'
import { coming, daysOf, daySpan, noBirthday } from './days'

export const yearSpan = (year: number): Span => ({ kind: 'year', from: `${year}-01-01`, to: `${year}-12-31` })
const yearRow = (year: number): Extract<ChatCard, { type: 'rows' }>['items'][number] => ({ icon: 'plan', title: 'See the whole year', to: { href: `#/plan/year/${year}` } })
const periodsFor = (rows: CycleRow[], topic?: string): CycleRow[] => {
  const points = topic === 'home' ? ['Moon'] : topic === 'love' ? rows.some(r => r.id.split(':')[1] === 'Venus') ? ['Venus'] : ['Moon'] : ['Midheaven', 'Sun', 'Mars']
  return topic ? rows.filter(r => points.includes(r.id.split(':')[1])) : rows.slice(0, 3)
}
export const year: Answer = (u, data, now) => {
  const span = u.when ?? yearSpan(now.getFullYear()), y = parseIsoDate(span.from).getFullYear(), reading = yearReading(data, y, now)
  if (!reading) return noBirthday(u, data, now)
  if (span.to < isoDate(now)) return { text: 'That year is over, and I only look ahead.', cards: [{ type: 'rows', items: [yearRow(now.getFullYear())] }], replies: nextQuestions([{ intent: 'year', when: yearSpan(now.getFullYear()) }], u, data, now), topic: u }
  const all = [...reading.running, ...reading.coming].filter(p => isoDate(p.end) >= span.from && isoDate(p.start) <= span.to), rows = u.topic === 'health' ? [] : periodsFor(all, u.topic)
  const when = spanWords(span, data, now), topic = u.topic === 'money' ? 'work' : u.topic === 'home' ? 'your home' : u.topic
  let text = reading.line
  if (u.topic && u.topic !== 'health' || span.kind !== 'year') {
    text = rows.length ? `${numberWord(rows.length)} ${rows.length === 1 ? 'period matters' : 'periods matter'}${topic ? ` for ${topic}` : ''} ${when}. ${rows.some(r => r.state === 'now') ? 'One is running now.' : `${rows.length === 1 ? 'It' : 'The first'} starts in ${monthName(rows[0].start.getMonth())}.`}` : `No period stands out${topic ? ` for ${topic}` : ''} ${when}. ${reading.line}`
  }
  if (u.topic === 'money') text = `I can't see money in a birthday. ${!rows.length ? text.split(/(?<=\.) /).slice(0, 2).join(' ') : text}`
  if (u.topic === 'health') text = `I can't know how your health will be. ${reading.line}`
  const questionsSpan = span.kind === 'year' ? span : yearSpan(y)
  const questions: Question[] = u.topic ? [{ intent: 'year', when: questionsSpan }, ...['work', 'love', 'money'].filter(t => t !== u.topic).map(topic => ({ intent: 'year' as const, when: questionsSpan, topic }))]
    : [{ intent: 'year', when: span, topic: 'work' }, { intent: 'life' }, { intent: 'day', when: coming(now, 'month', data) }]
  return { text, cards: [{ type: 'rows', items: [...rows.map(r => ({ title: r.title, sub: r.when })), yearRow(y)] }], replies: nextQuestions(questions, u, data, now), topic: { ...u, when: span } }
}
export const life: Answer = (u, data, now) => {
  const r = lifeReading(data, now)
  if (!r) return noBirthday(u, data, now)
  const chapter = `You are in the part of life called “${r.chapter.title}”, from ${r.chapter.from} to ${r.chapter.to}.`
  const text = u.topic ? `I can't decide that for you. ${chapter} ${r.chapter.text.split(/(?<=\.) /)[0]}` : `${chapter} ${r.chapter.text}`
  return { text, cards: [{ type: 'rows', items: [{ icon: 'plan', title: 'See your life', to: { href: '#/plan/life' } }] }], replies: nextQuestions(u.topic ? [...(u.topic !== 'choice' ? [{ intent: 'year' as const, topic: u.topic }] : []), { intent: 'year' }, { intent: 'worked', topic: 'hours' }, { intent: 'known' }] : [{ intent: 'year' }, { intent: 'day', when: coming(now, 'month', data) }, { intent: 'known' }], u, data, now), topic: u }
}
export const dateDistance = (day: Date, now: Date): string => {
  const n = dayNumber(day) - dayNumber(now)
  return n === 0 ? 'That is today.' : n === 1 ? 'That is tomorrow.' : n === -1 ? 'That was yesterday.' : n < 0 ? `That was ${-n} days ago.` : `That is ${n} days from today.`
}
export function fullDate(day: Date, data: AppData, now: Date, year = day.getFullYear() !== now.getFullYear()): string {
  const f = formatOf(data.settings), n = dayNumber(day) - dayNumber(now)
  return n === 0 ? 'today' : n === 1 ? `tomorrow, ${f.day(day)}` : `on ${f.day(day, { weekday: true, year })}`
}
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
export const whenIs: Answer = (u, data, now) => {
  const f = formatOf(data.settings), { start: from, end } = u.when ? bounds(u.when) : { start: startOfDay(now), end: addDays(startOfDay(now), 400) }
  let day: Date | undefined, text = '', cards: ChatCard[] = []
  const searching = !!u.text
  if (searching) {
    const q = fold(u.text!).replace(/\bgio\b/g, 'memorial').split(' ').filter(w => !['s', 'the', 'day', 'for'].includes(w)), matches = (title: string) => q.every(w => fold(title).includes(w))
    const allowed = u.when ? new Set(daysOf(u.when).map(isoDate)) : undefined
    const kept = data.dates.filter(d => matches(d.title)).flatMap(d => { const date = nextKeep(d, from); return date && date < isoDate(end) && (!allowed || allowed.has(date)) ? [{ kind: 'date' as const, id: d.id, date }] : [] })
    const birthdays = kept.length ? [] : data.people.filter(p => matches(`${p.name} birthday`)).flatMap(p => { const d = nextBirthdayDate(p, from); return d && d < end && (!allowed || allowed.has(isoDate(d))) ? [{ kind: 'birthday' as const, id: p.id, date: isoDate(d) }] : [] })
    const found = [...kept, ...birthdays].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3)
    if (found.length) { day = parseIsoDate(found[0].date); text = `It is ${fullDate(day, data, now)}.${dayNumber(day) - dayNumber(now) > 1 ? ` ${dateDistance(day, now)}` : ''}`; cards = agendaCards(found) }
    else { text = 'I do not have that date yet.'; cards = [{ type: 'rows', items: [{ icon: 'plus', title: 'Add a date', to: { sheet: 'date' } }] }] }
  } else if (u.topic === 'full-moon') {
    const phases = findLunarPhases(toTT(jdFromDate(from)), toTT(jdFromDate(end)), { phases: ['full-moon'] })
    const allowed = u.when ? new Set(daysOf(u.when).map(isoDate)) : undefined
    const first = phases.find(p => !allowed || allowed.has(isoDate(new Date((p.jdUT - 2440587.5) * 86400000))))
    if (first) day = new Date((first.jdUT - 2440587.5) * 86400000)
    text = day ? `${u.when ? 'The full moon' : 'The next full moon'}${u.when ? ` ${spanWords(u.when, data, now)}` : ''} is ${fullDate(day, data, now, !u.when && day.getFullYear() !== now.getFullYear())}.${Math.abs(dayNumber(day) - dayNumber(now)) >= 2 ? ` ${dateDistance(day, now)}` : ''}` : 'No full moon falls in that time.'
  } else if (u.topic === 'tet' || u.topic === 'mid-autumn') {
    for (const d of daysOf(u.when ?? { kind: 'days', from: isoDate(from), to: isoDate(addDays(end, -1)) })) { const l = almanac(d).lunar; if (!l.leap && l.month === (u.topic === 'tet' ? 1 : 8) && l.day === (u.topic === 'tet' ? 1 : 15)) { day = d; break } }
    const title = u.topic === 'tet' ? 'Tết' : 'Mid-Autumn'
    text = day ? `${title}${u.when ? ` ${spanWords(u.when, data, now)}` : ''} is ${fullDate(day, data, now, !u.when && day.getFullYear() !== now.getFullYear())}.${Math.abs(dayNumber(day) - dayNumber(now)) >= 2 ? ` ${dateDistance(day, now)}` : ''}` : `${title} does not fall in that time.`
  } else {
    day = from
    const a = almanac(day), past = isoDate(day) < isoDate(now)
    if (u.lunar) { const holiday = a.lunar.month === 3 && a.lunar.day === 10 ? ' It is also Giỗ Tổ Hùng Vương.' : ''; text = `That is ${f.day(day, { weekday: true, year: true })}.${holiday}` }
    else text = isoDate(day) === isoDate(now) ? `Today is ${a.label} in the lunar calendar.` : `That ${past ? 'was' : 'is'} ${a.label}, in the year ${a.yearName}.`
  }
  if (day && !cards.length) cards.push({ type: 'moon-date', date: isoDate(day) })
  const questions: Question[] = !day ? [{ intent: 'when-is', topic: 'tet' }, { intent: 'when-is', topic: 'full-moon' }, { intent: 'when-is', when: daySpan(now) }]
    : searching ? [{ intent: 'day', when: daySpan(day), again: true }, { intent: 'when-is', topic: 'tet' }, { intent: 'agenda', when: daySpan(now) }]
    : !u.topic && !u.lunar ? isoDate(day) === isoDate(now) ? [{ intent: 'when-is', topic: 'full-moon' }, { intent: 'when-is', topic: 'tet' }, { intent: 'day' }] : [{ intent: 'when-is', topic: 'tet' }, { intent: 'when-is', topic: 'full-moon' }, { intent: 'when-is', when: daySpan(now) }]
    : [{ intent: 'day', when: daySpan(day), again: true }, ...(u.topic === 'full-moon' ? [{ intent: 'when-is' as const, when: daySpan(now) }, { intent: 'when-is' as const, topic: 'tet' }] : u.topic === 'tet' ? [{ intent: 'when-is' as const, topic: 'full-moon' }, { intent: 'day' as const, when: coming(now, 'week', data) }] : [{ intent: 'when-is' as const, topic: 'tet' }, { intent: 'when-is' as const, topic: 'full-moon' }])]
  return { text, cards, replies: nextQuestions(questions, u, data, now), topic: { ...u, ...(day ? { when: daySpan(day) } : {}) } }
}
