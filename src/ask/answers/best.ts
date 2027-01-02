import type { AppData, ChatCard, ChatPick } from '../../types'
import { addDays, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { formatOf } from '../../lib/format'
import { dayReading, hoursOf } from '../../reading/day'
import { sharedSearch, sharedChoices, nextShared, goodForBoth, ownPicks, nextOwn, remaining, offeredGood, chooseDays, sharedPick } from './choices'
import { cap, dayNumber, readerOf } from '../../reading/shared'
import { goodTimes, rankedDays, workWeek, ordinaryPart } from '../../reading/times'
import { spanWords } from '../phrase'
import type { Answer, Reply, Understood } from '../types'
import { nextQuestions, type Question } from '../wording'
import { bareDay, dayAndTime, daysOf, daySpan, dayWord, inPart, noBirthday, timeSubject, timeWords } from './days'
import { why } from './why'
export { titleFor, purposeOf, pickOf, missingPerson, birthRow } from './shared'
import { titleFor, purposeOf, pickOf, missingPerson, onlyPerson, ownHours, offerHours, isWork, nameOf } from './shared'
export function timeReply(u: Understood,
  data: AppData,
  now: Date,
  text: string,
  picks: ChatPick[],
  questions?: Question[],
  extras: ChatCard[] = []): Reply {
  const title = titleFor(u, data)
  const card: ChatCard = {
    type: 'dates',
    ...(u.purpose ? { purpose: u.purpose } : {}),
    ...(onlyPerson(u, data) ? { personId: u.people[0] } : {}),
    ...(title ? { title } : {}),
    picks
  }
  const offered = picks.flatMap(p => p.start && p.end
    ? [{ at: p.start, minutes: (Date.parse(p.end) - Date.parse(p.start)) / 60000, ...(p.meetingId ? { meetingId: p.meetingId } : {}) }]
    : [{ at: p.date, minutes: 1440 }])
  const all = [...offered, ...(u.intent === 'other' ? u.offered ?? [] : [])], next = u.unknown.length
    ? [
      { intent: 'agenda' as const, when: daySpan(now) },
      { intent: 'day' as const, when: picks[0] ? daySpan(parseIsoDate(picks[0].date)) : daySpan(addDays(now, 1)) },
      { intent: 'help' as const, topic: 'add-person' }
    ]
    : questions ?? timeNext(u, data, now, picks)
  const safeNext = picks.length ? next : next.filter(q => q.intent !== 'save' && q.intent !== 'other')
  return {
    text,
    cards: [...(picks.length ? [card] : []), ...extras],
    replies: nextQuestions(safeNext, u, data, now),
    topic: {
      ...u,
      offered: undefined,
      intent: u.intent === 'other' ? 'best-time' : u.intent,
      ...(u.intent === 'other' && u.when ? { when: { ...u.when, at: undefined, minutes: undefined } } : {}),
      ...(all.length ? { offered: all } : {})
    }
  }
}

export { personQuestion, timeNext } from './shared'
import { timeNext } from './shared'

/** The shared times to choose from. Without a time asked about, a good one of the second week counts more than an ordinary one of the first. */
export function sharedPicks(u: Understood, data: AppData, now: Date): ChatPick[] {
  const picks = sharedChoices(sharedSearch(u, data, now))
  if (u.when || picks[0]?.kind === 'good') return picks
  const later = nextShared(u, data, now, now)
  return later.length ? later : picks
}

export { ownPicks, nextOwn } from './choices'
export { meetingFirst } from './good'
import { meetingFirst } from './good'

function another(u: Understood, data: AppData, now: Date): Reply {
  const old = u.offered ?? [], single = u.when?.from === u.when?.to, asked = u.when && { ...u.when, at: undefined, minutes: undefined }
  const onItsDays = (o: { at: string }) => !!asked && isoDate(new Date(o.at)) >= asked.from && isoDate(new Date(o.at)) <= asked.to
  const inside = (o: { at: string }) => onItsDays(o) && inPart({ start: new Date(o.at) }, asked?.part)
  const goodInSpan = old[0] && inside(old[0]) ? old.filter(o => inside(o) && offeredGood(u, data, now, o.at, o.minutes)) : []
  let picks = goodInSpan.length ? remaining(u, data, now, asked) : []
  let prefix = ''
  if (!picks.length && asked && goodInSpan.length && !(u.unit === 'day' && single)) {
    prefix = `${goodInSpan.length === 1 ? 'That was the only good one' : 'Those were all the good ones'} ${spanWords(asked, data, now)}. `
  }
  // After a part of a day the rest of that day comes before the days that follow.
  if (!picks.length && asked?.part && old[0] && onItsDays(old[0]) && u.unit !== 'day') picks = remaining(u, data, now, { ...asked, part: undefined })
  if (!picks.length) {
    const latest = old.length ? new Date(Math.max(...old.map(o => +new Date(o.at)))) : u.when ? parseIsoDate(u.when.to) : now
    const after = new Date(Math.max(+startOfDay(now), +addDays(startOfDay(latest), 1)))
    const span = { kind: 'days' as const, from: isoDate(after), to: isoDate(addDays(after, 13)) }
    picks = remaining(u, data, now, span)
    // Moving on uses the first day, with its strongest time; later days never jump ahead.
    const day = picks.map(p => p.date).sort()[0]
    picks = picks.filter(p => p.date === day)
  }
  const first = picks[0]
  if (!first) return timeReply(u, data, now, 'No other good time stands out.', [])
  const time = { start: new Date(first.start!), end: new Date(first.end!) }
  const text = `${prefix}Then ${bareDay(time.start, data, now)}, ${timeSubject(time, data, now)}.${first.text ? ' It is good for both of you.' : ''}`
  return timeReply(u, data, now, text, [first])
}

const worst: Answer = (u, data, now) => {
  const span = u.when ?? daySpan(now), dates = daysOf(span)
  if (u.unit === 'day') {
    const allowed = new Set(dates.map(isoDate)), rows = rankedDays(data,
      { purpose: u.purpose, personId: onlyPerson(u, data)?.id, from: dates[0], days: dayNumber(dates.at(-1)!) - dayNumber(dates[0]) + 1 },
      now).filter(d => allowed.has(d.date))
    const slow = [...rows].sort((a, b) => a.fit - b.fit || a.date.localeCompare(b.date))[0], best = rows.find(d => d.time)
    if (!slow || !best) return timeReply(u, data, now, 'No day stands out in that time.', [])
    const aim = purposeOf(u, data), slowDay = cap(bareDay(slow.day, data, now)), bestDay = cap(bareDay(best.day, data, now))
    const text = `${slowDay} is your slowest day${aim ? ` ${aim}` : ''} ${spanWords(span, data, now)}. ${bestDay} is the best one.`
    return timeReply(u, data, now, text, [pickOf(best.time!)])
  }
  const windows = dates.flatMap(day => hoursOf(data, day, now).windows).filter(w => w.kind === 'careful' && w.end > now
    && inPart(w, span.part)).sort((a, b) => a.level - b.level || +a.start - +b.start)
  let w = windows[0]
  let prefix = ''
  let single = span.from === span.to
  if (!w && !u.when) {
    prefix = 'No slow hour is left today. '
    for (let i = 1; i <= 14 && !w; i++) {
      w = hoursOf(data, addDays(now, i), now).windows.filter(w => w.kind === 'careful').sort((a, b) => a.level - b.level)[0]
    }
  }
  const day = w?.start ?? dates[0], when = single ? dayWord(day, data, now, true, true) : spanWords(span, data, now)
  const location = !single && w && w.start > now ? ` ${dayWord(w.start, data, now, true, true)},` : '', text = w
    ? `${prefix}Your slowest hour ${when} is${location} ${timeWords(w, data, now)}.${prefix ? '' : ` ${w.title}`}`
    : `No slow hour is left ${when}.`
  return timeReply(u,
    data,
    now,
    text,
    (prefix ? w ? [w] : [] : windows.slice(0, 3)).map(w => pickOf(w)),
    [
      { intent: 'best-time', when: daySpan(day) },
      { intent: 'day', when: daySpan(addDays(now, 1)) },
      { intent: 'agenda', when: daySpan(day) }
    ])
}

export function noWorkReply(u: Understood, data: AppData, now: Date): Reply | null {
  if (!u.when || u.when.to < isoDate(now) || u.when.at || !u.people.some(id => data.people.some(p => p.id === id && isWork(p)))) return null
  const workdays = daysOf(u.when).filter(day => workWeek(data.settings).includes(day.getDay()))
  if (workdays.some(day => isoDate(day) >= isoDate(now))) return null
  const single = u.when.from === u.when.to, when = spanWords(u.when, data, now)
  const fixed = data.settings.workdays.length > 0
  const only = onlyPerson(u, data), who = only ? nameOf(data, only.id) : 'They'
  const prefix = workdays.length ? `No workday is left ${when}.`
    : !fixed ? `${who} may be off ${when}.`
      : single ? `${cap(bareDay(parseIsoDate(u.when.from), data, now))} is not one of your workdays.`
        : `You have no workdays ${when}.`
  const from = new Date(Math.max(+now, +addDays(parseIsoDate(u.when.to), 1))), missing = missingPerson(u, data)
  let picks = only && !missing.text ? nextShared(u, data, now, from) : nextOwn(u, data, now, from)
  if (single && u.intent === 'good-time') picks = picks.slice(0, 1)
  const sentence = picks.length ? bestSentence({ ...u, when: undefined, unit: undefined }, data, now, picks, `${prefix} `)
    : `${prefix} No other good time stands out.`
  return timeReply(u, data, now, `${sentence}${missing.text ? ` ${missing.text}` : ''}`, picks, undefined, missing.cards)
}

export function activityFallback(u: Understood, data: AppData, now: Date): ChatPick | null {
  if (onlyPerson(u, data) && !missingPerson(u, data).text || !u.when || u.when.from !== u.when.to) return null
  const hours = ownHours(u, data) && offerHours(u, data)
  if (!hours) return null
  const time = ordinaryPart(data, parseIsoDate(u.when.from), now, hours)
  return time ? pickOf(time) : null
}

export function ordinaryWords(u: Understood, data: AppData, now: Date, first: ChatPick, named = true): string {
  const day = new Date(first.start!), end = new Date(first.end!), hours = offerHours(u, data)!
  const startHour = day.getHours() + day.getMinutes() / 60, endHour = end.getHours() + end.getMinutes() / 60
  const all = startHour === hours[0] && endHour === hours[1] || +day === +now && endHour === hours[1]
  const when = named ? ` ${spanWords(u.when!, data, now)}` : ''
  const aim = !u.people.length && !u.unknown.length ? ' for it' : ''
  const lead = `No hour stands out${aim}${when}`
  if (!all) return `${lead}, but ${timeSubject({ start: day, end }, data, now)} is the best of it.`
  const range = +day === +now ? `until ${formatOf(data.settings).time(end)}` : timeWords({ start: day, end }, data, now)
  return `${lead}. Any time ${range} is fine.`
}

function noTimePrefix(u: Understood, data: AppData, now: Date, day: Date, over: boolean): string {
  if (over) return 'That time is over. '
  if (!u.when || u.when.from !== u.when.to) {
    return `No day ${u.when ? spanWords(u.when, data, now) : 'ahead'} stands out. `
  }
  if (ownHours(u, data)) {
    const raw = goodTimes({ ...data, meetings: [] }, day, startOfDay(day), offerHours(u, data))
    if (raw.length && raw.every(w => w.end <= now)) {
      const quality = dayReading(data, day, now).quality
      return `${cap(bareDay(day, data, now))} is a ${quality} day${quality === 'strong' ? ', but' : ', and'} its good hours are over. `
    }
  }
  if (isoDate(day) === isoDate(now)) return 'No good hour is left today. '
  const person = data.people.find(p => p.id === u.people[0]), within = offerHours(u, data, person)
  const raw = goodTimes({ ...data, meetings: [] }, day, startOfDay(day), within)
  if (raw.length && !goodTimes(data, day, now, within).length) {
    return `Your good hours ${dayWord(day, data, now, true, true)} are taken. `
  }
  return u.when.part ? `Nothing stands out ${spanWords(u.when, data, now)}. `
    : `${cap(bareDay(day, data, now))} is a ${dayReading(data, day, now).quality} day, but no hour stands out. `
}

function bestSentence(u: Understood, data: AppData, now: Date, picks: ChatPick[], prefix: string, earlierShared = false): string {
  const first = picks[0], day = new Date(first.start!)
  const time = { start: day, end: new Date(first.end!) }, purpose = purposeOf(u, data), range = timeWords(time, data, now)
  const aim = purpose ? ` ${purpose}` : '', single = !!u.when && u.when.from === u.when.to
  const named = single && u.when?.part && !prefix ? spanWords(u.when, data, now) : dayWord(day, data, now, true, true)
  if (first.kind === 'even' && onlyPerson(u, data)) {
    const when = u.when ? spanWords(u.when, data, now) : 'ahead', where = single ? '' : `${bareDay(day, data, now)} `
    return `No hour ${when} stands out for both of you, but ${where}${timeSubject(time, data, now)} is the best of it.`
  }
  if (u.unit === 'day' && !prefix) {
    const name = bareDay(day, data, now)
    const inSpan = u.when && (!/\d/.test(name) || u.when.kind === 'month' && u.when.from.slice(0, 7) === isoDate(now).slice(0, 7))
    return `${cap(name)} is your best day${aim}${inSpan ? ` ${spanWords(u.when!, data, now)}` : ''}. Your best time is ${range}.`
  }
  const ranked = !u.people.length && !!u.purpose && ['sign', 'launch', 'travel', 'start', 'first-meeting'].includes(u.purpose)
  const earlier = earlierShared || picks.some(p => p.start && p.start < first.start!)
  let quality = u.when || earlier || ranked ? 'best' : 'next good'
  // "Nothing stands out tomorrow afternoon." goes on with the rest of that day, or with the next good day.
  const inside = prefix.startsWith('Nothing') && !!u.when && first.date >= u.when.from && first.date <= u.when.to
  if (prefix && !inside) quality = 'next good'
  const namedDay = single && (!prefix || inside), before = namedDay ? ` ${named}` : ''
  const after = namedDay ? range : dayAndTime(time, data, now)
  return `${prefix}Your ${quality} time${aim}${before} is ${after}.${first.text ? ' It is good for both of you.' : ''}`
}

export const bestTime: Answer = (u, data, now, zone) => {
  if (u.intent === 'why') return why(u, data, now, zone)
  if (!readerOf(data, now).chart) return noBirthday(u, data, now)
  if (u.intent === 'other') return another(u, data, now)
  if (u.pick === 'worst') return worst(u, data, now, zone)
  const missing = missingPerson(u, data), p = onlyPerson(u, data)
  const matches = p && !missing.text && u.unit !== 'day' ? sharedSearch(u, data, now) : []
  let picks = p && !missing.text && u.unit !== 'day' ? sharedPicks(u, data, now) : ownPicks(u, data, now)
  const meeting = meetingFirst(u, data, now, picks)
  if (meeting) return meeting
  const off = noWorkReply(u, data, now)
  if (off) return off
  if (!titleFor(u, data) && u.when && u.when.from === u.when.to) {
    const day = parseIsoDate(u.when.from), w = hoursOf(data, day, now).windows.filter(w => w.kind !== 'careful' && w.end > now
      && inPart(w, u.when?.part)).sort((a, b) => b.level - a.level)[0]
    if (w) {
      const reply = timeReply(u,
        data,
        now,
        `Your best time ${spanWords(u.when, data, now)} is ${timeWords(w, data, now)}, for ${w.title.replace(/\.$/, '')}.`,
        [pickOf(w)])
      reply.cards = []
      return reply
    }
  }
  let prefix = ''
  if (!picks.length) {
    const fallback = activityFallback(u, data, now)
    if (fallback) {
      const text = `${ordinaryWords(u, data, now, fallback)}${missing.text ? ` ${missing.text}` : ''}`
      return timeReply(u, data, now, text, [fallback], undefined, missing.cards)
    }
    const original = u.when, day = original ? parseIsoDate(original.to) : now
    if (original?.part) {
      const whole = { ...u, when: { ...original, part: undefined } }
      picks = p && !missing.text ? chooseDays(sharedSearch(whole, data, now)).map(w => sharedPick(w)) : ownPicks(whole, data, now)
      prefix = `Nothing stands out ${spanWords(original, data, now)}. `
    }
    if (!picks.length) {
      const over = original && addDays(startOfDay(day), 1) <= now
      const next = over ? now : addDays(startOfDay(new Date(Math.max(+now, +day))), 1)
      prefix = noTimePrefix(u, data, now, day, !!over)
      picks = p && !missing.text ? nextShared(u, data, now, next) : nextOwn(u, data, now, next)
    }
  }
  const first = picks[0]
  if (!first) return timeReply(u,
    data,
    now,
    p && !missing.text ? `${prefix}No other good time stands out.` : `${prefix}No good time stands out.`,
    [],
    undefined,
    missing.cards)
  const day = new Date(first.start!)
  let text = bestSentence(u, data, now, picks, prefix, matches.some(w => goodForBoth(w) && isoDate(w.start) < first.date))
  if (missing.text) text += ` ${missing.text}`
  const bySharedTimes = p && !missing.text && u.unit !== 'day'
  if (!prefix && !bySharedTimes && u.when && u.when.from !== u.when.to
    && picks.every(p => dayReading(data, parseIsoDate(p.date), now).quality === 'slow')) {
    const forWhat = purposeOf(u, data).replace(/^to (\w+)(.*)$/,
      (_, verb: string, rest: string) => `for ${verb === 'finish' ? 'finishing' : `${verb}ing`}${rest}`)
    const named = cap(bareDay(day, data, now))
    text = `No day ${spanWords(u.when, data, now)} stands out${forWhat ? ` ${forWhat}` : ''}. ${named} is the best of it.`
    if (missing.text) text += ` ${missing.text}`
  }
  return timeReply(u, data, now, text, picks, undefined, missing.cards)
}
