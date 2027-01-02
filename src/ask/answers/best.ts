import type { AppData, ChatCard, ChatPick, Person } from '../../types'
import { addDays, isoDate, parseIsoDate, startOfDay } from '../../engine/dates'
import { framingFor } from '../../engine/framing'
import { possessive } from '../../engine/names'
import { certainChart, personChart } from '../../engine/synastry'
import { formatOf } from '../../lib/format'
import { dayReading, hoursOf, hourRead } from '../../reading/day'
import { shared } from '../../reading/people'
import { datePicks } from '../../reading/plan'
import { cap, dayNumber, readerOf } from '../../reading/shared'
import { listOf } from '../../screens/me/say'
import { goodTimes, hoursFor, rankedDays, takenTimes, type Time } from '../../reading/times'
import { hourWord, spanWords } from '../phrase'
import type { Answer, Reply, Span, Understood } from '../types'
import { nextQuestions, purposeWords, type Question } from '../wording'
import { addRow, nameOf } from './who'
import { bareDay, daysOf, daySpan, dayWord, inPart, noBirthday, timeWords } from './days'
import { bounds, meetingEnd, planned } from './agenda'
import { why } from './why'

const PURPOSE_TITLES = { ask: 'Ask for something', 'hard-talk': 'Have a hard talk', 'first-meeting': 'Meet someone new', sign: 'Sign something', launch: 'Launch something', travel: 'Travel', together: 'Time together', start: 'Start something', finish: 'Finish something' }
export function titleFor(u: Understood, data: AppData): string | undefined {
  const p = u.people.length === 1 ? data.people.find(p => p.id === u.people[0]) : undefined
  if (u.purpose === 'hard-talk' && u.people.length + u.unknown.length) return `Talk with ${listOf([...u.people.map(id => nameOf(data, id)), ...u.unknown])}`
  if (u.text?.trim()) return /^sign$/i.test(u.text.trim()) ? 'Sign something' : cap(u.text.trim())
  return p ? `${framingFor(p.role) === 'workplace' ? 'Talk' : 'Time'} with ${nameOf(data, p.id)}` : u.purpose ? PURPOSE_TITLES[u.purpose] : undefined
}
export function purposeOf(u: Understood, data: AppData): string {
  const name = u.people.length === 1 ? nameOf(data, u.people[0]) : undefined
  return u.purpose ? u.purpose === 'together' && !name ? '' : purposeWords(u.purpose, u.purpose === 'sign' || u.purpose === 'launch' || u.purpose === 'travel' ? undefined : name) : name && !u.text ? `with ${name}` : ''
}
export const pickOf = (w: Time, text?: string): ChatPick => ({ date: isoDate(w.start), start: w.start.toISOString(), end: w.end.toISOString(), kind: w.kind, ...(text ? { text } : {}) })
export function missingPerson(u: Understood, data: AppData): { text: string; cards: ChatCard[] } {
  if (u.people.length > 1) return { text: 'I can only match one person at a time, so these are your own good hours.', cards: [] }
  const p = data.people.find(p => p.id === u.people[0]), name = p ? nameOf(data, p.id) : u.unknown[0]
  if (!name) return { text: '', cards: [] }
  if (!p) return { text: `I used only your hours, because ${name} is not in People yet.`, cards: [addRow(name)] }
  if (personChart(p)) return { text: '', cards: [] }
  const year = !!p.birth?.monthDay
  return { text: `I used only your hours, because ${possessive(name)} ${year ? 'birth year' : 'birthday'} is missing.`, cards: [birthRow(p, year)] }
}
export const birthRow = (p: Person, year = false): ChatCard => ({ type: 'rows', items: [{ icon: 'people', title: year ? 'Add the birth year' : 'Add the birthday', to: { sheet: 'person', id: p.id, values: { field: year ? 'year' : 'birthday' } } }] })
export function timeReply(u: Understood, data: AppData, now: Date, text: string, picks: ChatPick[], questions?: Question[], extras: ChatCard[] = []): Reply {
  const title = titleFor(u, data), card: ChatCard = { type: 'dates', ...(u.purpose ? { purpose: u.purpose } : {}), ...(u.people.length === 1 ? { personId: u.people[0] } : {}), ...(title ? { title } : {}), picks }
  const offered = picks.flatMap(p => p.start && p.end ? [{ at: p.start, minutes: (Date.parse(p.end) - Date.parse(p.start)) / 60000, ...(p.meetingId ? { meetingId: p.meetingId } : {}) }] : [{ at: p.date, minutes: 1440 }])
  const all = [...offered, ...(u.intent === 'other' ? u.offered ?? [] : [])]
  const next = u.unknown.length ? [{ intent: 'agenda' as const, when: daySpan(now) }, { intent: 'day' as const, when: picks[0] ? daySpan(parseIsoDate(picks[0].date)) : daySpan(addDays(now, 1)) }, { intent: 'help' as const, topic: 'add-person' }] : questions ?? timeNext(u, data, now, picks)
  const safeNext = picks.length ? next : next.filter(q => q.intent !== 'save' && q.intent !== 'other')
  return { text, cards: [...(picks.length ? [card] : []), ...extras], replies: nextQuestions(safeNext, u, data, now), topic: { ...u, offered: undefined, intent: u.intent === 'other' ? 'best-time' : u.intent, ...(u.intent === 'other' && u.when ? { when: { ...u.when, at: undefined, minutes: undefined } } : {}), ...(all.length ? { offered: all } : {}) } }
}
export function personQuestion(u: Understood, data: AppData, now: Date): Question {
  const id = u.people[0], p = data.people.find(p => p.id === id), meeting = framingFor(p?.role) === 'workplace' && data.meetings.some(m => !m.cancelled && new Date(m.start) >= now && m.attendeeIds.length === 1 && m.attendeeIds.includes(id))
  return u.purpose === 'hard-talk' && !meeting ? { intent: 'person', people: [id], situation: 'bad-news' } : u.purpose === 'together' && p?.role === 'family' ? { intent: 'open', people: [id] } : meeting ? { intent: 'prep', people: [id] } : { intent: 'person', people: [id], situation: 'ask' }
}
export function timeNext(u: Understood, data: AppData, now: Date, picks: ChatPick[]): Question[] {
  const first = picks[0], day = first ? parseIsoDate(first.date) : now, title = titleFor(u, data), named = !!u.when && u.when.from === u.when.to
  if (!first) return [{ intent: 'agenda', when: u.when }, ...(u.people.length === 1 ? [personQuestion(u, data, now)] : []), { intent: 'day', when: daySpan(addDays(now, 1)) }, { intent: 'help' }]
  const days = u.unit === 'day' || u.of !== 'good-time' && !!u.purpose && ['sign', 'launch', 'travel', 'start', 'first-meeting'].includes(u.purpose) && !u.people.length
  const more: Question = { intent: 'other', of: 'best-time', ...(days ? { unit: 'day' } : {}) }, save: Question = { intent: 'save', of: 'best-time' }
  if (!title) return [{ intent: 'why', of: 'best-time', again: true }, { intent: 'best-time', when: daySpan(addDays(day, 1)) }, { intent: 'agenda', when: daySpan(day) }]
  if (first?.meetingId) return [personQuestion(u, data, now), { intent: 'person', people: u.people, situation: 'disagree' }, more]
  if (first?.kind === 'even' && u.people.length === 1) return [{ ...more, unit: 'day' }, personQuestion(u, data, now), { intent: 'day', when: daySpan(day) }]
  if (u.people.length === 1 && personChart(data.people.find(p => p.id === u.people[0])!)) return [save, personQuestion(u, data, now), more]
  return [save, more, u.people.length === 1 ? { intent: 'open', people: u.people } : days ? { intent: 'day', when: daySpan(day), again: true } : { intent: named ? 'day' : 'agenda', when: daySpan(day) }]
}
export function sharedPicks(u: Understood, data: AppData, now: Date, from?: Date, days?: number, chronological = false): ChatPick[] {
  const p = u.people.length === 1 && data.people.find(p => p.id === u.people[0]), raw = p && personChart(p)
  if (!p || !raw) return []
  const start = from ?? (u.when ? new Date(Math.max(+now, +startOfDay(parseIsoDate(u.when.from)))) : now)
  const n = days ?? (u.when ? dayNumber(parseIsoDate(u.when.to)) - dayNumber(start) + 1 : 8)
  const windows = shared(p, certainChart(raw, p.birth!), readerOf(data, now), start, n, takenTimes(data))
    .filter(w => (!u.when || daysOf(u.when).some(day => isoDate(day) === isoDate(w.start))) && inPart(w, u.when?.part))
  const good = windows.filter(w => w.mine >= 50 && w.theirs >= 50), top = Math.max(...good.map(w => w.level))
  const first = good.filter(w => chronological || w.level >= top - 5).sort((a, b) => +a.start - +b.start)[0]
  if (first) {
    const dates = new Set<string>()
    return [first, ...good.filter(w => w !== first).sort((a, b) => +a.start - +b.start)].filter(w => { const date = isoDate(w.start); if (dates.has(date)) return false; dates.add(date); return true }).slice(0, 3).map(w => pickOf({ ...w, kind: 'good' }, 'Good for both of you'))
  }
  const fallback = windows.sort((a, b) => b.level - a.level || +a.start - +b.start)[0]
  return fallback ? [pickOf({ ...fallback, kind: 'even' })] : []
}
export function ownPicks(u: Understood, data: AppData, now: Date): ChatPick[] {
  if (u.when && u.when.to < isoDate(now)) return []
  const p = u.people.length === 1 ? data.people.find(p => p.id === u.people[0]) : undefined, within = hoursFor(data, u.purpose, p)
  const first = u.when ? new Date(Math.max(+startOfDay(now), +bounds(u.when).start)) : startOfDay(now)
  const count = u.when ? dayNumber(parseIsoDate(u.when.to)) - dayNumber(first) + 1 : 14
  if (u.when && u.when.from === u.when.to && u.unit !== 'day') return goodTimes(data, first, now, within).filter(w => inPart(w, u.when?.part)).slice(0, 3).map(w => pickOf(w))
  const ranked = !!u.when || u.unit === 'day' || !!u.purpose && ['sign', 'launch', 'travel', 'start', 'first-meeting'].includes(u.purpose)
  if (ranked) {
    const rows = count <= 7 || u.when?.kind === 'weekend' ? rankedDays(data, { purpose: u.purpose, personId: p?.id, from: first, days: count }, now)
      .map(d => ({ date: d.date, fit: d.fit, window: d.time, quality: d.index.quality })) : datePicks(data, { purpose: u.purpose, personId: p?.id, days: count, from: first }, now)
        .map(d => ({ ...d, quality: dayReading(data, parseIsoDate(d.date), now).quality }))
    const allowed = u.when ? new Set(daysOf(u.when).map(isoDate)) : undefined
    const candidates = rows.filter(d => !allowed || allowed.has(d.date))
    const useful = candidates.filter(d => d.window && (d.quality !== 'slow' || !candidates.some(d => d.quality && d.quality !== 'slow'))).slice(0, 3)
    return useful.map(d => pickOf({ ...d.window!, level: d.fit, kind: hoursOf(data, parseIsoDate(d.date), now).windows.find(w => w.start <= d.window!.start && w.end >= d.window!.end)?.kind ?? 'good' }))
  }
  const picks: ChatPick[] = []
  for (let i = 0; i < count && picks.length < 3; i++) { const day = addDays(first, i); if (p && framingFor(p.role) === 'workplace' && !data.settings.workdays.includes(day.getDay())) continue; const w = goodTimes(data, day, now, within)[0]; if (w) picks.push(pickOf(w)) }
  return picks
}
export function nextOwn(u: Understood, data: AppData, now: Date, from: Date): ChatPick[] {
  const p = u.people.length === 1 ? data.people.find(p => p.id === u.people[0]) : undefined
  for (let i = 0; i < 14; i++) {
    const day = addDays(startOfDay(from), i)
    if (p && framingFor(p.role) === 'workplace' && !data.settings.workdays.includes(day.getDay())) continue
    const time = goodTimes(data, day, now, hoursFor(data, u.purpose, p))[0]
    if (time) return [pickOf(time)]
  }
  return []
}
export function meetingFirst(u: Understood, data: AppData, now: Date, picks: ChatPick[], span: Span | undefined = u.when): Reply | null {
  if (u.people.length !== 1 || u.intent === 'other') return null
  const missing = missingPerson(u, data)
  const { start: from, end } = span ? bounds(span) : { start: now, end: addDays(now, 14) }
  const allowed = span ? new Set(daysOf(span).map(isoDate)) : undefined
  const m = planned(data, now, u.people).find(m => m.attendeeIds.length === 1 && new Date(m.start) < end && meetingEnd(m) > from && (!allowed || allowed.has(isoDate(new Date(m.start)))))
  if (!m) return null
  const start = new Date(m.start), finish = new Date(+start + m.minutes * 60000), kind = hourRead(data, start, finish, 'work')?.kind ?? 'even', named = bareDay(start, data, now), f = formatOf(data.settings)
  const running = start <= now
  const rest = picks.filter(p => p.date !== isoDate(start) && (!u.when || daysOf(u.when).some(day => isoDate(day) === p.date))).slice(0, u.when && u.when.from !== u.when.to ? 2 : 1), first = rest[0], opening = running ? `You are with ${nameOf(data, u.people[0])} until ${hourWord(finish, data.settings)}` : `You meet ${nameOf(data, u.people[0])} ${dayWord(start, data, now)} at ${hourWord(start, data.settings)}`
  const use = u.purpose === 'ask' ? `Ask ${running ? 'now' : 'then'}.` : u.purpose === 'hard-talk' ? `Say it ${running ? 'now' : 'then'}.` : u.purpose === 'sign' ? `Sign ${running ? 'now' : 'then'}.` : running ? 'Use this hour.' : 'Use that hour.'
  const alternative = first && !missing.text ? new Date(first.start!) < start ? ` If you do not want to wait, ${bareDay(parseIsoDate(first.date), data, now)} is good too.` : ` If ${named} is not right, ${bareDay(parseIsoDate(first.date), data, now)} is next.` : ''
  const text = kind === 'best' || kind === 'good' ? `${opening}, and that is ${kind === 'best' ? 'your best hour' : 'a good hour for you'}. ${use}${alternative}`
    : `${opening}${kind === 'careful' ? ', but that hour is slow for you' : ''}.${first ? ` ${kind === 'careful' ? cap(bareDay(parseIsoDate(first.date), data, now)) + ' is better' : `Your better time is ${dayWord(parseIsoDate(first.date), data, now)} from ${f.range(new Date(first.start!), new Date(first.end!))}`}.` : ''}`
  return timeReply(u, data, now, `${text}${missing.text ? ` ${missing.text}` : ''}`, [{ ...pickOf({ start: running ? now : start, end: finish, kind, level: 0 }), meetingId: m.id }, ...rest], undefined, missing.cards)
}
function another(u: Understood, data: AppData, now: Date): Reply {
  const old = u.offered ?? [], named = !!u.when && u.when.from === u.when.to, clean = { ...u, intent: 'best-time' as const, when: u.when ? { ...u.when, at: undefined, minutes: undefined } : undefined }
  const exclude = (p: ChatPick) => !old.some(o => u.unit === 'day' ? isoDate(new Date(o.at)) === p.date : o.at === p.start || o.meetingId && o.meetingId === p.meetingId)
  const broad = clean.when && clean.when.from !== clean.when.to
  let picks = (u.people.length === 1 && !missingPerson(u, data).text && u.unit !== 'day' ? sharedPicks(clean, data, now) : broad ? rankedDays(data, { purpose: u.purpose, personId: u.people[0], from: parseIsoDate(clean.when!.from), days: dayNumber(parseIsoDate(clean.when!.to)) - dayNumber(parseIsoDate(clean.when!.from)) + 1 }, now).filter(d => daysOf(clean.when!).some(day => isoDate(day) === d.date)).flatMap(d => d.time ? [pickOf(d.time)] : []) : ownPicks(clean, data, now)).filter(exclude)
  if (!named && !u.when && old.length) {
    const from = addDays(startOfDay(new Date(Math.max(...old.map(o => +new Date(o.at))))), 1)
    picks = (u.people.length === 1 && !missingPerson(u, data).text ? sharedPicks({ ...clean, when: undefined }, data, now, from, 8) : []).filter(exclude)
  }
  let prefix = ''
  if (!picks.length && u.when && !named) return timeReply(u, data, now, 'No other good time stands out in that time.', [])
  if (!picks.length) {
    const last = named ? parseIsoDate(u.when!.to) : old.length ? new Date(Math.max(...old.map(o => +new Date(o.at)))) : now, from = addDays(startOfDay(last), 1)
    const next = { ...clean, when: { kind: 'days' as const, from: isoDate(from), to: isoDate(addDays(from, 7)) } }
    picks = (u.people.length === 1 && !missingPerson(u, data).text && u.unit !== 'day' ? sharedPicks(next, data, now) : named || !u.when ? nextOwn(clean, data, now, from) : ownPicks(next, data, now)).filter(exclude)
    if (named) prefix = `${old.length > 1 ? 'Those were all the good ones' : 'That was the only good one'} ${dayWord(last, data, now)}. `
  }
  const p = picks[0]
  if (!p) return timeReply(u, data, now, 'No other good time stands out in that time.', [])
  const text = `${prefix}Then ${bareDay(new Date(p.start!), data, now)}, from ${formatOf(data.settings).range(new Date(p.start!), new Date(p.end!))}.${p.text ? ' It is good for both of you.' : ''}`
  return timeReply(u, data, now, text, [p])
}
const worst: Answer = (u, data, now) => {
  const span = u.when ?? daySpan(now), dates = daysOf(span)
  if (u.unit === 'day') {
    const allowed = new Set(dates.map(isoDate))
    const rows = rankedDays(data, { purpose: u.purpose, personId: u.people[0], from: dates[0], days: dayNumber(dates.at(-1)!) - dayNumber(dates[0]) + 1 }, now).filter(d => allowed.has(d.date))
    const slow = [...rows].sort((a, b) => a.fit - b.fit || a.date.localeCompare(b.date))[0], best = rows.find(d => d.time)
    if (!slow || !best) return timeReply(u, data, now, 'No day stands out in that time.', [])
    const aim = purposeOf(u, data), text = `${cap(bareDay(slow.day, data, now))} is your slowest day${aim ? ` ${aim}` : ''} ${spanWords(span, data, now)}. ${cap(bareDay(best.day, data, now))} is the best one.`
    return timeReply(u, data, now, text, [pickOf(best.time!)])
  }
  const windows = dates.flatMap(day => hoursOf(data, day, now).windows).filter(w => w.kind === 'careful' && w.end > now && inPart(w, span.part)).sort((a, b) => a.level - b.level || +a.start - +b.start)
  let w = windows[0], prefix = '', single = span.from === span.to
  if (!w && !u.when) {
    prefix = 'No slow hour is left today. '
    for (let i = 1; i <= 14 && !w; i++) w = hoursOf(data, addDays(now, i), now).windows.filter(w => w.kind === 'careful').sort((a, b) => a.level - b.level)[0]
  }
  const day = w?.start ?? dates[0], when = single ? dayWord(day, data, now) : spanWords(span, data, now)
  const location = !single && w ? ` ${dayWord(w.start, data, now)},` : ''
  const text = w ? `${prefix}Your slowest hour ${when} is${location} ${timeWords(w, data, now)}.${prefix ? '' : ` ${w.title}`}` : `No slow hour is left ${when}.`
  return timeReply(u, data, now, text, (prefix ? w ? [w] : [] : windows.slice(0, 3)).map(w => pickOf(w)), [{ intent: 'best-time', when: daySpan(day) }, { intent: 'day', when: daySpan(addDays(now, 1)) }, { intent: 'agenda', when: daySpan(day) }])
}
export const bestTime: Answer = (u, data, now, zone) => {
  if (u.intent === 'why') return why(u, data, now, zone)
  if (!readerOf(data, now).chart) return noBirthday(u, data, now)
  if (u.intent === 'other') return another(u, data, now)
  if (u.pick === 'worst') return worst(u, data, now, zone)
  const missing = missingPerson(u, data), p = u.people.length === 1 ? data.people.find(p => p.id === u.people[0]) : undefined
  let picks = p && !missing.text && u.unit !== 'day' ? sharedPicks(u, data, now) : ownPicks(u, data, now)
  const meeting = meetingFirst(u, data, now, picks)
  if (meeting) return meeting
  if (!titleFor(u, data) && u.when && u.when.from === u.when.to) {
    const day = parseIsoDate(u.when.from), w = hoursOf(data, day, now).windows.filter(w => w.kind !== 'careful' && w.end > now && inPart(w, u.when?.part)).sort((a, b) => b.level - a.level)[0]
    if (w) { const reply = timeReply(u, data, now, `Your best time ${spanWords(u.when, data, now)} is ${timeWords(w, data, now)}, for ${w.title.replace(/\.$/, '')}.`, [pickOf(w)]); reply.cards = []; return reply }
  }
  const purpose = purposeOf(u, data), aim = purpose ? ` ${purpose}` : '', single = !!u.when && u.when.from === u.when.to
  let prefix = ''
  if (!picks.length) {
    const original = u.when, day = original ? parseIsoDate(original.to) : now
    if (original?.part) { const whole = { ...u, when: { ...original, part: undefined } }; picks = p && !missing.text ? sharedPicks(whole, data, now) : ownPicks(whole, data, now); prefix = `Nothing stands out ${spanWords(original, data, now)}. ` }
    if (!picks.length) {
      const over = original && addDays(startOfDay(day), 1) <= now, next = over ? now : addDays(startOfDay(new Date(Math.max(+now, +day))), 1)
      prefix = over ? 'That time is over. ' : single && isoDate(day) === isoDate(now) ? 'No good hour is left today. ' : single ? `Your good hours ${dayWord(day, data, now)} are taken. ` : `No day ${original ? spanWords(original, data, now) : 'ahead'} stands out. `
      picks = p && !missing.text ? sharedPicks({ ...u, when: undefined }, data, now, next, 8) : nextOwn(u, data, now, next)
    }
  }
  const first = picks[0]
  if (!first) return timeReply(u, data, now, p && !missing.text ? 'No free time stands out for both of you in that time.' : `${prefix}No good time stands out.`, [], undefined, missing.cards)
  const day = new Date(first.start!), range = timeWords({ start: day, end: new Date(first.end!) }, data, now), named = single && u.when?.part && !prefix ? spanWords(u.when, data, now) : dayWord(day, data, now), best = u.when || picks.some(p => p.start && p.start < first.start!) || !u.people.length && !!u.purpose && ['sign', 'launch', 'travel', 'start', 'first-meeting'].includes(u.purpose) ? 'best' : 'next good'
  let text = first.kind === 'even' && p ? `No hour ${u.when ? spanWords(u.when, data, now) : 'ahead'} stands out for both of you, but ${range} is the best of it.`
    : u.unit === 'day' ? `${cap(bareDay(day, data, now))} is your best day${aim}${u.when && (!/\d/.test(bareDay(day, data, now)) || u.when.kind === 'month' && u.when.from.slice(0, 7) === isoDate(now).slice(0, 7)) ? ` ${spanWords(u.when, data, now)}` : ''}. Your best time is ${range}.`
    : `${prefix}Your ${prefix && !prefix.startsWith('Nothing') ? 'next good' : best} time${aim}${single && (!prefix || prefix.startsWith('Nothing')) ? ` ${named}` : ''} is${single && (!prefix || prefix.startsWith('Nothing')) ? '' : ` ${named}${!u.people.length && (!u.when || !single) && /\d/.test(named) ? ',' : ''}`} ${range}.${first.text ? ' It is good for both of you.' : ''}`
  if (missing.text) text += ` ${missing.text}`
  if (u.when && u.when.from !== u.when.to && picks.every(p => dayReading(data, parseIsoDate(p.date), now).quality === 'slow')) {
    const forWhat = purposeOf(u, data).replace(/^to (\w+)(.*)$/, (_, verb: string, rest: string) => `for ${verb === 'finish' ? 'finishing' : `${verb}ing`}${rest}`)
    text = `No day ${spanWords(u.when, data, now)} stands out${forWhat ? ` ${forWhat}` : ''}. ${cap(bareDay(day, data, now))} is the best of it.${missing.text ? ` ${missing.text}` : ''}`
  }
  return timeReply(u, data, now, text, picks, undefined, missing.cards)
}
