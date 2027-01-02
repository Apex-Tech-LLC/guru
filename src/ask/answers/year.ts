import { toTT } from 'celestine'
import { findLunarPhases } from 'celestine/events'
import type { AppData, ChatCard, Person } from '../../types'
import { almanac } from '../../engine/almanac'
import { jdFromDate } from '../../engine/astro'
import { addDays, ageOn, isoDate, monthName, parseIsoDate, startOfDay } from '../../engine/dates'
import { nextKeep } from '../../engine/keep'
import { framingFor } from '../../engine/framing'
import { possessive } from '../../engine/names'
import { someoneToReach } from '../../reading/people'
import { birthRow } from './best'
import { nameOf } from './who'
import { nextBirthdayDate } from '../../engine/people'
import { formatOf } from '../../lib/format'
import { lifeReading, yearReading, type CycleRow } from '../../reading/plan'
import { dayNumber } from '../../reading/shared'
import { numberWord, spanWords } from '../phrase'
import type { Answer, Span, Understood } from '../types'
import { listOf } from '../../screens/me/say'
import { nextQuestions, type Question } from '../wording'
import { agendaCards, agendaItems, bounds, planned } from './agenda'
import { bareDay, coming, daysOf, daySpan, dayWord, noBirthday } from './days'

export const yearSpan = (year: number): Span => ({ kind: 'year', from: `${year}-01-01`, to: `${year}-12-31` })

const yearRow = (year: number): Extract<ChatCard, { type: 'rows' }>['items'][number] => ({
  icon: 'plan',
  title: 'See the whole year',
  to: { href: `#/plan/year/${year}` }
})

const periodsFor = (rows: CycleRow[], topic?: string): CycleRow[] => {
  const points = topic === 'home'
    ? ['Moon']
    : topic === 'love' ? rows.some(r => r.id.split(':')[1] === 'Venus') ? ['Venus'] : ['Moon'] : ['Midheaven', 'Sun', 'Mars']
  return topic ? rows.filter(r => points.includes(r.id.split(':')[1])) : rows.slice(0, 3)
}
function periodSentence(rows: CycleRow[], topic: string | undefined, when: string, line: string): string {
  const aim = topic ? ` for ${topic}` : ''
  if (!rows.length) return `No period stands out${aim} ${when}. ${line}`
  const quantity = `${numberWord(rows.length)} ${rows.length === 1 ? 'period matters' : 'periods matter'}`
  const lead = `${quantity}${aim} ${when}.`
  if (rows.some(r => r.state === 'now')) return `${lead} One is running now.`
  return `${lead} ${rows.length === 1 ? 'It' : 'The first'} starts in ${monthName(rows[0].start.getMonth())}.`
}

export const year: Answer = (u, data, now) => {
  const span = u.when ?? yearSpan(now.getFullYear()), y = parseIsoDate(span.from).getFullYear()
  const reading = yearReading(data, y, now)
  if (!reading) return noBirthday(u, data, now)
  if (span.to < isoDate(now)) return {
    text: 'That year is over, and I only look ahead.',
    cards: [{ type: 'rows', items: [yearRow(now.getFullYear())] }],
    replies: nextQuestions([{ intent: 'year', when: yearSpan(now.getFullYear()) }], u, data, now),
    topic: u
  }
  const all = [...reading.running, ...reading.coming].filter(p => isoDate(p.end) >= span.from && isoDate(p.start) <= span.to)
  const rows = u.topic === 'health' ? [] : periodsFor(all, u.topic), when = spanWords(span, data, now)
  const topic = u.topic === 'money' ? 'work' : u.topic === 'home' ? 'your home' : u.topic
  let text = reading.line
  if (u.topic && u.topic !== 'health' || span.kind !== 'year') {
    text = periodSentence(rows, topic, when, reading.line)
  }
  if (u.topic === 'money') text = `I can't see money in a birthday. ${!rows.length ? text.split(/(?<=\.) /).slice(0, 2).join(' ') : text}`
  if (u.topic === 'health') text = `I can't know how your health will be. ${reading.line}`
  const questionsSpan = span.kind === 'year' ? span : yearSpan(y), questions: Question[] = u.topic
    ? [
      { intent: 'year', when: questionsSpan },
      ...['work', 'love', 'money'].filter(t => t !== u.topic).map(topic => ({ intent: 'year' as const, when: questionsSpan, topic }))
    ]
    : [{ intent: 'year', when: span, topic: 'work' }, { intent: 'life' }, { intent: 'day', when: coming(now, 'month', data) }]
  return {
    text,
    cards: [{
      type: 'rows',
      items: [...rows.map(r => ({ title: r.title, sub: r.when })), yearRow(y)]
    }],
    replies: nextQuestions(questions, u, data, now),
    topic: { ...u, when: span }
  }
}

export const life: Answer = (u, data, now) => {
  const r = lifeReading(data, now)
  if (!r) return noBirthday(u, data, now)
  const chapter = `You are in the part of life called “${r.chapter.title}”, from ${r.chapter.from} to ${r.chapter.to}.`
  const text = u.topic ? `I can't decide that for you. ${chapter} ${r.chapter.text.split(/(?<=\.) /)[0]}` : `${chapter} ${r.chapter.text}`
  return {
    text,
    cards: [{ type: 'rows', items: [{ icon: 'plan', title: 'See your life', to: { href: '#/plan/life' } }] }],
    replies: nextQuestions(u.topic
      ? [
        ...(u.topic !== 'choice' ? [{ intent: 'year' as const, topic: u.topic }] : []),
        { intent: 'year' },
        { intent: 'worked', topic: 'hours' },
        { intent: 'known' }
      ]
      : [{ intent: 'year' }, { intent: 'day', when: coming(now, 'month', data) }, { intent: 'known' }], u, data, now),
    topic: u
  }
}

export const dateDistance = (day: Date, now: Date): string => {
  const n = dayNumber(day) - dayNumber(now)
  if (n === 0) return 'That is today.'
  if (n === 1) return 'That is tomorrow.'
  if (n === -1) return 'That was yesterday.'
  if (n < 0) return `That was ${-n} days ago.`
  return `That is ${n} days from today.`
}

export function fullDate(day: Date, data: AppData, now: Date, year = day.getFullYear() !== now.getFullYear()): string {
  const f = formatOf(data.settings), n = dayNumber(day) - dayNumber(now)
  return n === 0 ? 'today' : n === 1 ? `tomorrow, ${f.day(day)}` : `on ${f.day(day, { weekday: true, year })}`
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

function eventSentence(title: string, u: Parameters<Answer>[0], data: AppData, now: Date, day: Date): string {
  const when = u.when ? ` ${spanWords(u.when, data, now)}` : '', year = !u.when && day.getFullYear() !== now.getFullYear()
  const distance = Math.abs(dayNumber(day) - dayNumber(now)) >= 2 ? ` ${dateDistance(day, now)}` : ''
  return `${title}${when} is ${fullDate(day, data, now, year)}.${distance}`
}

function whenQuestions(u: Parameters<Answer>[0], data: AppData, now: Date, day: Date | undefined, searching: boolean): Question[] {
  const tet: Question = { intent: 'when-is', topic: 'tet' }, moon: Question = { intent: 'when-is', topic: 'full-moon' }
  const today: Question = { intent: 'when-is', when: daySpan(now) }
  if (!day) return [tet, moon, today]
  const how: Question = { intent: 'day', when: daySpan(day), again: true }
  if (searching) return [how, tet, { intent: 'agenda', when: daySpan(now) }]
  if (!u.topic && !u.lunar) {
    if (isoDate(day) === isoDate(now)) return [moon, tet, { intent: 'day' }]
    return [tet, moon, today]
  }
  if (u.topic === 'full-moon') return [how, today, tet]
  if (u.topic === 'tet') return [how, moon, { intent: 'day', when: coming(now, 'week', data) }]
  return [how, tet, moon]
}

function namedDate(u: Understood, data: AppData, now: Date, from: Date, end: Date) {
  let day: Date | undefined, text = '', cards: ChatCard[] = []
  const q = fold(u.text!).replace(/\bgio\b/g, 'memorial').split(' ').filter(w => !['s', 'the', 'day', 'for'].includes(w))
  const matches = (title: string) => q.every(w => fold(title).includes(w))
  const allowed = u.when ? new Set(daysOf(u.when).map(isoDate)) : undefined
  const kept = data.dates.filter(d => matches(d.title)).flatMap(d => {
    const date = nextKeep(d, from)
    return date
      && date < isoDate(end)
      && (!allowed
        || allowed.has(date)) ? [{ kind: 'date' as const, id: d.id, date }] : []
  })
  const birthdays = kept.length
    ? []
    : data.people.filter(p => matches(`${p.name} birthday`)).flatMap(p => {
      const d = nextBirthdayDate(p, from)
      return d
        && d < end
        && (!allowed
          || allowed.has(isoDate(d)))
        ? [{ kind: 'birthday' as const, id: p.id, date: isoDate(d) }]
        : []
    })
  const found = [...kept, ...birthdays].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3)
  if (found.length) {
    day = parseIsoDate(found[0].date)
    text = `It is ${fullDate(day, data, now)}.${dayNumber(day) - dayNumber(now) > 1 ? ` ${dateDistance(day, now)}` : ''}`
    cards = agendaCards(found)
  }
  else {
    text = 'I do not have that date yet.'
    cards = [{ type: 'rows', items: [{ icon: 'plus', title: 'Add a date', to: { sheet: 'date' } }] }]
  }
  return { day, text, cards }
}

export const whenIs: Answer = (u, data, now) => {
  const f = formatOf(data.settings)
  const { start: from, end } = u.when ? bounds(u.when) : { start: startOfDay(now), end: addDays(startOfDay(now), 400) }
  let day: Date | undefined
  let text = ''
  let cards: ChatCard[] = []
  const searching = !!u.text
  if (searching) {
    const found = namedDate(u, data, now, from, end)
    day = found.day
    text = found.text
    cards = found.cards
  } else if (u.topic === 'full-moon') {
    const phases = findLunarPhases(toTT(jdFromDate(from)), toTT(jdFromDate(end)), { phases: ['full-moon'] })
    const allowed = u.when ? new Set(daysOf(u.when).map(isoDate)) : undefined
    const first = phases.find(p => !allowed || allowed.has(isoDate(new Date((p.jdUT - 2440587.5) * 86400000))))
    if (first) day = new Date((first.jdUT - 2440587.5) * 86400000)
    text = day ? eventSentence(u.when ? 'The full moon' : 'The next full moon', u, data, now, day) : 'No full moon falls in that time.'
  } else if (u.topic === 'tet' || u.topic === 'mid-autumn') {
    for (const d of daysOf(u.when ?? { kind: 'days', from: isoDate(from), to: isoDate(addDays(end, -1)) })) {
      const l = almanac(d).lunar
      if (!l.leap
        && l.month === (u.topic === 'tet' ? 1 : 8)
        && l.day === (u.topic === 'tet' ? 1 : 15)) {
        day = d
        break
      }
    }
    const title = u.topic === 'tet' ? 'Tết' : 'Mid-Autumn'
    text = day ? eventSentence(title, u, data, now, day) : `${title} does not fall in that time.`
  } else {
    day = from
    const a = almanac(day), past = isoDate(day) < isoDate(now)
    if (u.lunar) {
      const holiday = a.lunar.month === 3
        && a.lunar.day === 10 ? ' It is also Giỗ Tổ Hùng Vương.' : ''
      text = `That is ${f.day(day, { weekday: true, year: true })}.${holiday}`
    }
    else text = isoDate(day) === isoDate(now)
      ? `Today is ${a.label} in the lunar calendar.`
      : `That ${past ? 'was' : 'is'} ${a.label}, in the year ${a.yearName}.`
  }
  if (day && !cards.length) cards.push({ type: 'moon-date', date: isoDate(day) })
  const questions = whenQuestions(u, data, now, day, searching)
  return { text, cards, replies: nextQuestions(questions, u, data, now), topic: { ...u, ...(day ? { when: daySpan(day) } : {}) } }
}

function birthdayList(items: string[]): string {
  const text = listOf(items), last = items.at(-1)
  return items.length > 1 ? text.replace(` and ${last}`, `, and ${last}`) : text
}
interface Birthday { p: Person; day: Date }

function birthdaySentence(u: Understood, data: AppData, now: Date, found: Birthday[], next: boolean, several: boolean, mine: boolean): string {
  const { p, day } = found[0], name = mine ? 'You' : nameOf(data, p.id)
  const past = isoDate(day) < isoDate(now)
  if (several && !(past && found.length === 1)) {
    const quantity = found.length > 10 ? `There are ${found.length}` : numberWord(found.length)
    const list = found.slice(0, 3).map(({ p, day }) => `${nameOf(data, p.id)}, ${dayWord(day, data, now, true, true)}`)
    return `${quantity} ${found.length === 1 ? 'birthday' : 'birthdays'} ${spanWords(u.when!, data, now)}: ${birthdayList(list)}.`
  }
  if (next) {
    const another = found[1]
    const later = another ? ` Then ${nameOf(data, another.p.id)}, ${dayWord(another.day, data, now, true, true)}.` : ''
    return `${name} is next, ${bareDay(day, data, now)}.${later}`
  }
  const age = p.birth?.date && (mine || framingFor(p.role) !== 'workplace') ? ageOn(p.birth.date, day) : null
  let lead = `${possessive(name)} birthday ${past ? 'was' : 'is'}`
  if (age !== null) {
    let verb = mine ? 'turn' : 'turns'
    if (past) verb = 'turned'
    lead = `${name} ${verb} ${age}`
  }
  const when = past ? bareDay(day, data, now) : fullDate(day, data, now)
  return `${lead} ${when}.${+day > +addDays(now, 2) ? ` ${dateDistance(day, now)}` : ''}`
}

function birthdayQuestions(data: AppData, now: Date, first: Birthday, mine: boolean, next: boolean): Question[] {
  const { p, day } = first
  if (mine) return [
    { intent: 'day', when: daySpan(day), again: true },
    { intent: 'birthday', next: true },
    { intent: 'year', when: yearSpan(now.getFullYear()) }
  ]
  if (next) {
    const another = someoneToReach(data, now)?.id ?? data.people.find(p => p.id !== first.p.id)?.id
    return [
      { intent: 'say', people: [p.id], message: 'birthday' },
      ...(another ? [{ intent: 'birthday' as const, people: [another] }] : []),
      { intent: 'agenda', when: daySpan(day) }
    ]
  }
  if (+day >= +addDays(now, 8)) return [
    { intent: 'day', when: daySpan(day), again: true },
    { intent: 'known', people: [p.id] },
    { intent: 'birthday', next: true }
  ]
  const meeting = framingFor(p.role) === 'workplace' && planned(data, now, [p.id]).some(m => m.attendeeIds.length === 1)
  return [
    { intent: 'say', people: [p.id], message: 'birthday' },
    { intent: 'day', when: daySpan(day), ...(+day > +addDays(now, 2) ? { again: true as const } : {}) },
    { intent: meeting ? 'prep' : 'open', people: [p.id] }
  ]
}

export const birthday: Answer = (u, data, now) => {
  const mine = u.what === 'mine', targets = mine
    ? [{ id: 'mine', name: 'You', birth: data.profile.birth } as Person]
    : u.people.length ? data.people.filter(p => u.people.includes(p.id)) : data.people
  const items = u.when ? agendaItems({ ...u, people: mine ? [] : u.people }, data, now).filter(i => i.kind === 'birthday') : []
  const found = u.when
    && !mine
    ? items.map(i => ({ p: data.people.find(p => p.id === i.id)!, day: parseIsoDate(i.date) }))
    : targets.flatMap(p => {
      const day = nextBirthdayDate(p, u.when ? parseIsoDate(u.when.from) : now)
      return day
        && (!u.when
          || isoDate(day) <= u.when.to) ? [{ p, day }] : []
    }).sort((a, b) => +a.day - +b.day)
  const first = found[0], next = u.next || !u.people.length && !mine && !u.when
  const several = !!u.when && targets.length !== 1
  if (!first) {
    const p = targets.find(p => !p.birth?.date && !p.birth?.monthDay), past = u.when && u.when.to < isoDate(now)
    const text = u.when
      ? `Nobody ${past ? 'had' : 'has'} a birthday ${spanWords(u.when, data, now)}.`
      : p ? `I do not know ${mine ? 'your' : possessive(nameOf(data, p.id))} birthday yet.` : 'Nobody has a birthday here yet.'
    return {
      text,
      cards: p
        && !mine
        ? [birthRow(p)]
        : p
          && mine ? [{ type: 'rows', items: [{ icon: 'sun', title: 'Add your birthday', to: { href: '#/welcome/1' } }] }] : [],
      replies: nextQuestions([{ intent: 'birthday', next: true }, { intent: 'reach' }, { intent: 'known' }], u, data, now),
      topic: u
    }
  }
  const { p, day } = first, text = birthdaySentence(u, data, now, found, !!next, several, mine)
  const questions = birthdayQuestions(data, now, first, mine, !!next)
  let shown = [first]
  if (next) shown = found.slice(0, 3)
  else if (several) shown = found.slice(0, 8)
  const cards = mine ? [] : agendaCards(shown.map(({ p, day }) => ({ kind: 'birthday', id: p.id, date: isoDate(day) })))
  return {
    text,
    cards,
    replies: nextQuestions(questions, u, data, now),
    topic: { ...u, when: daySpan(day), ...(next ? { people: [p.id] } : {}) }
  }
}
