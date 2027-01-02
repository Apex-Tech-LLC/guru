import type { AppData, ChatPick } from '../../types'
import { addDays, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { framingFor } from '../../engine/framing'
import { certainChart, personChart } from '../../engine/synastry'
import { sharedTimes } from '../../engine/together'
import { hourSpan } from '../../engine/tide'
import { formatOf } from '../../lib/format'
import { dayReading } from '../../reading/day'
import { atHour, cap, readerOf } from '../../reading/shared'
import { goodTimes, hourOf, hoursFor, takenTimes } from '../../reading/times'
import { openDraft } from '../context'
import { momentOf, spanWords } from '../phrase'
import type { Answer, Understood } from '../types'
import { nextQuestions, type Question } from '../wording'
import { bestTime, meetingFirst, missingPerson, nextOwn, ownPicks, personQuestion, pickOf, purposeOf, sharedPicks, timeNext, timeReply } from './best'
import { bareDay, clockOf, coming, daySpan, dayWord, inPart, noBirthday, timeWords } from './days'
import { why } from './why'

export function exactShared(u: Understood, data: AppData, now: Date, start: Date, minutes: number): boolean {
  const p = u.people.length === 1 && data.people.find(p => p.id === u.people[0]), raw = p && personChart(p), r = readerOf(data, now)
  if (!p || !raw || !r.chart) return false
  const work = framingFor(p.role) === 'workplace', end = new Date(+start + minutes * 60000)
  if (work && (!data.settings.workdays.includes(start.getDay()) || start < atHour(start, data.settings.workHours[0]) || end > atHour(start, data.settings.workHours[1]))) return false
  const hours: [number, number] = [start.getHours() + start.getMinutes() / 60, end.getHours() + end.getMinutes() / 60 + (isoDate(end) !== isoDate(start) ? 24 : 0)]
  const windows = sharedTimes({ chart: r.chart, place: r.place }, { chart: certainChart(raw, p.birth!), place: p.lives, hours: work ? data.settings.workHours : [8, 21], weekdays: work ? data.settings.workdays : undefined }, start, 1,
    { hours, weekdays: [start.getDay()], tune: r.tuneFor(now), taken: takenTimes(data), minutes })
  return windows.some(w => +w.start === +start && +w.end === +end && w.mine >= 50 && w.theirs >= 50)
}
function goodNext(u: Understood, data: AppData, now: Date, picks: ChatPick[], shared = false): Question[] {
  if (!picks.length) return timeNext(u, data, now, picks)
  const day = picks[0] ? parseIsoDate(picks[0].date) : now, askedDay = u.when ? parseIsoDate(u.when.from) : now
  if (shared) return [{ intent: 'save', of: 'good-time' }, personQuestion(u, data, now), { intent: 'person', people: u.people, situation: 'bad-news' }]
  if (u.people.length === 1 && personChart(data.people.find(p => p.id === u.people[0])!)) return [{ intent: 'save', of: 'good-time' }, personQuestion(u, data, now), { intent: 'other', of: 'good-time' }]
  return [{ intent: 'save', of: 'good-time' }, { intent: 'other', of: 'good-time', ...(!u.when?.at ? { unit: 'day' as const } : {}) }, { intent: 'day', when: isoDate(day) === isoDate(askedDay) ? daySpan(day) : coming(now, 'week', data) }]
}
const wholeDay: Answer = (u, data, now) => {
  const day = parseIsoDate(u.when!.from), r = dayReading(data, day, now), missing = missingPerson(u, data), person = u.people.length === 1 ? data.people.find(p => p.id === u.people[0]) : undefined
  const draft = openDraft(data)?.draft, comparing = draft?.kind === 'meeting', earlier = comparing ? dayReading(data, new Date(draft.start), now) : null
  if (isoDate(day) < isoDate(now)) {
    const history = { ...data, meetings: [] }, first = goodTimes(history, day, startOfDay(day), hoursFor(data, u.purpose, person))[0]
    const text = r.quality === 'strong' ? `Yes. ${cap(bareDay(day, data, now))} was a strong day${first ? `, and your best time was ${timeWords(first, data, now)}` : ''}.` : `It was a ${r.quality} day.${first ? ` Your best time was ${timeWords(first, data, now)}.` : ''}`
    return { text, cards: [], replies: nextQuestions([{ intent: 'day', when: daySpan(now) }, { intent: 'best-time', when: daySpan(now) }, { intent: 'agenda', when: daySpan(now) }], u, data, now), topic: { ...u, offered: undefined } }
  }
  let picks = person && !missing.text ? sharedPicks(u, data, now) : goodTimes(data, day, now, hoursFor(data, u.purpose, person)).filter(w => inPart(w, u.when?.part)).slice(0, 3).map(w => pickOf(w))
  const meeting = meetingFirst(u, data, now, picks)
  if (meeting) return meeting
  if (!picks.length && u.when?.part) {
    const next = bestTime({ ...u, intent: 'best-time' }, data, now, '')
    return { ...next, topic: { ...next.topic, intent: 'good-time' } }
  }
  if (!picks.length || !comparing && !u.when?.part && r.quality === 'slow') {
    const from = addDays(day, 1)
    if (!comparing && r.quality === 'slow') {
      picks = ownPicks({ ...u, when: { kind: 'days', from: isoDate(from), to: isoDate(addDays(from, 13)) } }, data, now).slice(0, 1)
      if (picks[0]) return timeReply(u, data, now, `It is a slow day. ${cap(bareDay(new Date(picks[0].start!), data, now))} is better${purposeOf(u, data) ? ` ${purposeOf(u, data)}` : ''}.`, picks, goodNext(u, data, now, picks), missing.cards)
    }
    picks = nextGood(u, data, now, from)
    const first = picks[0], raw = goodTimes({ ...data, meetings: [] }, day, startOfDay(day), hoursFor(data, u.purpose, person))
    const over = raw.length > 0 && raw.every(w => w.end <= now), state = over ? 'over' : 'taken', subject = cap(bareDay(day, data, now))
    let text = `${subject} is a ${r.quality} day${r.quality === 'strong' ? ', but' : ', and'} ${over ? 'its' : 'your'} good hours are ${state}.`
    if (first) text += ` ${nextSentence(u, data, now, first, true)}`
    if (missing.text) text += ` ${missing.text}`
    return timeReply(u, data, now, text, picks, goodNext(u, data, now, picks), missing.cards)
  }
  const first = picks[0], w = { start: new Date(first.start!), end: new Date(first.end!) }, range = timeWords(w, data, now), name = cap(bareDay(day, data, now))
  let text = comparing ? r.quality === earlier?.quality ? `${name} is a ${r.quality} day too.` : `${(r.score ?? 0) > (earlier?.score ?? 0) ? 'Yes' : 'No'}. ${name} is a ${r.quality} day.`
    : u.when?.part ? '' : r.quality === 'strong' ? `Yes. ${name} is a strong day, and your best time is ${range}.` : `It is a ${r.quality} day. Your best time is ${range}.`
  if (comparing) text += first.text ? ` ${cap(range)} is good for both of you.` : person && !missing.text ? ` No hour stands out for both of you, but ${range} is the best of it.` : ` Your best time is ${range}.`
  else if (u.when?.part) text = `Yes. Your best time ${spanWords(u.when, data, now)} is ${range}.`
  if (!comparing && person && !missing.text && first.kind === 'even') text = `No hour ${spanWords(u.when!, data, now)} stands out for both of you, but ${range} is the best of it.`
  if (missing.text) text += ` ${missing.text}`
  const questions = comparing ? [{ intent: 'day' as const, when: daySpan(day) }, ...(person ? [{ intent: 'person' as const, people: [person.id], situation: 'ask' as const }] : []), { intent: 'agenda' as const, when: daySpan(day) }] : goodNext(u, data, now, picks)
  return timeReply(u, data, now, text, picks, questions, missing.cards)
}
function nextGood(u: Understood, data: AppData, now: Date, from: Date): ChatPick[] {
  if (u.people.length === 1 && !missingPerson(u, data).text) {
    const shared = sharedPicks({ ...u, when: undefined }, data, now, from, 8, true).filter(p => p.kind === 'good')
    if (shared.length) return shared.slice(0, 1)
  }
  return nextOwn(u, data, now, from).slice(0, 1)
}
function nextSentence(u: Understood, data: AppData, now: Date, pick: ChatPick, purpose = false): string {
  const aim = purpose ? purposeOf(u, data) : '', day = dayWord(new Date(pick.start!), data, now)
  const range = timeWords({ start: new Date(pick.start!), end: new Date(pick.end!) }, data, now)
  return `Your next good time${aim ? ` ${aim}` : ''} is ${day} ${range}.${pick.text ? ' It is good for both of you.' : ''}`
}
export const goodTime: Answer = (u, data, now, zone) => {
  if (u.intent === 'why') return why(u, data, now, zone)
  if (u.intent === 'other') return bestTime(u, data, now, zone)
  if (!readerOf(data, now).chart) return noBirthday(u, data, now)
  const span = u.when ?? { ...daySpan(now), at: clockOf(now) }, start = momentOf(span)
  if (!start) return wholeDay({ ...u, when: span }, data, now, zone)
  const minutes = span.minutes ?? u.minutes ?? 60, f = formatOf(data.settings), missing = missingPerson(u, data)
  const hour = hourOf(data, start, minutes, now), end = hour.end
  if (end <= now) {
    const picks = (u.people.length === 1 && !missing.text ? sharedPicks({ ...u, when: undefined }, data, now) : nextOwn(u, data, now, now)).slice(0, 1), first = picks[0], aim = purposeOf(u, data)
    const text = `That time is over.${first ? ` Your next good time${aim ? ` ${aim}` : ''} is ${dayWord(new Date(first.start!), data, now)} from ${f.range(new Date(first.start!), new Date(first.end!))}.` : ''}${missing.text ? ` ${missing.text}` : ''}`
    return timeReply(u, data, now, text, picks, undefined, missing.cards)
  }
  const p = u.people.length === 1 ? data.people.find(p => p.id === u.people[0]) : undefined
  const own = goodTimes(data, start, now, hoursFor(data, u.purpose, p)), shared = p && !missing.text ? sharedPicks({ ...u, when: undefined }, data, now).filter(p => p.kind === 'good') : [], both = exactShared(u, data, now, start, minutes)
  const alternative = hour.taken ? own.find(w => w.kind === hour.kind) ?? own[0] : own[0]
  let better = shared[0] ?? (alternative && pickOf(alternative)) ?? nextGood(u, data, now, new Date(Math.max(+now, +addDays(startOfDay(start), 1))))[0], text: string, picks: ChatPick[] = []
  const meeting = meetingFirst(u, data, now, shared.length ? shared : ownPicks({ ...u, when: undefined }, data, now), span)
  if (meeting) return meeting
  const busy = takenTimes(data).filter(b => b.start < end && b.end > start).sort((a, b) => +a.start - +b.start)[0]
  const freeEnd = busy ? new Date(Math.min(+end, +busy.start)) : end, freeStart = new Date(Math.max(+start, +now))
  const asked: ChatPick = pickOf({ start: freeStart, end: freeEnd, kind: hour.kind ?? 'even', level: 0 }, both ? 'Good for both of you' : undefined)
  if (!hour.kind) {
    const [a, b] = hourSpan(data.settings.waking)
    text = `I only look at the hours you are up, from ${f.time(atHour(start, a))} to ${f.time(atHour(start, b))}.`
  } else if (hour.taken) {
    text = `${hour.kind === 'best' || hour.kind === 'good' ? 'That is a good hour for you, but you have a meeting then' : 'You have a meeting then'}.`
    if (better) {
      if (better.date !== isoDate(start)) text += better.text ? ` ${cap(bareDay(new Date(better.start!), data, now))} from ${f.range(new Date(better.start!), new Date(better.end!))} is good for both of you.` : ` ${nextSentence(u, data, now, better, true)}`
      else text += ` From ${f.range(new Date(better.start!), new Date(better.end!))} you are free${hour.kind === 'good' && better.kind === 'good' ? ', and it is just as good' : ''}.`
    }
  } else if (both) { text = 'Yes, that is a good hour for both of you.'; picks = [asked] }
  else if (p && !missing.text) text = `It is ${hour.kind === 'best' || hour.kind === 'good' ? 'a good' : hour.kind === 'careful' ? 'a slow' : 'an ordinary'} hour${hour.kind === 'best' || hour.kind === 'good' ? ' for you' : ''}.`
  else if (hour.kind === 'best') { text = `Yes, that is your best hour ${dayWord(start, data, now)}.`; picks = [asked] }
  else if (hour.kind === 'good') { text = 'Yes, that is a good hour for you.'; picks = [asked] }
  else text = hour.kind === 'careful' ? 'That hour is slow for you, so expect delays.' : 'It is an ordinary hour.'
  if (!picks.length) {
    if (better && !hour.taken) text += better.text ? ` ${cap(bareDay(new Date(better.start!), data, now))} from ${f.range(new Date(better.start!), new Date(better.end!))} is good for both of you.`
      : better.date !== isoDate(start) ? ` ${nextSentence(u, data, now, better)}` : ` ${isoDate(start) === isoDate(now) && hour.kind === 'even' && new Date(better.start!) > start ? 'If you can wait, your' : 'Your'} best time ${dayWord(new Date(better.start!), data, now)} is from ${f.range(new Date(better.start!), new Date(better.end!))}.`
    if (better) picks.push(better)
    if (start > now && !hour.taken && hour.kind && hour.kind !== 'careful' && !picks.some(p => p.start === asked.start)) picks.push(asked)
  }
  picks = picks.filter(p => !p.start || !p.end || Date.parse(p.end) - Date.parse(p.start) >= 1800000)
  if (missing.text) text += ` ${missing.text}`
  const extra = !hour.kind ? [{ type: 'rows' as const, items: [{ title: 'Hours you are up', to: { sheet: 'hours' } }] }] : []
  return timeReply(u, data, now, text, picks, goodNext({ ...u, when: span }, data, now, picks, both), [...extra, ...missing.cards])
}
