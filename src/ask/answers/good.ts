import { meetingEnd, planned, bounds } from './agenda'
import { nameOf } from './who'
import type { AppData, ChatPick } from '../../types'
import { addDays, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { framingFor } from '../../engine/framing'
import { certainChart, personChart } from '../../engine/synastry'
import { sharedTimes } from '../../engine/together'
import { hourSpan } from '../../engine/tide'
import { formatOf } from '../../lib/format'
import { dayReading, hourRead, type DayReading } from '../../reading/day'
import { atHour, cap, readerOf } from '../../reading/shared'
import { goodTimes, hourOf, takenTimes, workWeek } from '../../reading/times'
import { openDraft } from '../context'
import { hourWord, momentOf, spanWords } from '../phrase'
import type { Answer, Reply, Span, Understood } from '../types'
import { nextQuestions, type Question } from '../wording'
import { bestTime, missingPerson, nextOwn, ownPicks, personQuestion, pickOf, purposeOf, sharedPicks, timeNext, timeReply,
  noWorkReply, activityFallback, ordinaryWords } from './best'
import { bareDay, clockOf, coming, dayAndTime, daysOf, daySpan, dayWord, inPart, noBirthday, timeSubject, timeWords } from './days'
import { why } from './why'
import { hoursPerson, offerHours, onlyPerson, ownHours } from './shared'
import { sharedSearch, sharedChoices, nextShared, chooseDays, sharedPick } from './choices'

export function exactShared(u: Understood, data: AppData, now: Date, start: Date, minutes: number): boolean {
  const p = onlyPerson(u, data), raw = p && personChart(p)
  const r = readerOf(data, now)
  if (!p || !raw || !r.chart) return false
  const kind = hourOf(data, start, minutes, now).kind
  if (!kind || kind === 'careful') return false
  const work = framingFor(p.role) === 'workplace', end = new Date(+start + minutes * 60000)
  if (work && !workWeek(data.settings).includes(start.getDay())) return false
  const hours: [number, number] = [start.getHours() + start.getMinutes() / 60, end.getHours() + end.getMinutes() / 60]
  const windows = sharedTimes({ chart: r.chart, place: r.place },
    { chart: certainChart(raw, p.birth!), place: p.lives, hours: [8, 21], weekdays: undefined },
    start,
    1,
    { hours, weekdays: [start.getDay()], tune: r.tuneFor(now), taken: takenTimes(data), minutes, localClock: !ownHours(u, data), all: true })
  return windows.some(w => +w.start === +start && +w.end === +end && w.mine >= 50 && w.theirs >= 50)
}

function goodNext(u: Understood, data: AppData, now: Date, picks: ChatPick[], shared = false): Question[] {
  if (!picks.length) return timeNext(u, data, now, picks)
  const day = picks[0] ? parseIsoDate(picks[0].date) : now, askedDay = u.when ? parseIsoDate(u.when.from) : now
  if (shared) return [
    { intent: 'save', of: 'good-time' },
    personQuestion(u, data, now),
    { intent: 'person', people: u.people, situation: 'bad-news' }
  ]
  const only = onlyPerson(u, data)
  if (only && personChart(only)) {
    return [{ intent: 'save', of: 'good-time' }, personQuestion(u, data, now), { intent: 'other', of: 'good-time' }]
  }
  return [
    { intent: 'save', of: 'good-time' },
    { intent: 'other', of: 'good-time', ...(!u.when?.at ? { unit: 'day' as const } : {}) },
    { intent: 'day', when: isoDate(day) === isoDate(askedDay) ? daySpan(day) : coming(now, 'week', data) }
  ]
}

function comparedDay(name: string, current: DayReading, earlier: DayReading | null): string {
  if (current.quality === earlier?.quality) return `${name} is a ${current.quality} day too.`
  const verdict = (current.score ?? 0) > (earlier?.score ?? 0) ? 'Yes' : 'No'
  return `${verdict}. ${name} is a ${current.quality} day.`
}

function wholeDayWords(u: Understood, data: AppData, now: Date, r: DayReading, earlier: DayReading | null, first: ChatPick): string {
  const day = parseIsoDate(u.when!.from), name = cap(bareDay(day, data, now))
  const time = { start: new Date(first.start!), end: new Date(first.end!) }
  const range = timeWords(time, data, now), subject = timeSubject(time, data, now)
  const shared = !!onlyPerson(u, data) && !missingPerson(u, data).text
  if (earlier) {
    const lead = comparedDay(name, r, earlier)
    if (first.text) return `${lead} ${cap(subject)} is good for both of you.`
    if (shared) return `${lead} No hour stands out for both of you, but ${subject} is the best of it.`
    if (first.kind === 'even' && ownHours(u, data)) return `${lead} ${ordinaryWords(u, data, now, first, false)}`
    return `${lead} Your best time is ${range}.`
  }
  if (shared && first.kind === 'even') {
    return `No hour ${spanWords(u.when!, data, now)} stands out for both of you, but ${subject} is the best of it.`
  }
  if (shared && first.text) {
    if (r.quality === 'strong') return `Yes. ${name} is a strong day, and ${subject} is good for both of you.`
    if (r.quality === 'slow') return `It is a slow day, but ${subject} is good for both of you.`
    return `It is a steady day. ${cap(subject)} is good for both of you.`
  }
  if (ownHours(u, data)) {
    if (first.kind === 'even') return ordinaryWords(u, data, now, first)
    const aim = purposeOf(u, data)
    return `Your best time${aim ? ` ${aim}` : ''} ${dayWord(day, data, now, true, true)} is ${range}.`
  }
  if (u.when?.part) return `Yes. Your best time ${spanWords(u.when, data, now)} is ${range}.`
  if (r.quality === 'strong') return `Yes. ${name} is a strong day, and your best time is ${range}.`
  return `It is a ${r.quality} day. Your best time is ${range}.`
}

function pastGoodDay(u: Understood, data: AppData, now: Date): Reply {
  const day = parseIsoDate(u.when!.from), r = dayReading(data, day, now)
  const history = { ...data, meetings: [] }
  const first = goodTimes(history, day, startOfDay(day), offerHours(u, data, hoursPerson(u, data)))[0], text = r.quality === 'strong'
    ? `Yes. ${cap(bareDay(day, data, now))} was a strong day${first ? `, and your best time was ${timeWords(first, data, now)}` : ''}.`
    : `It was a ${r.quality} day.${first ? ` Your best time was ${timeWords(first, data, now)}.` : ''}`
  return {
    text,
    cards: [],
    replies: nextQuestions([
      { intent: 'day', when: daySpan(now) },
      { intent: 'best-time', when: daySpan(now) },
      { intent: 'agenda', when: daySpan(now) }
    ], u, data, now),
    topic: { ...u, offered: undefined }
  }
}

const wholeDay: Answer = (u, data, now) => {
  const day = parseIsoDate(u.when!.from), r = dayReading(data, day, now)
  const missing = missingPerson(u, data)
  const person = onlyPerson(u, data), within = offerHours(u, data, hoursPerson(u, data))
  const draft = openDraft(data)?.draft, comparing = draft?.kind === 'meeting'
  const earlier = comparing ? dayReading(data, new Date(draft.start), now) : null
  if (isoDate(day) < isoDate(now)) return pastGoodDay(u, data, now)
  let picks = person && !missing.text
    ? sharedPicks(u, data, now)
    : goodTimes(data, day, now, within).filter(w => inPart(w, u.when?.part)).slice(0, 3).map(w => pickOf(w))
  const meeting = meetingFirst(u, data, now, picks)
  if (meeting) return meeting
  const off = noWorkReply(u, data, now)
  if (off) return off
  if (!picks.length && u.when?.part) {
    const next = bestTime({ ...u, intent: 'best-time' }, data, now, '')
    return { ...next, topic: { ...next.topic, intent: 'good-time' } }
  }
  if (!picks.length) {
    const fallback = activityFallback(u, data, now)
    if (fallback) picks = [fallback]
  }
  const hasShared = picks.some(p => p.text === 'Good for both of you')
  if (!comparing && !u.when?.part && r.quality === 'slow' && !hasShared) {
    const from = new Date(Math.max(+startOfDay(now), +addDays(day, -7)))
    const span = { kind: 'days' as const, from: isoDate(from), to: isoDate(addDays(day, 14)) }
    const clean = { ...u, when: span }
    const qualities = new Map<string, boolean>()
    const notSlow = (day: Date) => {
      const date = isoDate(day)
      if (!qualities.has(date)) qualities.set(date, dayReading(data, day, now).quality !== 'slow')
      return qualities.get(date)!
    }
    picks = person && !missing.text
      ? chooseDays(sharedSearch(clean, data, now).filter(w => notSlow(w.start))).map(w => sharedPick(w))
      : ownPicks(clean, data, now).filter(p => dayReading(data, parseIsoDate(p.date), now).quality !== 'slow')
    picks = picks.slice(0, 1)
    const aim = u.purpose === 'together' ? '' : purposeOf(u, data)
    const text = picks[0] ? `It is a slow day. ${cap(bareDay(new Date(picks[0].start!), data, now))} is better${aim ? ` ${aim}` : ''}.`
      : 'It is a slow day. No other good time stands out.'
    return timeReply(u, data, now, `${text}${missing.text ? ` ${missing.text}` : ''}`, picks, goodNext(u, data, now, picks), missing.cards)
  }
  if (!picks.length) {
    picks = nextGood(u, data, now, addDays(day, 1))
    const raw = goodTimes({ ...data, meetings: [] }, day, startOfDay(day), within)
    const over = raw.length > 0 && raw.every(w => w.end <= now)
    const taken = raw.some(w => w.end > now) && !goodTimes(data, day, now, within).length
    const subject = cap(bareDay(day, data, now))
    const ending = over ? `its good hours are over` : taken ? 'your good hours are taken' : 'no hour stands out'
    const join = over ? r.quality === 'strong' ? ', but' : ', and' : taken ? ', and' : ', but'
    let text = `${subject} is a ${r.quality} day${join} ${ending}.`
    if (picks[0]) text += ` ${nextSentence(u, data, now, picks[0], true)}`
    else if (person && !missing.text) text += ' No other good time stands out.'
    if (missing.text) text += ` ${missing.text}`
    return timeReply(u, data, now, text, picks, goodNext(u, data, now, picks), missing.cards)
  }
  let text = wholeDayWords(u, data, now, r, earlier, picks[0])
  if (missing.text) text += ` ${missing.text}`
  const questions = comparing
    ? [
      { intent: 'day' as const, when: daySpan(day) },
      ...(person ? [{ intent: 'person' as const, people: [person.id], situation: 'ask' as const }] : []),
      { intent: 'agenda' as const, when: daySpan(day) }
    ]
    : goodNext(u, data, now, picks)
  return timeReply(u, data, now, text, picks, questions, missing.cards)
}

function nextGood(u: Understood, data: AppData, now: Date, from: Date): ChatPick[] {
  if (onlyPerson(u, data) && !missingPerson(u, data).text) return nextShared(u, data, now, from).slice(0, 1)
  return nextOwn(u, data, now, from).slice(0, 1)
}

function nextSentence(u: Understood, data: AppData, now: Date, pick: ChatPick, purpose = false): string {
  const aim = purpose ? purposeOf(u, data) : '', time = { start: new Date(pick.start!), end: new Date(pick.end!) }
  return `Your next good time${aim ? ` ${aim}` : ''} is ${dayAndTime(time, data, now)}.${pick.text ? ' It is good for both of you.' : ''}`
}

function alternativeWords(u: Understood, data: AppData, now: Date, start: Date, kind: string | null, better: ChatPick): string {
  const from = new Date(better.start!), time = { start: from, end: new Date(better.end!) }
  if (better.text) {
    const name = isoDate(from) === isoDate(start) ? '' : bareDay(from, data, now), subject = timeSubject(time, data, now)
    return ` ${cap(name ? `${name}${/\d/.test(name) ? ',' : ''} ${subject}` : subject)} is good for both of you.`
  }
  if (better.date !== isoDate(start)) return ` ${nextSentence(u, data, now, better)}`
  const wait = isoDate(start) === isoDate(now) && kind === 'even' && from > start
  const lead = wait ? 'If you can wait, your' : 'Your'
  return ` ${lead} best time ${dayWord(from, data, now, true, true)} is ${timeWords(time, data, now)}.`
}

function busyAlternative(u: Understood, data: AppData, now: Date, start: Date, kind: string | null, better: ChatPick): string {
  if (better.date !== isoDate(start)) {
    if (!better.text) return ` ${nextSentence(u, data, now, better, true)}`
    return alternativeWords(u, data, now, start, kind, better)
  }
  if (better.text) return alternativeWords(u, data, now, start, kind, better)
  const subject = timeSubject({ start: new Date(better.start!), end: new Date(better.end!) }, data, now)
  const asGood = kind === 'good' && better.kind === 'good' ? ', and it is just as good' : ''
  return ` ${cap(subject)} you are free${asGood}.`
}

function pastHour(u: Understood, data: AppData, now: Date): Reply {
  const missing = missingPerson(u, data)
  const picks = (onlyPerson(u, data) && !missing.text ? nextShared(u, data, now, now) : nextOwn(u, data, now, now)).slice(0, 1)
  const first = picks[0], aim = purposeOf(u, data)
  let text = 'That time is over.'
  if (first) {
    const time = { start: new Date(first.start!), end: new Date(first.end!) }
    text += ` Your next good time${aim ? ` ${aim}` : ''} is ${dayAndTime(time, data, now)}.`
  } else text += ' No other good time stands out.'
  if (missing.text) text += ` ${missing.text}`
  return timeReply(u, data, now, text, picks, undefined, missing.cards)
}

export const goodTime: Answer = (u, data, now, zone) => {
  if (u.intent === 'why') return why(u, data, now, zone)
  if (u.intent === 'other') return bestTime(u, data, now, zone)
  if (!readerOf(data, now).chart) return noBirthday(u, data, now)
  const span = u.when ?? { ...daySpan(now), at: clockOf(now) }, start = momentOf(span)
  if (!start) return wholeDay({ ...u, when: span }, data, now, zone)
  const minutes = span.minutes ?? u.minutes ?? 60, f = formatOf(data.settings)
  const missing = missingPerson(u, data), hour = hourOf(data, start, minutes, now)
  const end = hour.end
  if (end <= now) return pastHour(u, data, now)
  const busy = takenTimes(data).filter(b => b.start < end && b.end > start).sort((a, b) => +a.start - +b.start)[0]
  const freeEnd = busy ? new Date(Math.min(+end, +busy.start)) : end, freeStart = new Date(Math.max(+start, +now))
  const p = onlyPerson(u, data), own = goodTimes(data, start, now, offerHours(u, data, hoursPerson(u, data)))
  const sharedDay = p && !missing.text ? sharedChoices(sharedSearch({ ...u, when: daySpan(start) }, data, now)).filter(p => p.kind === 'good') : []
  const afterIt = addDays(startOfDay(start), 1)
  const soon = sharedDay.length || !p || missing.text ? sharedDay
    : sharedChoices(sharedSearch({ ...u, when: undefined }, data, now, afterIt, 8)).filter(p => p.kind === 'good')
  const shared = soon.length || !p || missing.text ? soon : nextShared(u, data, now, afterIt)
  const freeMinutes = (+freeEnd - +freeStart) / 60000
  const both = freeMinutes >= 30 && hour.kind !== 'careful' && exactShared(u, data, now, freeStart, freeMinutes)
  const alternative = hour.taken ? own.find(w => w.kind === hour.kind) ?? own[0] : own[0]
  const after = new Date(Math.max(+now, +afterIt))
  const better = p && !missing.text ? shared[0] : (alternative && pickOf(alternative)) ?? nextGood(u, data, now, after)[0]
  let text: string
  let picks: ChatPick[] = []
  const meetingPicks = u.when ? better ? [better] : []
    : p && !missing.text ? sharedPicks(u, data, now) : ownPicks({ ...u, when: undefined }, data, now)
  const meeting = meetingFirst(u, data, now, meetingPicks, u.when ?? span)
  if (meeting) return meeting
  const askedWindow = { start: freeStart, end: freeEnd, kind: both ? 'good' as const : hour.kind ?? 'even', level: 0 }
  const asked: ChatPick = pickOf(askedWindow, both ? 'Good for both of you' : undefined)
  if (!hour.kind) {
    const [a, b] = hourSpan(data.settings.waking)
    text = `I only look at the hours you are up, from ${f.time(atHour(start, a))} to ${f.time(atHour(start, b))}.`
  } else if (hour.taken) {
    text = `${hour.kind === 'best' || hour.kind === 'good' ? 'That is a good hour for you, but you have a meeting then' : 'You have a meeting then'}.`
    if (better) text += busyAlternative(u, data, now, start, hour.kind, better)
  } else if (both) { text = 'Yes, that is a good hour for both of you.'; picks = [asked] }
  else if (p && !missing.text) text = hour.kind === 'careful' ? 'That hour is slow for you.'
    : `It is ${hour.kind === 'best' || hour.kind === 'good' ? 'a good hour for you' : 'an ordinary hour'}.`
  else if (hour.kind === 'best') { text = `Yes, that is your best hour ${dayWord(start, data, now, true, true)}.`; picks = [asked] }
  else if (hour.kind === 'good') { text = 'Yes, that is a good hour for you.'; picks = [asked] }
  else text = hour.kind === 'careful'
    ? u.people.length || u.unknown.length ? 'That hour is slow for you.' : 'That hour is slow for you, so expect delays.'
    : 'It is an ordinary hour.'
  if (!picks.length) {
    if (better && !hour.taken) text += alternativeWords(u, data, now, start, hour.kind, better)
    if (better) picks.push(better)
    if (start > now && !hour.taken && hour.kind && hour.kind !== 'careful' && !picks.some(p => p.start === asked.start)) picks.push(asked)
  }
  picks = picks.filter(p => !p.start || !p.end || Date.parse(p.end) - Date.parse(p.start) >= 1800000)
  if (missing.text) text += ` ${missing.text}`
  const extra = !hour.kind ? [{ type: 'rows' as const, items: [{ title: 'Hours you are up', to: { sheet: 'hours' } }] }] : []
  return timeReply(u, data, now, text, picks, goodNext({ ...u, when: span }, data, now, picks, both), [...extra, ...missing.cards])
}

const hourOfDay = (day: Date) => day.getHours() + day.getMinutes() / 60

function meetingUse(u: Understood, running: boolean): string {
  const when = running ? 'now' : 'then'
  if (u.purpose === 'ask') return `Ask ${when}.`
  if (u.purpose === 'hard-talk') return `Say it ${when}.`
  if (u.purpose === 'sign') return `Sign ${when}.`
  return running ? 'Use this hour.' : 'Use that hour.'
}

function meetingAlternative(first: ChatPick | undefined, start: Date, data: AppData, now: Date): string {
  if (!first) return ''
  const next = bareDay(parseIsoDate(first.date), data, now)
  if (new Date(first.start!) < start) return ` If you do not want to wait, ${next} is good too.`
  return ` If ${bareDay(start, data, now)} is not right, ${next} is good too.`
}

/** A planned meeting at a slow or an ordinary hour: the better time may lie on the same day. */
function weakMeeting(opening: string, better: ChatPick | undefined, slow: boolean, start: Date, data: AppData, now: Date): string {
  const lead = `${opening}${slow ? ', but that hour is slow for you' : ''}.`
  if (!better) return `${lead} No better time stands out.`
  const time = { start: new Date(better.start!), end: new Date(better.end!) }, sameDay = better.date === isoDate(start)
  if (slow) return `${lead} ${cap(sameDay ? timeSubject(time, data, now) : bareDay(time.start, data, now))} is better.`
  return `${lead} Your better time is ${sameDay ? timeWords(time, data, now) : dayAndTime(time, data, now)}.`
}

export function meetingFirst(u: Understood, data: AppData, now: Date, picks: ChatPick[], span: Span | undefined = u.when): Reply | null {
  if (!onlyPerson(u, data) || u.intent === 'other') return null
  const missing = missingPerson(u, data), { start: from, end } = span ? bounds(span) : { start: now, end: addDays(now, 14) }
  const allowed = span ? new Set(daysOf(span).map(isoDate)) : undefined
  // A meeting at 3 pm is no answer to "When can I have lunch with Dana?".
  const hours = span?.at ? null : ownHours(u, data)
  const fits = (day: Date) => !hours || hourOfDay(day) >= hours[0] && hourOfDay(day) < hours[1]
  const m = planned(data, now, u.people).find(m => m.attendeeIds.length === 1 && new Date(m.start) < end && meetingEnd(m) > from
    && (!allowed || allowed.has(isoDate(new Date(m.start)))) && fits(new Date(m.start)))
  if (!m) return null
  const start = new Date(m.start), finish = new Date(+start + m.minutes * 60000)
  const kind = hourRead(data, start, finish, 'work')?.kind ?? 'even', running = start <= now
  const weak = kind !== 'best' && kind !== 'good', several = !!u.when && u.when.from !== u.when.to
  // Beside a good hour another day may stand, unless one day was named. An ordinary time is never the better one.
  const good = picks.filter(p => p.kind !== 'even' && (weak || (!u.when || several) && p.date !== isoDate(start))).slice(0, several ? 2 : 1)
  const rest = good.length || !weak || !u.when ? good : nextGood(u, data, now, new Date(Math.max(+now, +parseIsoDate(u.when.from))))
  const first = rest[0], opening = running
    ? `You are with ${nameOf(data, u.people[0])} until ${hourWord(finish, data.settings)}`
    : `You meet ${nameOf(data, u.people[0])} ${dayWord(start, data, now, true, true)} at ${hourWord(start, data.settings)}`
  const use = meetingUse(u, running), alternative = missing.text ? '' : meetingAlternative(first, start, data, now)
  const text = weak ? weakMeeting(opening, first, kind === 'careful', start, data, now)
    : `${opening}, and that is ${kind === 'best' ? 'your best hour' : 'a good hour for you'}. ${use}${alternative}`
  return timeReply(u,
    data,
    now,
    `${text}${missing.text ? ` ${missing.text}` : ''}`,
    [{ ...pickOf({ start: running ? now : start, end: finish, kind, level: 0 }), meetingId: m.id }, ...rest],
    undefined,
    missing.cards)
}
