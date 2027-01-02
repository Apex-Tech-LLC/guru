import type { AppData, Person } from '../../types'
import { addDays, isoDate, parseIsoDate } from '../../engine/dates'
import { daysSinceContact } from '../../engine/people'
import { possessive } from '../../engine/names'
import { personChart } from '../../engine/synastry'
import { dayReading, hourRead, hoursOf, whyDay } from '../../reading/day'
import { WHY_HOUR } from '../../content/why'
import { doubtText } from './asked'
import { cap, dayNumber, whyRows, type HourKind } from '../../reading/shared'
import type { Answer, Reply, Understood } from '../types'
import { nextQuestions, type Question } from '../wording'
import { bareDay, coming, daySpan } from './days'
import { nameOf } from './who'
import { exactShared } from './good'

function hourReason(data: Parameters<Answer>[1], now: Date, start: Date, minutes: number, kind: HourKind): string | undefined {
  const end = new Date(+start + minutes * 60000), reading = hoursOf(data, start, now)
  const overlap = (w: { start: Date; end: Date }) => Math.min(+end, +w.end) - Math.max(+start, +w.start)
  const window = reading.windows.filter(w => w.kind === kind && overlap(w) > 0).sort((a, b) => overlap(b) - overlap(a))[0]
  if (window) return window.why[0]?.text
  const parts = (reading.tide?.points ?? []).filter(p => p.t >= +start && p.t <= +end).flatMap(p => p.parts ?? [])
    .map(p => ({ ...p, to: Object.hasOwn(WHY_HOUR, p.to) ? p.to : p.from }))
  const rows = whyRows(parts, WHY_HOUR, false)
  return (rows.find(r => kind === 'careful' ? r.value < 0 : kind === 'even' || r.value > 0) ?? rows[0])?.text
}

function hourSentence(kind: HourKind, shared: boolean, both: boolean): string {
  if (shared && both) return 'It is a good hour for both of you.'
  if (shared) return 'It is an ordinary hour, but the best one for both of you that day.'
  if (kind === 'best') return 'It is the strongest hour of the day.'
  if (kind === 'good') return 'It is one of the good hours of the day.'
  if (kind === 'careful') return 'It is the slowest hour of the day.'
  return 'It is an ordinary hour.'
}

function timingWhy(u: Understood, data: AppData, now: Date, day: Date, person: Person | undefined): Reply {
  const first = u.offered?.[0], topic = { ...u, intent: u.of ?? 'day' }
  const windows = hoursOf(data, day, now).windows, hour = !first ? windows.find(w => w.kind === 'best') : undefined
  const start = first ? new Date(first.at) : hour?.start
  const minutes = first?.minutes ?? (hour ? (+hour.end - +hour.start) / 60000 : 60)
  const shared = u.people.length === 1 && !!person && !!personChart(person) && u.unit !== 'day' && !!first && !first.meetingId
  const kind = start ? hourRead(data, start, new Date(+start + minutes * 60000), 'work')?.kind ?? 'even' : 'even'
  const sentence = hourSentence(kind, shared, !!start && exactShared(u, data, now, start, minutes))
  const reason = start && hourReason(data, now, start, minutes, kind)?.replace(/ now$/, ' then')
  const text = `${sentence}${reason ? ` ${reason}.` : ''}`
  return {
    text,
    cards: [],
    replies: nextQuestions([
      { intent: 'best-time', when: daySpan(addDays(day, 1)) },
      { intent: 'worked', topic: 'hours' },
      { intent: 'agenda', when: daySpan(day) }
    ], u, data, now),
    topic
  }
}

function dayWhy(u: Understood, data: AppData, now: Date, day: Date): Reply {
  const topic = { ...u, intent: u.of ?? 'day' }, r = whyDay(data, day, now)
  const reading = dayReading(data, day, now), slow = reading.quality === 'slow'
  const reason = r?.day.find(row => slow ? row.value < 0 : row.value > 0)?.text, many = u.when && u.when.from !== u.when.to
  const text = r
    ? `${many ? cap(bareDay(day, data, now)) : 'It'} is ${r.compared.charAt(0).toLowerCase() + r.compared.slice(1)}.${reason ? ` ${reason}.` : ''}`
    : "I can't tell yet. Add your birthday, and I can tell you more."
  const close = dayNumber(day) - dayNumber(now) <= 6, tomorrow = daySpan(addDays(day, 1))
  const questions: Question[] = !close
    ? [
      { intent: 'day', when: coming(now, 'weekend', data) },
      { intent: 'day', when: coming(now, 'week', data) },
      { intent: 'best-time', when: daySpan(now) }
    ]
    : isoDate(day) === isoDate(now)
      ? [
        { intent: 'day', when: daySpan(day), topic: 'skip' },
        { intent: 'day', when: tomorrow },
        { intent: 'best-time', when: tomorrow }
      ]
      : [{ intent: 'day', when: daySpan(day), topic: 'skip' }, { intent: 'day', when: tomorrow }, { intent: 'agenda', when: daySpan(day) }]
  return {
    text,
    cards: r ? [{ type: 'rows', items: [{ icon: 'sun', title: 'Why this day', to: { sheet: 'why', id: isoDate(day) } }] }] : [],
    replies: nextQuestions(questions, u, data, now),
    topic
  }
}

function contactReason(days: number | null, name: string): string {
  if (days === null) return `You have not recorded a talk with ${name}.`
  if (days === 0) return `You talked with ${name} today.`
  if (days === 1) return `You talked with ${name} yesterday.`
  return `It has been ${days} days since you talked with ${name}.`
}

export const why: Answer = (u, data, now) => {
  const ability = u.of ?? 'day', who = u.people[0]
  const person = who && data.people.find(p => p.id === who), name = person ? nameOf(data, person.id) : 'that person'
  const topic = { ...u, intent: ability }, first = u.offered?.[0]
  const day = first ? new Date(first.at.length === 10 ? `${first.at}T12:00:00` : first.at) : parseIsoDate(u.when?.from ?? isoDate(now))
  if (u.doubt) {
    const aboutPerson = ability === 'person' || ability === 'match' || ability === 'reach'
    const text = doubtText(data, now, aboutPerson ? name : undefined)
    return {
      text,
      cards: [],
      replies: nextQuestions(aboutPerson
        ? [{ intent: 'known', people: u.people }, { intent: 'best-time', people: u.people }, { intent: 'help', topic: 'about' }]
        : [{ intent: 'worked' }, { intent: 'help', topic: 'about' }, { intent: 'day', when: daySpan(addDays(now, 1)) }], u, data, now),
      topic
    }
  }
  if (ability === 'person'
    || ability === 'match') return {
      text: `I read it from ${possessive(name)} birthday. What you wrote about ${name} counts more.`,
      cards: [],
      replies: nextQuestions([
        { intent: 'known', people: u.people },
        { intent: 'best-time', people: u.people },
        { intent: 'help', topic: 'about' }
      ], u, data, now),
      topic
    }
  if (ability === 'reach') {
    const days = person ? daysSinceContact(person, now) : null
    const text = contactReason(days, name)
    return {
      text,
      cards: [],
      replies: nextQuestions([
        { intent: 'known', people: u.people },
        { intent: 'best-time', people: u.people },
        { intent: 'other', of: 'reach' }
      ], u, data, now),
      topic
    }
  }
  if (ability === 'best-time' || ability === 'good-time') return timingWhy(u, data, now, day, person || undefined)
  return dayWhy(u, data, now, day)
}
