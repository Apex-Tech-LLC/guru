import type { AppData, ChatCard, Meeting } from '../../types'
import { addDays, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { keepBetween } from '../../engine/keep'
import { birthMonthDay } from '../../engine/people'
import { formatOf } from '../../lib/format'
import { hourRead } from '../../reading/day'
import { cap } from '../../reading/shared'
import { listOf } from '../../screens/me/say'
import { hourWord, momentOf, numberWord, spanWords } from '../phrase'
import type { Answer, Span, Understood } from '../types'
import { nextQuestions, type Question } from '../wording'
import { clockOf, coming, daysOf, daySpan, dayWord, partHours } from './days'
import { nameOf } from './who'
export type AgendaItem = Extract<ChatCard, { type: 'agenda' }>['items'][number]

export const meetingEnd = (m: Meeting) => new Date(Date.parse(m.start) + m.minutes * 60000)

export function planned(data: AppData, now?: Date, people: string[] = []): Meeting[] {
  return data.meetings.filter(m => !m.cancelled
    && (!now
      || meetingEnd(m) > now
      && !m.outcome
      && !m.debriefAt)
    && (!people.length
      || people.some(id => m.attendeeIds.includes(id))))
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
}

export const meetingItem = (m: Meeting): AgendaItem => ({ kind: 'meeting', id: m.id, date: isoDate(new Date(m.start)) })

export const meetingRow = (people: string[] = []): ChatCard => ({
  type: 'rows',
  items: [{
    icon: 'plus',
    title: 'Add a meeting',
    to: { sheet: 'meeting', ...(people.length ? { values: { with: people.join(',') } } : {}) }
  }]
})

export function bounds(span: Span): { start: Date; end: Date } {
  const start = momentOf(span) ?? startOfDay(parseIsoDate(span.from))
  const end = span.at ? new Date(+start + (span.minutes ?? 60) * 60000) : addDays(startOfDay(parseIsoDate(span.to)), 1)
  if (span.part) { start.setHours(partHours(span.part)[0]); end.setTime(+parseIsoDate(span.to)); end.setHours(partHours(span.part)[1]) }
  return { start, end }
}

const touchesDays = (m: Meeting, span: Span) => daysOf(span).some(day => new Date(m.start) < addDays(day, 1) && meetingEnd(m) > day)

export function agendaItems(u: Understood, data: AppData, now: Date): AgendaItem[] {
  const span = u.when ?? { kind: 'days', from: isoDate(now), to: isoDate(addDays(now, 6)) }, { start, end } = bounds(span)
  const dates = new Set(daysOf(span).map(isoDate))
  const match = (id?: string | null) => !u.people.length || !!id && u.people.includes(id)
  const items: AgendaItem[] = planned(data, undefined, u.people).filter(m => new Date(m.start) < end
    && meetingEnd(m) > start
    && touchesDays(m, span)
    && (u.when
      || meetingEnd(m) > now)).map(meetingItem)
  if (!span.part && !span.at) {
    for (const day of daysOf(span)) for (const p of data.people.filter(p => match(p.id))) {
      const md = birthMonthDay(p)
      if (md && day.getMonth() === md.m - 1
        && day.getDate() === Math.min(md.d, new Date(day.getFullYear(), md.m, 0).getDate())) {
        items.push({ kind: 'birthday', id: p.id, date: isoDate(day) })
      }
    }
    const kept = keepBetween(data.dates.filter(d => match(d.personId)), start, end).filter(k => dates.has(k.date))
    for (const date of kept) items.push({ kind: 'date', id: date.id, date: date.date })
  }
  for (const owner of [{ id: undefined, list: data.reminders }, ...data.people.map(p => ({ id: p.id, list: p.followUps }))]) {
    if (!match(owner.id)) continue
    for (const f of owner.list) {
      if (f.doneAt || !f.due) continue
      const late = f.due < isoDate(now), date = late && start <= now && end > now ? isoDate(now) : f.due
      if (!dates.has(date)) continue
      if (span.at || span.part) {
        if (!f.at) continue
        const at = momentOf({ ...daySpan(parseIsoDate(date)), at: f.at })!
        if (at < start || at >= end) continue
      }
      items.push({ kind: 'follow-up', id: f.id, date: f.due, ...(owner.id ? { personId: owner.id } : {}) })
    }
  }
  const effective = (i: AgendaItem) => i.kind === 'follow-up' && i.date < isoDate(now) && start <= now && end > now ? isoDate(now) : i.date
  const order = (i: AgendaItem): number => {
    if (i.kind === 'birthday') return -2
    if (i.kind === 'date') return -1
    if (i.kind === 'meeting') return +new Date(data.meetings.find(m => m.id === i.id)!.start)
    const owner = i.personId ? data.people.find(p => p.id === i.personId)!.followUps : data.reminders
    const f = owner.find(f => f.id === i.id)!
    return f.at ? +momentOf({ ...daySpan(parseIsoDate(effective(i))), at: f.at })! : Infinity
  }
  return items.sort((a, b) => effective(a).localeCompare(effective(b))
    || order(a) - order(b)
    || a.date.localeCompare(b.date)
    || reminderCreated(a, data).localeCompare(reminderCreated(b, data)))
}

function reminderCreated(i: AgendaItem, data: AppData): string {
  if (i.kind !== 'follow-up') return ''
  const rows = i.personId ? data.people.find(p => p.id === i.personId)!.followUps : data.reminders
  return rows.find(f => f.id === i.id)!.createdAt
}

export function overflowRow(span: Span): ChatCard {
  const day = span.from === span.to, month = span.kind === 'month'
  const kind = day ? 'day' : month ? 'month' : 'week'
  const href = day ? `#/today/${span.from}` : month ? `#/plan/month/${span.from.slice(0, 7)}` : `#/plan/week/${span.from}`
  return { type: 'rows', items: [{ icon: 'plan', title: `See the whole ${kind}`, to: { href } }] }
}

export const agendaCards = (items: AgendaItem[]): ChatCard[] => items.length ? [{ type: 'agenda', items: items.slice(0, 8) }] : []

function counted(items: AgendaItem[]): string {
  const text = listOf((['meeting', 'birthday', 'date', 'follow-up'] as const).flatMap(kind => {
    const n = items.filter(i => i.kind === kind).length, word = kind === 'follow-up' ? 'reminder' : kind
    return n ? [`${n <= 10 ? numberWord(n).toLowerCase() : n} ${word}${n === 1 ? '' : 's'}`] : []
  }))
  return /^\d/.test(text) ? `You have ${text}` : cap(text)
}

function hourWords(m: Meeting, data: AppData): string {
  const kind = hourRead(data, new Date(m.start), meetingEnd(m), 'work')?.kind
  return kind === 'best' ? 'in your best hour' : kind === 'good' ? 'in a good hour' : kind === 'careful' ? 'in a slow hour for you' : ''
}

export function noMeeting(u: Understood, data: AppData, now: Date) {
  const name = u.people.length === 1 ? nameOf(data, u.people[0]) : ''
  const text = `No meeting${name ? ` with ${name}` : ''} is planned. I only know the meetings that stand here.`
  return {
    text,
    cards: [meetingRow(u.people)],
    replies: nextQuestions(name
      ? [{ intent: 'best-time', people: u.people }, { intent: 'known', people: u.people }, { intent: 'reach' }]
      : [{ intent: 'day' }, { intent: 'best-time' }, { intent: 'help' }], u, data, now),
    topic: u
  }
}

function agendaNext(u: Understood, data: AppData, now: Date, items: AgendaItem[], meetings: Meeting[]): Question[] {
  const span = u.when, day = parseIsoDate(span?.from ?? isoDate(now))
  const m = meetings.find(m => new Date(m.start) >= now), birthday = items.find(i => i.kind === 'birthday')
  const person = m?.attendeeIds[0]
  if (u.next
    || u.people.length
    && !span) return [
      { intent: 'prep', people: m?.attendeeIds ?? [], again: true },
      { intent: 'open', people: m?.attendeeIds ?? [] },
      { intent: 'person', people: m?.attendeeIds ?? [], situation: 'disagree' }
    ]
  if (!span
    || span.from !== span.to) return [
      {
        intent: 'prep',
        ...(m
          ? isoDate(new Date(m.start)) === isoDate(now)
            ? { when: { ...daySpan(now), at: clockOf(new Date(m.start)) } }
            : { people: m.attendeeIds, again: true }
          : { next: true })
      },
      { intent: 'birthday', next: true },
      { intent: 'day', when: coming(now, 'week', data) }
    ]
  if (birthday) return [
    { intent: 'say', people: [birthday.id], message: 'birthday' },
    { intent: 'day', when: daySpan(day) },
    { intent: 'agenda', when: daySpan(addDays(day, 1)) }
  ]
  if (m
    && person) return isoDate(day) === isoDate(now)
      ? [
        { intent: 'prep', when: { ...daySpan(day), at: clockOf(new Date(m.start)) } },
        { intent: 'open', people: [person] },
        { intent: 'agenda', when: daySpan(addDays(day, 1)) }
      ]
      : [
        { intent: 'prep', people: [person], again: true },
        { intent: 'free', when: { ...daySpan(day), part: 'afternoon' } },
        { intent: 'day', when: daySpan(day) }
      ]
  if (span.part) return [
    { intent: 'agenda', when: daySpan(day) },
    { intent: 'day', when: daySpan(day) },
    { intent: 'best-time', when: daySpan(day) }
  ]
  const next = planned(data, new Date(Math.max(+now, +addDays(startOfDay(day), 1))))[0]
  return [
    { intent: 'day', when: daySpan(day) },
    ...(next ? [{ intent: 'agenda' as const, when: daySpan(new Date(next.start)) }] : []),
    { intent: 'reach' }
  ]
}

function nextMeetingSentence(m: Meeting, name: string, data: AppData, now: Date): string {
  const day = dayWord(new Date(m.start), data, now, true, true)
  return `Your next meeting${name ? ` with ${name}` : ''} is ${day} at ${formatOf(data.settings).time(new Date(m.start))}.`
}

function singleMeetingSentence(m: Meeting, data: AppData, now: Date): string {
  const time = formatOf(data.settings).time(new Date(m.start)), hour = hourWords(m, data)
  if (meetingEnd(m) <= now) return `One meeting. It was at ${time}.`
  if (hour === 'in your best hour') return 'One meeting, and it stands in your best hour.'
  if (hour === 'in a good hour') return 'One meeting, and it stands in a good hour for you.'
  return `One meeting, at ${time}${hour ? `, ${hour}` : ''}.`
}

function agendaSummary(u: Understood, data: AppData, now: Date, items: AgendaItem[], meetings: Meeting[]): string {
  const span = u.when, past = span && bounds(span).end <= now
  const many = !span || span.from !== span.to, next = meetings.find(m => meetingEnd(m) > now)
  const m = past ? meetings[0] : next ?? meetings.at(-1), when = span ? spanWords(span, data, now) : 'in the next 7 days'
  if (!items.length) return `Nothing ${past ? 'was' : 'is'} planned ${when}. I only know the meetings that stand here.`
  if (many) {
    const lead = past ? `You had ${counted(items).replace(/^You have /, '').toLowerCase()}` : counted(items)
    if (!m || past) return `${lead} ${when}.`
    const day = dayWord(new Date(m.start), data, now, true, true), time = formatOf(data.settings).time(new Date(m.start))
    return `${lead} ${when}. The next one is ${day} at ${time}.`
  }
  if (!m) return `${counted(items)} and no meeting. I only know the meetings that stand here.`
  if (meetings.length === 1 && items.length === 1) return singleMeetingSentence(m, data, now)
  const hour = hourWords(m, data), time = formatOf(data.settings).time(new Date(m.start))
  const was = meetingEnd(m) <= now, someOver = meetings.some(m => meetingEnd(m) <= now)
  let label = 'The first one'
  if (meetings.length === 1) label = 'The meeting'
  else if (next && someOver) label = 'The next one'
  const timing = meetings.length === 1 && hour && !was ? `, ${hour}` : ''
  return `${counted(items)}. ${label} ${was ? 'was' : 'is'} at ${time}${timing}.`
}

export const agenda: Answer = (u, data, now) => {
  if (u.next || u.people.length && !u.when) {
    const all = planned(data, now, u.people), m = all[0]
    if (!m) return noMeeting(u, data, now)
    if (new Date(m.start) <= now) {
      const name = u.people.length === 1 ? nameOf(data, u.people[0]) : listOf(m.attendeeIds.map(id => nameOf(data, id)))
      const next = all.find(other => other.id !== m.id && new Date(other.start) > now), suffix = next
        ? nextMeetingSentence(next, name, data, now)
        : `No other meeting${name ? ` with ${name}` : ''} is planned.`
      return {
        text: `You are ${name ? `with ${name}` : 'in a meeting'} until ${hourWord(meetingEnd(m), data.settings)}. ${suffix}`,
        cards: agendaCards([m, ...(next ? [next] : [])].map(meetingItem)),
        replies: nextQuestions(agendaNext(u, data, now, [], [m]), u, data, now),
        topic: u
      }
    }
    return {
      text: nextMeetingSentence(m, u.people.length === 1 ? nameOf(data, u.people[0]) : '', data, now),
      cards: agendaCards([meetingItem(m)]),
      replies: nextQuestions(agendaNext(u, data, now, [], [m]), u, data, now),
      topic: u
    }
  }
  const items = agendaItems(u, data, now)
  const meetings = items.filter(i => i.kind === 'meeting').map(i => data.meetings.find(m => m.id === i.id)!), span = u.when
  let text = agendaSummary(u, data, now, items, meetings)
  const cards = agendaCards(items)
  if (items.length > 8) {
    text += ' The first eight stand here.'
    cards.push(overflowRow(span ?? { kind: 'days', from: isoDate(now), to: isoDate(addDays(now, 6)) }))
  }
  return { text, cards, replies: nextQuestions(agendaNext(u, data, now, items, meetings), u, data, now), topic: u }
}

function freeSentence(span: Span, data: AppData, now: Date, meetings: Meeting[]): string {
  const { start, end } = bounds(span), f = formatOf(data.settings)
  const m = meetings[0], rest = span.from === isoDate(now) && !span.at && !span.part
  if (!m) {
    if (rest && span.from === span.to) return 'Yes, the rest of today is free. I only know the meetings that stand here.'
    const when = span.at ? `from ${f.range(start, end)} ${dayWord(start, data, now, true, true)}` : spanWords(span, data, now)
    return `Yes, you are free ${when}. I only know the meetings that stand here.`
  }
  if (span.at || span.part) {
    if (new Date(m.start) > start) return `From ${f.range(start, new Date(m.start))}, yes. Then a meeting starts.`
    return `No, a meeting stands there from ${f.range(new Date(m.start), meetingEnd(m))}.`
  }
  if (meetings.length > 1) return `You have ${meetings.length} meetings in that time. The rest is free.`
  const range = f.range(new Date(m.start), meetingEnd(m))
  if (rest && span.from === span.to) return `You have one meeting left today, from ${range}. The rest is free.`
  return `You have one meeting, ${dayWord(new Date(m.start), data, now, true, true)} from ${range}. The rest is free.`
}

export const free: Answer = (u, data, now) => {
  const span = u.when ?? daySpan(now), { start, end } = bounds(span)
  const rest = span.from === isoDate(now) && !span.at && !span.part
  const meetings = planned(data, undefined, u.people).filter(m => new Date(m.start) < end
    && meetingEnd(m) > (rest ? now : start)
    && touchesDays(m, span))
  let text = freeSentence(span, data, now, meetings)
  const cards = agendaCards(meetings.map(meetingItem))
  if (meetings.length > 8) { text += ' The first eight stand here.'; cards.push(overflowRow(span)) }
  return {
    text,
    cards,
    replies: nextQuestions([
      { intent: 'agenda', when: { ...span, at: undefined, minutes: undefined, part: undefined } },
      { intent: 'day', when: daySpan(start) },
      { intent: 'best-time', when: daySpan(start) }
    ], u, data, now),
    topic: u
  }
}
