import type { AppData, ChatCard, Meeting } from '../../types'
import { addDays, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { keepBetween } from '../../engine/keep'
import { birthMonthDay } from '../../engine/people'
import { formatOf } from '../../lib/format'
import { hourRead } from '../../reading/day'
import { cap } from '../../reading/shared'
import { listOf } from '../../screens/me/say'
import { momentOf, numberWord, spanWords } from '../phrase'
import type { Answer, Span, Understood } from '../types'
import { nextQuestions, type Question } from '../wording'
import { coming, daySpan, dayWord, partHours } from './days'
import { nameOf } from './who'

export type AgendaItem = Extract<ChatCard, { type: 'agenda' }>['items'][number]
export const meetingEnd = (m: Meeting) => new Date(Date.parse(m.start) + m.minutes * 60000)
export function planned(data: AppData, now?: Date, people: string[] = []): Meeting[] {
  return data.meetings.filter(m => !m.cancelled && (!now || new Date(m.start) >= now && !m.outcome && !m.debriefAt) && (!people.length || people.some(id => m.attendeeIds.includes(id))))
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
}
export const meetingItem = (m: Meeting): AgendaItem => ({ kind: 'meeting', id: m.id, date: isoDate(new Date(m.start)) })
export const meetingRow = (people: string[] = []): ChatCard => ({ type: 'rows', items: [{ icon: 'plus', title: 'Add a meeting', to: { sheet: 'meeting', ...(people.length ? { values: { with: people.join(',') } } : {}) } }] })
export function bounds(span: Span): { start: Date; end: Date } {
  const start = momentOf(span) ?? startOfDay(parseIsoDate(span.from)), end = span.at ? new Date(+start + (span.minutes ?? 60) * 60000) : addDays(startOfDay(parseIsoDate(span.to)), 1)
  if (span.part) { start.setHours(partHours(span.part)[0]); end.setTime(+parseIsoDate(span.to)); end.setHours(partHours(span.part)[1]) }
  return { start, end }
}
export function agendaItems(u: Understood, data: AppData, now: Date): AgendaItem[] {
  const span = u.when ?? { kind: 'days', from: isoDate(now), to: isoDate(addDays(now, 6)) }, { start, end } = bounds(span)
  const match = (id?: string | null) => !u.people.length || !!id && u.people.includes(id)
  const items: AgendaItem[] = planned(data, undefined, u.people).filter(m => new Date(m.start) < end && meetingEnd(m) > start && (u.when || meetingEnd(m) > now)).map(meetingItem)
  if (!span.part && !span.at) {
    for (let day = startOfDay(start); day < end; day = addDays(day, 1)) for (const p of data.people.filter(p => match(p.id))) {
      const md = birthMonthDay(p)
      if (md && day.getMonth() === md.m - 1 && day.getDate() === Math.min(md.d, new Date(day.getFullYear(), md.m, 0).getDate())) items.push({ kind: 'birthday', id: p.id, date: isoDate(day) })
    }
    for (const kept of keepBetween(data.dates.filter(d => match(d.personId)), start, end).filter(k => k.date < isoDate(end))) items.push({ kind: 'date', id: kept.id, date: kept.date })
  }
  for (const owner of [{ id: undefined, list: data.reminders }, ...data.people.map(p => ({ id: p.id, list: p.followUps }))]) {
    if (!match(owner.id)) continue
    for (const f of owner.list) {
      if (f.doneAt || !f.due) continue
      const late = f.due < isoDate(now), date = late && start <= now && end > now ? isoDate(now) : f.due
      if (date < isoDate(start) || date >= isoDate(end)) continue
      if (span.at || span.part) {
        if (!f.at) continue
        const at = momentOf({ ...daySpan(parseIsoDate(date)), at: f.at })!
        if (at < start || at >= end) continue
      }
      items.push({ kind: 'follow-up', id: f.id, date: f.due, ...(owner.id ? { personId: owner.id } : {}) })
    }
  }
  const rank = { birthday: 0, date: 1, meeting: 2, 'follow-up': 3 }, effective = (i: AgendaItem) => i.kind === 'follow-up' && i.date < isoDate(now) && start <= now && end > now ? isoDate(now) : i.date
  return items.sort((a, b) => effective(a).localeCompare(effective(b)) || rank[a.kind] - rank[b.kind] || (a.kind === 'meeting' && b.kind === 'meeting' ? data.meetings.find(m => m.id === a.id)!.start.localeCompare(data.meetings.find(m => m.id === b.id)!.start) : 0))
}
export const agendaCards = (items: AgendaItem[]): ChatCard[] => items.length ? [{ type: 'agenda', items: items.slice(0, 8) }] : []
function counted(items: AgendaItem[]): string {
  const text = listOf((['meeting', 'birthday', 'date', 'follow-up'] as const).flatMap(kind => { const n = items.filter(i => i.kind === kind).length, word = kind === 'follow-up' ? 'reminder' : kind; return n ? [`${n <= 10 ? numberWord(n).toLowerCase() : n} ${word}${n === 1 ? '' : 's'}`] : [] }))
  return /^\d/.test(text) ? `You have ${text}` : cap(text)
}
function hourWords(m: Meeting, data: AppData): string {
  const kind = hourRead(data, new Date(m.start), meetingEnd(m), 'work')?.kind
  return kind === 'best' ? 'in your best hour' : kind === 'good' ? 'in a good hour' : kind === 'careful' ? 'in a slow hour for you' : ''
}
export function noMeeting(u: Understood, data: AppData, now: Date) {
  const name = u.people.length === 1 ? nameOf(data, u.people[0]) : '', text = `No meeting${name ? ` with ${name}` : ''} is planned. I only know the meetings that stand here.`
  return { text, cards: [meetingRow(u.people)], replies: nextQuestions(name ? [{ intent: 'best-time', people: u.people }, { intent: 'known', people: u.people }, { intent: 'reach' }] : [{ intent: 'day' }, { intent: 'best-time' }, { intent: 'help' }], u, data, now), topic: u }
}
function agendaNext(u: Understood, data: AppData, now: Date, items: AgendaItem[], meetings: Meeting[]): Question[] {
  const span = u.when, day = parseIsoDate(span?.from ?? isoDate(now)), m = meetings.find(m => new Date(m.start) >= now), birthday = items.find(i => i.kind === 'birthday'), person = m?.attendeeIds[0]
  if (u.next || u.people.length && !span) return [{ intent: 'prep', people: m?.attendeeIds ?? [], again: true }, { intent: 'open', people: m?.attendeeIds ?? [] }, { intent: 'person', people: m?.attendeeIds ?? [], situation: 'disagree' }]
  if (!span || span.from !== span.to) return [{ intent: 'prep', ...(m ? isoDate(new Date(m.start)) === isoDate(now) ? { when: { ...daySpan(now), at: `${String(new Date(m.start).getHours()).padStart(2, '0')}:${String(new Date(m.start).getMinutes()).padStart(2, '0')}` } } : { people: m.attendeeIds, again: true } : { next: true }) }, { intent: 'birthday', next: true }, { intent: 'day', when: coming(now, 'week', data) }]
  if (birthday) return [{ intent: 'say', people: [birthday.id], message: 'birthday' }, { intent: 'day', when: daySpan(day) }, { intent: 'agenda', when: daySpan(addDays(day, 1)) }]
  if (m && person) return isoDate(day) === isoDate(now) ? [{ intent: 'prep', when: { ...daySpan(day), at: `${String(new Date(m.start).getHours()).padStart(2, '0')}:${String(new Date(m.start).getMinutes()).padStart(2, '0')}` } }, { intent: 'open', people: [person] }, { intent: 'agenda', when: daySpan(addDays(day, 1)) }]
    : [{ intent: 'prep', people: [person], again: true }, { intent: 'free', when: { ...daySpan(day), part: 'afternoon' } }, { intent: 'day', when: daySpan(day) }]
  if (span.part) return [{ intent: 'agenda', when: daySpan(day) }, { intent: 'day', when: daySpan(day) }, { intent: 'best-time', when: daySpan(day) }]
  const next = planned(data, new Date(Math.max(+now, +addDays(startOfDay(day), 1))))[0]
  return [{ intent: 'day', when: daySpan(day) }, ...(next ? [{ intent: 'agenda' as const, when: daySpan(new Date(next.start)) }] : []), { intent: 'reach' }]
}
export const agenda: Answer = (u, data, now) => {
  if (u.next || u.people.length && !u.when) {
    const m = planned(data, now, u.people)[0]
    if (!m) return noMeeting(u, data, now)
    return { text: `Your next meeting${u.people.length === 1 ? ` with ${nameOf(data, u.people[0])}` : ''} is ${dayWord(new Date(m.start), data, now)} at ${formatOf(data.settings).time(new Date(m.start))}.`, cards: agendaCards([meetingItem(m)]), replies: nextQuestions(agendaNext(u, data, now, [], [m]), u, data, now), topic: u }
  }
  const items = agendaItems(u, data, now), meetings = items.filter(i => i.kind === 'meeting').map(i => data.meetings.find(m => m.id === i.id)!), span = u.when, past = span && bounds(span).end <= now, many = !span || span.from !== span.to, m = many && !past ? meetings.find(m => new Date(m.start) >= now) : meetings[0]
  let text = items.length ? `${counted(items)}.` : `Nothing ${past ? 'was' : 'is'} planned ${span ? spanWords(span, data, now) : 'in the next 7 days'}. I only know the meetings that stand here.`
  if (many && items.length) text = `${past ? `You had ${counted(items).replace(/^You have /, '').toLowerCase()}` : counted(items)} ${span ? spanWords(span, data, now) : 'in the next 7 days'}.${m && !past ? ` The next one is ${dayWord(new Date(m.start), data, now)} at ${formatOf(data.settings).time(new Date(m.start))}.` : ''}`
  else if (m) {
    const hour = hourWords(m, data), time = formatOf(data.settings).time(new Date(m.start))
    text = meetings.length === 1 && items.length === 1 ? past ? `One meeting. It was at ${time}.` : hour === 'in your best hour' ? 'One meeting, and it stands in your best hour.' : hour === 'in a good hour' ? 'One meeting, and it stands in a good hour for you.' : `One meeting, at ${time}${hour ? `, ${hour}` : ''}.`
      : `${counted(items)}. ${meetings.length > 1 ? 'The first one' : 'The meeting'} ${past ? 'was' : 'is'} at ${time}${meetings.length === 1 && hour && !past ? `, ${hour}` : ''}.`
  } else if (items.length) text = `${counted(items)} and no meeting. I only know the meetings that stand here.`
  const cards = agendaCards(items)
  if (items.length > 8) { text += ' The first eight stand here.'; const month = span?.kind === 'month'; cards.push({ type: 'rows', items: [{ icon: 'plan', title: `See the whole ${month ? 'month' : 'week'}`, to: { href: month ? `#/plan/month/${span!.from.slice(0, 7)}` : `#/plan/week/${span?.from ?? isoDate(now)}` } }] }) }
  return { text, cards, replies: nextQuestions(agendaNext(u, data, now, items, meetings), u, data, now), topic: u }
}
export const free: Answer = (u, data, now) => {
  const span = u.when ?? daySpan(now), { start, end } = bounds(span), f = formatOf(data.settings)
  const meetings = planned(data, undefined, u.people).filter(m => new Date(m.start) < end && meetingEnd(m) > start), m = meetings[0]
  let text: string
  if (!m) text = `Yes, you are free ${span.at ? `from ${f.range(start, end)} ${dayWord(start, data, now)}` : spanWords(span, data, now)}. I only know the meetings that stand here.`
  else if (span.at || span.part) text = new Date(m.start) > start ? `From ${f.range(start, new Date(m.start))}, yes. Then a meeting starts.` : `No, a meeting stands there from ${f.range(new Date(m.start), meetingEnd(m))}.`
  else text = meetings.length === 1 ? `You have one meeting, ${dayWord(new Date(m.start), data, now)} from ${f.range(new Date(m.start), meetingEnd(m))}. The rest is free.` : `You have ${meetings.length} meetings in that time. The rest is free.`
  return { text, cards: agendaCards(meetings.map(meetingItem)), replies: nextQuestions([{ intent: 'agenda', when: { ...span, at: undefined, minutes: undefined, part: undefined } }, { intent: 'day', when: daySpan(start) }, { intent: 'best-time', when: daySpan(start) }], u, data, now), topic: u }
}
