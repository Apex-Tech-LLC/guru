import type { AppData, Meeting, Person, Role, Tier } from '../types'
import type { NatalChart } from '../engine/astro'
import { dayIndex } from '../engine/day'
import { addDays, dayName, isoDate, parseIsoDate, startOfDay } from '../engine/dates'
import { framingFor, guardText, ROLE_LABEL, withPronouns } from '../engine/framing'
import { firstName, possessive } from '../engine/names'
import { birthMonthDay, daysSinceContact, daysToBirthday, initials, isGoingCold, nextBirthdayDate, whoNeedsYou } from '../engine/people'
import { certainChart, crossAspects, personChart, personSigns, type PersonSigns } from '../engine/synastry'
import { sharedTimes, type SharedWindow } from '../engine/together'
import { dayKey, type DayKey } from '../engine/sky'
import { PAIR, TODAY_WITH, TRAITS, type PairPoint, type Situation } from '../content/people'
import { FOLLOW_UP_MESSAGES, MEETING_TOPICS, MESSAGES, OPENERS_BY_ELEMENT, PAIR_THEMES, PEOPLE_WORDS, PREP_DO, PREP_SKIP, TRAIT_TITLES, type Element } from '../content/prep'
import { pick } from '../content/pick'
import type { Line } from '../content/day'
import { dayReading, hourNow, hourRead, type HourRead } from './day'
import { workWeek } from './times'
import { cap, dayNumber, readerOf, titleOf, type Face, type HourKind, type Reader, type State } from './shared'

export interface PersonRow extends Face { sub: string; live: string; need: 'meeting' | 'follow-up' | 'birthday' | 'cold' | null; rank: number; lens: 'work' | 'personal' }
export interface FollowRow { id: string; text: string; due: string | null; late: boolean }
/** `time` is the time alone, for a list under a heading that names the day. */
export interface MeetingRow { id: string; title: string; when: string; time: string; with: string | null; faces: Face[]; start: Date; end: Date; state: State }
export interface TraitRow { id: string; title: string; text: string; term?: string }
export interface FactRow { id: string; title: string; sub: string; tier: Tier; tag: 'Confirmed' | 'Best guess' | 'Not known' }
export interface PersonReading extends Face {
  lens: 'work' | 'personal'; numeral: number | null; sub: string; born: string | null; countdown: string
  next: (MeetingRow & { until: string | null; hour: HourRead | null }) | null
  open: FollowRow[]; today: string; now: { kind: HourKind; text: string } | null
  shared: { start: Date; end: Date; key: DayKey; numeral: number; when: string; level: number; mine: number; theirs: number }[]
  rows: TraitRow[]; more: TraitRow[]; pair: { easy: TraitRow[]; hard: TraitRow[] }
  signs: { sun: string | null; moon: string | null; rising: string | null; missing: string | null }
  facts: FactRow[]; notes: { id: string; text: string; when: string }[]; keep: string | null
}
export interface PrepBlock { face: Face | null; openers: string[]; do: [string, string]; skip: [string, string]; note: { text: string; when: string } | null; open: FollowRow[] }
export interface Prep { id: string; title: string; day: string; when: string; until: string | null; state: State; hour: HourRead | null; goal: string | null; blocks: PrepBlock[] }
export interface Reach extends Face { sub: string; reason: 'birthday' | 'follow-up' | 'cold' | null; line: string; note: string | null; messages: [string, string, string] }

const ROLE_ORDER: Role[] = ['boss', 'investor', 'client', 'co-founder', 'coworker', 'report', 'partner', 'dating', 'family', 'friend', 'other']
const ELEMENTS: Element[] = ['Earth', 'Fire', 'Air', 'Water']
const SITUATIONS: Record<'work' | 'personal', Situation[]> = {
  work: ['ask', 'bad-news', 'quiet', 'cares', 'disagree', 'thanks'],
  personal: ['ask', 'disagree', 'cares', 'quiet', 'thanks', 'bad-news'],
}
const TAGS: Record<Tier, FactRow['tag']> = { verified: 'Confirmed', estimated: 'Best guess', not_public: 'Not known' }
const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
const first = (p: Person) => firstName(p.name)
const lensOf = (p: Person) => framingFor(p.role) === 'workplace' ? 'work' : 'personal'
const guarded = (p: Person, text: string) => guardText(text, framingFor(p.role))
const fillName = (text: string, name: string) => text
  .replace(/\{name\}'s|\{name\}(\.)?/g, (slot, period: string | undefined) => slot === "{name}'s" ? possessive(name) : name + (period && !name.endsWith('.') ? period : ''))
const sentence = (p: Person, template: string) => fillName(withPronouns(guarded(p, template), p.pronoun), first(p))
const stateOf = (start: Date, end: Date, now: Date): State => end <= now ? 'past' : start <= now ? 'now' : 'ahead'
const endOf = (m: Meeting) => new Date(new Date(m.start).getTime() + m.minutes * 60000)
const finished = (m: Meeting) => !!m.outcome || !!m.debriefAt
const meetings = (data: AppData) => data.meetings.filter(m => !m.cancelled).sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
const overlapsDay = (m: Meeting, day: Date) => new Date(m.start) < addDays(startOfDay(day), 1) && endOf(m) > startOfDay(day)
const namesOf = (people: Person[]) => {
  const counts = new Map<string, number>()
  for (const p of people) counts.set(normalize(first(p)), (counts.get(normalize(first(p))) ?? 0) + 1)
  return people.map(p => counts.get(normalize(first(p)))! > 1 ? p.name : first(p))
}
const spaced = (s: string) => ` ${normalize(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
const joined = (names: string[]) => names.length < 2 ? names[0] ?? null : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

function face(p: Person): Face {
  return { id: p.id, name: p.name || 'Someone', first: first(p), initials: initials(p.name),
    key: p.birth?.date ? dayKey(p.birth.date) : 'blank' }
}
function subOf(p: Person, full = false): string {
  const role = p.role === 'boss' ? 'Your boss' : ROLE_LABEL[p.role]
  const detail = full && p.title && p.org ? `${p.title} at ${p.org}` : p.title || p.org
  return `${role}${detail ? `, ${detail}` : ''}`
}
function dateWord(r: Reader, date: Date): string {
  return dayNumber(date) - dayNumber(r.now) > 6 ? r.f.day(date, { weekday: true, year: date.getFullYear() !== r.now.getFullYear() }) : cap(r.f.relative(date, r.now).replace(/^on /, ''))
}
function when(r: Reader, start: Date, end: Date): string {
  return isoDate(start) === isoDate(end) ? `${dateWord(r, start)}, ${r.f.range(start, end)}`
    : `${dateWord(r, start)}, ${r.f.time(start)} to ${dateWord(r, end).toLowerCase()}, ${r.f.time(end)}`
}
function contacted(p: Person, now: Date): string {
  const n = daysSinceContact(p, now)
  return n === null || n < 0 ? PEOPLE_WORDS.noContact : n === 0 ? PEOPLE_WORDS.todayContact : n === 1 ? PEOPLE_WORDS.yesterdayContact : `You talked ${n} days ago`
}
function birthday(p: Person, now: Date): string | null {
  const n = daysToBirthday(p, now)
  return n === null ? null : n === 0 ? 'Birthday today' : n === 1 ? 'Birthday tomorrow' : `Birthday in ${n} days`
}
function follows(p: Person, r: Reader, used?: Set<string>): FollowRow[] {
  return p.followUps.filter(f => !f.doneAt).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.createdAt.localeCompare(b.createdAt))
    .flatMap(f => {
      const text = f.text
      if (!text.trim()) return []
      used?.add(text); used?.add(text.trim())
      const late = !!f.due && f.due < isoDate(r.now)
      return [{ id: f.id, text, late, due: f.due ? `${late ? 'Was due' : 'Due'} ${r.f.relative(parseIsoDate(f.due), r.now)}` : null }]
    })
}
function notes(p: Person, r: Reader, used?: Set<string>) {
  return [...p.notes].sort((a, b) => b.at.localeCompare(a.at)).flatMap(n => {
    const text = n.text
    if (!text.trim()) return []
    used?.add(text); used?.add(text.trim())
    return [{ id: n.id, text, when: dateWord(r, new Date(n.at)) }]
  })
}
/** `with` leaves out whom the title or the page already names. */
function rowFor(m: Meeting, r: Reader, page?: Person): MeetingRow {
  const start = new Date(m.start), end = endOf(m), title = titleOf(m)
  const people = r.data.people.filter(p => m.attendeeIds.includes(p.id)).sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.name.localeCompare(b.name))
  const others = namesOf(people).filter((name, i) => people[i].id !== page?.id && !spaced(title).includes(spaced(name)))
  const day = when(r, start, end)
  return { id: m.id, title, when: day, time: isoDate(start) === isoDate(end) ? r.f.range(start, end) : day,
    with: joined(others), faces: people.map(face), start, end, state: finished(m) ? 'past' : stateOf(start, end, r.now) }
}

export function peopleRows(data: AppData, now: Date): PersonRow[] {
  const r = readerOf(data, now), active = meetings(data).filter(m => !finished(m) && endOf(m) > now)
  const rows = whoNeedsYou(data, now).map(({ person: p }) => {
    const m = active.find(m => m.attendeeIds.includes(p.id)), f = follows(p, r)[0], rawFollow = f && p.followUps.find(x => x.id === f.id)
    const b = daysToBirthday(p, now), contact = daysSinceContact(p, now)
    let rank = 6, need: PersonRow['need'] = null, live = contacted(p, now), at = ''
    if (m && overlapsDay(m, now)) { rank = 0; need = 'meeting'; live = `${titleOf(m)}, ${r.f.time(new Date(m.start))} ${r.f.relative(new Date(m.start), now)}`; at = m.start }
    else if (f && rawFollow?.due && rawFollow.due <= isoDate(now)) { rank = 1; need = 'follow-up'; live = `${f.text}, ${f.due!.charAt(0).toLowerCase()}${f.due!.slice(1)}`; at = rawFollow.due }
    else if (b !== null && b <= 14) { rank = 2; need = 'birthday'; live = birthday(p, now)!; at = isoDate(nextBirthdayDate(p, now)!) }
    else if (m) { rank = 3; need = 'meeting'; live = `${titleOf(m)} ${r.f.relative(new Date(m.start), now)}`; at = m.start }
    else if (f) { rank = 4; need = 'follow-up'; live = f.due ? `${f.text}, ${f.due.charAt(0).toLowerCase()}${f.due.slice(1)}` : f.text; at = rawFollow?.due ?? '9999' }
    else if (isGoingCold(p, now)) { rank = 5; need = 'cold'; live = `${contact} ${contact === 1 ? 'day' : 'days'} since you talked`; at = p.lastContact ?? '' }
    else if (!p.birth?.date && !p.birth?.monthDay && contact === null) live = PEOPLE_WORDS.addBirthday
    return { value: { ...face(p), sub: subOf(p), live, need, rank, lens: lensOf(p) } as PersonRow, at }
  })
  return rows.sort((a, b) => a.value.rank - b.value.rank || a.at.localeCompare(b.at) || a.value.name.localeCompare(b.value.name)).map(x => x.value)
}

export function searchPeople(data: AppData, q: string): Set<string> {
  const words = normalize(q).trim().split(/\s+/).filter(Boolean)
  return new Set(data.people.filter(p => {
    const haystack = normalize([p.name, p.org, p.title, ...p.notes.map(n => n.text)].filter(Boolean).join(' '))
    return words.every(w => haystack.includes(w))
  }).map(p => p.id))
}

function traitRows(p: Person, signs: PersonSigns, chart: NatalChart | null, r: Reader, used: Set<string>): TraitRow[] {
  const rows: TraitRow[] = []
  const add = (row: TraitRow) => {
    if (!row.text || used.has(row.text) || used.has(row.title)) return
    used.add(row.text); used.add(row.title); rows.push(row)
  }
  p.manual.forEach((text, i) => {
    if (!text.trim()) return
    const title = i === 0 ? 'You wrote' : `Your note ${i + 1}`
    rows.push({ id: `manual-${i}`, title, text }); used.add(text); used.add(text.trim()); used.add(title)
  })
  const lens = lensOf(p)
  for (const situation of SITUATIONS[lens]) {
    const body = situation === 'quiet' ? 'Moon' : situation === 'disagree' ? 'Mars' : situation === 'thanks' ? 'Venus' : situation === 'cares' ? 'Sun' : 'Mercury'
    const point = chart?.points.find(x => x.name === body), sign = point?.sign ?? signs.sun?.sign.name
    if (!sign) continue
    const fill = (s: string) => sentence(p, s)
    add({ id: situation, title: fill(TRAIT_TITLES[situation]), text: fill(TRAITS[situation][sign][lens]),
      ...(r.astro ? { term: `${point ? body : 'Sun'} in ${sign}` } : {}) })
  }
  return rows
}

function pairs(p: Person, chart: NatalChart | null, r: Reader, used: Set<string>): PersonReading['pair'] {
  const result: PersonReading['pair'] = { easy: [], hard: [] }
  if (!chart || !r.chart || !p.birth?.date || !r.data.profile.birth) return result
  const mine = certainChart(r.chart, r.data.profile.birth)
  const themes = new Set<PairPoint>()
  for (const a of crossAspects(mine, chart)) {
    const body = (['Sun', 'Moon'].includes(a.mine) ? a.theirs : a.mine) as PairPoint
    if (body === 'Ascendant' && (p.role === 'family' || p.lastContact)) continue
    const side = a.feel < 0 ? 'hard' : 'easy', copy = PAIR[body]?.[side]
    if (!copy || themes.has(body)) continue
    // Aspects arrive closest first; reserve the theme even when this side is full.
    themes.add(body)
    if (result[side].length >= 2) continue
    const text = sentence(p, copy[lensOf(p)])
    if (used.has(text)) continue
    used.add(text)
    result[side].push({ id: `${body}-${side}`, title: cap(PAIR_THEMES[body]), text,
      ...(r.astro ? { term: `Your ${a.mine} ${a.type} their ${a.theirs}` } : {}) })
  }
  return result
}

export function shared(p: Person, chart: NatalChart | null, r: Reader, from = r.now, days = 8,
  taken: { start: Date; end: Date }[] = [], count = 3, hours?: [number, number], activity = false,
  avoid?: { start: Date; end: Date }[]): PersonReading['shared'] {
  if (!chart || !r.chart || !p.birth?.date || count <= 0) return []
  const settings = r.data.settings, work = lensOf(p) === 'work'
  const me = { chart: r.chart, place: r.place }, them = { chart, place: p.lives,
    hours: work ? settings.workHours : [8, 21] as [number, number], weekdays: work ? workWeek(settings) : [0, 1, 2, 3, 4, 5, 6] }
  const opts = { tune: r.tuneFor(r.now), taken, all: count !== 3,
    ...(count === Infinity ? { lengths: [60, 50, 40, 30], avoid } : {}), localClock: !activity }
  let windows: SharedWindow[]
  if (hours) windows = sharedTimes(me, them, from, days, { ...opts, hours, weekdays: work ? workWeek(settings) : [0, 1, 2, 3, 4, 5, 6] })
  else if (work) windows = sharedTimes(me, them, from, days, { ...opts, hours: settings.workHours, weekdays: workWeek(settings) })
  else windows = [
    ...sharedTimes(me, them, from, days, { ...opts, hours: [18, 21], weekdays: settings.workdays }),
    ...sharedTimes(me, them, from, days, { ...opts, hours: [9, 21], weekdays: [0, 1, 2, 3, 4, 5, 6].filter(d => !settings.workdays.includes(d)) }),
  ]
  windows.sort((a, b) => b.level - a.level || a.start.getTime() - b.start.getTime())
  if (count === Infinity) return windows.map(w => ({ ...w, key: dayKey(w.start), numeral: w.start.getDate(), when: '' }))
  const best: SharedWindow[] = [], dates = new Set<string>()
  for (const w of windows) {
    if (dates.has(isoDate(w.start))) continue
    dates.add(isoDate(w.start)); best.push(w)
    if (best.length === count) break
  }
  for (const w of windows) {
    if (best.length >= count) break
    if (best.some(b => b.start < w.end && b.end > w.start)) continue
    best.push(w)
  }
  return best.sort((a, b) => a.start.getTime() - b.start.getTime()).map(w => ({ ...w, key: dayKey(w.start), numeral: w.start.getDate(), when: when(r, w.start, w.end) }))
}

export function personReading(data: AppData, personId: string, now: Date): PersonReading | null {
  const p = data.people.find(p => p.id === personId)
  if (!p) return null
  const r = readerOf(data, now), raw = personChart(p), chart = raw ? certainChart(raw, p.birth!) : null, signs = personSigns(p, raw)
  const used = new Set<string>(), lens = lensOf(p), open = follows(p, r, used), noteRows = notes(p, r, used)
  const traits = traitRows(p, signs, chart, r, used), pair = pairs(p, chart, r, used)
  const quality = r.chart ? dayIndex(r.chart, now, r.tuneFor(now)).quality : 'steady'
  const todayPool = TODAY_WITH[quality][lens].map(line => ({ ...line, text: sentence(p, line.text) })).filter(line => !used.has(line.text))
  const text = pick(todayPool, r.seed + 'today-with-' + p.id, dayNumber(now), { used }).text
  const m = meetings(data).find(m => !finished(m) && m.attendeeIds.includes(p.id) && endOf(m) > now), next = m ? rowFor(m, r, p) : null
  const md = birthMonthDay(p), date = p.birth?.date ? parseIsoDate(p.birth.date) : md ? new Date(2000, md.m - 1, md.d) : null
  const born = date ? `Born ${r.f.day(date, { year: !!p.birth?.date })}` : null
  const missing = !date ? sentence(p, PEOPLE_WORDS.noBirthday) : !p.birth?.date ? sentence(p, PEOPLE_WORDS.addYear) : !signs.rising ? sentence(p, PEOPLE_WORDS.addTime) : null
  const facts: FactRow[] = []
  const fact = (id: string, title: string, sub: string, tier: Tier) => facts.push({ id, title, sub, tier, tag: TAGS[tier] })
  if (date) fact('birthday', r.f.day(date, { year: !!p.birth?.date }), `Birthday${p.birthSource?.trim() ? `. ${p.birthSource}` : ''}`, p.birth?.dateTier ?? 'estimated')
  else fact('birthday', 'Birthday', PEOPLE_WORDS.dayMonth, 'not_public')
  // A page without traits already asks for the missing piece in their place. Then the row says what works without it.
  if (date && !p.birth?.date) fact('year', 'Birth year', traits.length ? missing! : PEOPLE_WORDS.noYear, 'not_public')
  if (p.birth?.date && missing) fact('time', 'Birth time', traits.length ? missing : PEOPLE_WORDS.noTime, 'not_public')
  if (p.birth?.time && signs.rising) fact('time', r.f.time(parseIsoDate(p.birth.date!, ...p.birth.time.split(':').map(Number) as [number, number])), 'Birth time', p.birth.timeTier ?? 'estimated')
  if (p.birth?.place) fact('place', p.birth.place.name, 'Birth city', p.birth.placeTier ?? 'estimated')
  for (const key of ['sun', 'moon', 'rising'] as const) if (signs[key]) fact(key, `${key === 'rising' ? 'Rising' : cap(key)} in ${signs[key]!.sign.name}`, 'From the birth details', signs[key]!.tier)
  const b = daysToBirthday(p, now), currentHour = hourNow(data, now)
  const role = p.role === 'boss' ? 'your boss' : p.role === 'report' ? 'on your team' : `${p.role === 'investor' ? 'an' : 'a'} ${ROLE_LABEL[p.role].toLowerCase()}`
  return { ...face(p), lens, numeral: date?.getDate() ?? null, sub: subOf(p, true), born,
    countdown: b !== null && b <= 30 ? birthday(p, now)! : contacted(p, now),
    next: next ? { ...next, until: r.f.countdown(next.start, now), hour: hourRead(data, next.start, next.end, lens, m!.id) } : null,
    open, today: text, now: currentHour ? { ...currentHour, text: guarded(p, currentHour.text) } : null,
    shared: shared(p, chart, r), rows: traits.slice(0, 3), more: traits.slice(3), pair,
    signs: { sun: signs.sun?.sign.name ?? null, moon: signs.moon?.sign.name ?? null, rising: signs.rising?.sign.name ?? null, missing },
    facts, notes: noteRows, keep: lens === 'work' ? sentence(p, PEOPLE_WORDS.keep.replace('{role}', () => role)) : null }
}

export function meetingRows(data: AppData, date: string, now: Date): MeetingRow[] {
  const r = readerOf(data, now)
  return meetings(data).filter(m => overlapsDay(m, parseIsoDate(date))).map(m => rowFor(m, r))
}

function topicFor(title: string) {
  const text = spaced(title)
  return MEETING_TOPICS.find(t => t.words.some(w => text.includes(spaced(w))))
}

export function prepFor(data: AppData, meetingId: string, now: Date): Prep | null {
  const m = data.meetings.find(m => m.id === meetingId && !m.cancelled)
  if (!m) return null
  const r = readerOf(data, now), row = rowFor(m, r), topic = topicFor(m.title)
  const who = row.faces.map(f => data.people.find(p => p.id === f.id)!)
  const lens = who.length && who.every(p => lensOf(p) === 'personal') ? 'personal' : 'work'
  const blocks = (who.length ? who : [null]).map((p): PrepBlock => {
    // Each chip is a separate visible reading; a large meeting must not exhaust another person's pools.
    const used = new Set<string>()
    const l = p ? lensOf(p) : lens, g = (s: string) => p ? sentence(p, s) : fillName(withPronouns(guardText(s, 'workplace')), 'you')
    const open = p ? follows(p, r, used) : [], note = p ? notes(p, r, used)[0] ?? null : null
    const signs = p ? personSigns(p) : null, element = signs?.sun?.sign.element
    const pool = (source: typeof OPENERS_BY_ELEMENT) => element ? source[element][l] : ELEMENTS.flatMap(e => source[e][l])
    const choose = (pool: Line[], name: string) => pick(pool.map(line => ({ ...line, text: g(line.text) })), r.seed + name + (p?.id ?? ''), dayNumber(row.start), { used }).text
    const openers: string[] = []
    if (topic) openers.push(choose(topic.lines.filter(x => !x.lens || x.lens === l), `topic-${topic.id}`))
    while (openers.length < 4) openers.push(choose(pool(OPENERS_BY_ELEMENT), 'prep-openers'))
    const own = p ? null : dayReading(data, row.start, now)
    return { face: p ? face(p) : null, openers,
      do: own ? [...own.do] : [choose(pool(PREP_DO), 'prep-do'), choose(pool(PREP_DO), 'prep-do')],
      skip: own ? [...own.skip] : [choose(pool(PREP_SKIP), 'prep-skip'), choose(pool(PREP_SKIP), 'prep-skip')],
      note: note ? { text: note.text, when: note.when } : null, open }
  })
  return { id: m.id, title: row.title, day: dateWord(r, row.start), when: isoDate(row.start) === isoDate(row.end) ? r.f.range(row.start, row.end) : row.when,
    until: row.state === 'past' ? null : r.f.countdown(row.start, now), state: row.state, hour: hourRead(data, row.start, row.end, lens, m.id), goal: m.goal?.trim() ? m.goal : null, blocks }
}

export function nextUp(data: AppData, now: Date): Prep | null {
  const tomorrow = addDays(startOfDay(now), 2)
  const m = meetings(data).find(m => !finished(m) && endOf(m) > now && new Date(m.start) < tomorrow)
  return m ? prepFor(data, m.id, now) : null
}
export function toDebrief(data: AppData, now: Date): MeetingRow | null {
  const m = meetings(data).filter(m => !finished(m) && endOf(m) <= now && now.getTime() - endOf(m).getTime() <= 86400000)
    .sort((a, b) => endOf(b).getTime() - endOf(a).getTime())[0]
  return m ? rowFor(m, readerOf(data, now)) : null
}

function reachReason(p: Person, now: Date): Reach['reason'] {
  return daysToBirthday(p, now) === 0 ? 'birthday' : p.followUps.some(f => !f.doneAt && f.due && f.due < isoDate(now)) ? 'follow-up' : isGoingCold(p, now) ? 'cold' : null
}
export function reachFor(data: AppData, personId: string, now: Date): Reach | null {
  const p = data.people.find(p => p.id === personId)
  if (!p) return null
  const r = readerOf(data, now), reason = reachReason(p, now), used = new Set<string>(), n = daysSinceContact(p, now)
  const task = follows(p, r).find(f => f.late)
  const due = task && parseIsoDate(p.followUps.find(f => f.id === task.id)!.due!)
  const dueWord = due && dayNumber(now) - dayNumber(due) <= 6 ? `on ${dayName(due)}` : due ? r.f.relative(due, now) : null
  const pool = reason === 'follow-up' ? FOLLOW_UP_MESSAGES[lensOf(p)] : MESSAGES[reason === 'birthday' ? 'birthday' : 'reach-out'][lensOf(p)]
  const messages = Array.from({ length: 3 }, () => sentence(p, pick(pool, r.seed + 'messages-' + p.id, dayNumber(now), { used }).text)) as Reach['messages']
  const line = reason === 'birthday' ? 'Birthday today.' : reason === 'follow-up' && task ? `“${task.text}” was due ${dueWord}.` : n !== null && n >= 0 ? `${n} ${n === 1 ? 'day' : 'days'} since you talked.` : PEOPLE_WORDS.ready
  return { ...face(p), sub: subOf(p), reason, line, note: notes(p, r)[0]?.text ?? null, messages }
}
export function someoneToReach(data: AppData, now: Date): Reach | null {
  const today = isoDate(now), planned = new Set(data.meetings.filter(m => !m.cancelled && overlapsDay(m, now)).flatMap(m => m.attendeeIds))
  const order = { birthday: 0, cold: 1 }
  // A late reminder stands in "To do today" and never makes a person somebody to reach.
  const candidates = whoNeedsYou(data, now).map(({ person: p }) => ({ p, reason: reachReason(p, now) }))
    .filter((x): x is { p: Person; reason: 'birthday' | 'cold' } => (x.reason === 'birthday' || x.reason === 'cold') && !planned.has(x.p.id) && (!x.p.lastContact || isoDate(new Date(x.p.lastContact)) !== today) && (!x.p.quietUntil || x.p.quietUntil <= today))
    .sort((a, b) => order[a.reason] - order[b.reason] || (a.reason === 'cold' ? (a.p.lastContact ?? '').localeCompare(b.p.lastContact ?? '') : a.p.name.localeCompare(b.p.name)))
  return candidates[0] ? reachFor(data, candidates[0].p.id, now) : null
}
