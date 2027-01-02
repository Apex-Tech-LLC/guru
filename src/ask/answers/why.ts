import { addDays, isoDate, parseIsoDate } from '../../engine/dates'
import { daysSinceContact } from '../../engine/people'
import { possessive } from '../../engine/names'
import { personChart } from '../../engine/synastry'
import { dayReading, hourRead, hoursOf, whyDay } from '../../reading/day'
import { WHY_HOUR } from '../../content/why'
import { record } from '../../reading/recap'
import { cap, dayNumber, whyRows, type HourKind } from '../../reading/shared'
import type { Answer } from '../types'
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

export const why: Answer = (u, data, now) => {
  const ability = u.of ?? 'day', who = u.people[0], person = who && data.people.find(p => p.id === who), name = person ? nameOf(data, person.id) : 'that person'
  const topic = { ...u, intent: ability }, first = u.offered?.[0], day = first ? new Date(first.at.length === 10 ? `${first.at}T12:00:00` : first.at) : parseIsoDate(u.when?.from ?? isoDate(now))
  if (u.doubt) {
    const aboutPerson = ability === 'person' || ability === 'match' || ability === 'reach', r = record(data, now)
    const text = `No, I only see a tendency. What you know about ${aboutPerson ? name : 'your day'} counts more.${!aboutPerson && r.rated ? ` ${r.line}` : ''}`
    return { text, cards: [], replies: nextQuestions(aboutPerson ? [{ intent: 'known', people: u.people }, { intent: 'best-time', people: u.people }, { intent: 'help', topic: 'about' }] : [{ intent: 'worked' }, { intent: 'help', topic: 'about' }, { intent: 'day', when: daySpan(addDays(now, 1)) }], u, data, now), topic }
  }
  if (ability === 'person' || ability === 'match') return { text: `I read it from ${possessive(name)} birthday. What you wrote about ${name} counts more.`, cards: [], replies: nextQuestions([{ intent: 'known', people: u.people }, { intent: 'best-time', people: u.people }, { intent: 'help', topic: 'about' }], u, data, now), topic }
  if (ability === 'reach') {
    const days = person ? daysSinceContact(person, now) : null
    const text = days === null ? `You have not recorded a talk with ${name}.` : days === 0 ? `You talked with ${name} today.` : days === 1 ? `You talked with ${name} yesterday.` : `It has been ${days} days since you talked with ${name}.`
    return { text, cards: [], replies: nextQuestions([{ intent: 'known', people: u.people }, { intent: 'best-time', people: u.people }, { intent: 'other', of: 'reach' }], u, data, now), topic }
  }
  if (ability === 'best-time' || ability === 'good-time') {
    const windows = hoursOf(data, day, now).windows, hour = !first ? windows.find(w => w.kind === 'best') : undefined
    const start = first ? new Date(first.at) : hour?.start, minutes = first?.minutes ?? (hour ? (+hour.end - +hour.start) / 60000 : 60)
    const shared = u.people.length === 1 && !!person && !!personChart(person) && u.unit !== 'day' && !!first && !first.meetingId, kind = start ? hourRead(data, start, new Date(+start + minutes * 60000), 'work')?.kind ?? 'even' : 'even'
    const sentence = shared ? start && exactShared(u, data, now, start, minutes) ? 'It is a good hour for both of you.' : 'It is an ordinary hour, but the best one for both of you that day.' : kind === 'best' ? 'It is the strongest hour of the day.' : kind === 'good' ? 'It is one of the good hours of the day.' : kind === 'careful' ? 'It is the slowest hour of the day.' : 'It is an ordinary hour.'
    const reason = start && hourReason(data, now, start, minutes, kind)?.replace(/ now$/, ' then'), text = `${sentence}${reason ? ` ${reason}.` : ''}`
    return { text, cards: [], replies: nextQuestions([{ intent: 'best-time', when: daySpan(addDays(day, 1)) }, { intent: 'worked', topic: 'hours' }, { intent: 'agenda', when: daySpan(day) }], u, data, now), topic }
  }
  const r = whyDay(data, day, now), reading = dayReading(data, day, now), slow = reading.quality === 'slow'
  const reason = r?.day.find(row => slow ? row.value < 0 : row.value > 0)?.text, many = u.when && u.when.from !== u.when.to
  const text = r ? `${many ? cap(bareDay(day, data, now)) : 'It'} is ${r.compared.charAt(0).toLowerCase() + r.compared.slice(1)}.${reason ? ` ${reason}.` : ''}` : "I can't tell yet. Add your birthday, and I can tell you more."
  const close = dayNumber(day) - dayNumber(now) <= 6, tomorrow = daySpan(addDays(day, 1))
  const questions: Question[] = !close ? [{ intent: 'day', when: coming(now, 'weekend', data) }, { intent: 'day', when: coming(now, 'week', data) }, { intent: 'best-time', when: daySpan(now) }]
    : isoDate(day) === isoDate(now) ? [{ intent: 'day', when: daySpan(day), topic: 'skip' }, { intent: 'day', when: tomorrow }, { intent: 'best-time', when: tomorrow }]
    : [{ intent: 'day', when: daySpan(day), topic: 'skip' }, { intent: 'day', when: tomorrow }, { intent: 'agenda', when: daySpan(day) }]
  return { text, cards: r ? [{ type: 'rows', items: [{ icon: 'sun', title: 'Why this day', to: { sheet: 'why', id: isoDate(day) } }] }] : [], replies: nextQuestions(questions, u, data, now), topic }
}
