import { toTT, type CelestialBody } from 'celestine'
import { findEclipses, findLunarPhases, findSeasons, findStations, type EclipseEvent } from 'celestine/events'
import type { AppData, Horizon, Person } from '../types'
import { CYCLES } from '../content/cycles'
import { CHAPTERS, MILESTONES } from '../content/milestones'
import { HOLIDAYS, TURNING, YEAR, type TurningKind } from '../content/turning'
import { WHY_DATE, WHY_DAY } from '../content/why'
import { pick } from '../content/pick'
import { almanac } from '../engine/almanac'
import { ASPECTS, jdFromDate, separation } from '../engine/astro'
import { cycles, type Cycle } from '../engine/cycles'
import { dayIndex } from '../engine/day'
import { addDays, ageOn, dayName, isoDate, monthName, parseIsoDate, startOfDay } from '../engine/dates'
import { findDates, type Purpose, type DateReason } from '../engine/finddate'
import { framingFor, guardText } from '../engine/framing'
import { goalProgress } from '../engine/goals'
import { keepBetween, nextKeep } from '../engine/keep'
import { milestones } from '../engine/milestones'
import { firstName, possessive } from '../engine/names'
import { daysToBirthday } from '../engine/people'
import { certainChart, personChart } from '../engine/synastry'
import { dayKey, moonPhase, type DayKey } from '../engine/sky'
import { dayReading, type WindowRow } from './day'
import { atHour, cap, dayNumber, kindOf, levelOf, readerOf, sumsOf, titleOf, type Level, type Quality, type Reader, type State } from './shared'
import { goodTimes, hoursFor, workWeek } from './times'

export interface Mark { id: string; kind: 'meeting' | 'birthday' | 'follow-up' | 'date'; text: string; personId: string | null }
export interface PlanDay {
  date: string; key: DayKey; numeral: number; weekday: string; title: string; lunar: string | null
  quality: Quality | null; kind: string | null; score: number | null; level: Level | null; line: string
  best: WindowRow | null; marks: Mark[]; when: 'past' | 'today' | 'ahead'
}
export interface MonthDay { date: string; numeral: number; lunar: string | null; level: Level | null; quality: Quality | null; marks: Mark[]; when: 'past' | 'today' | 'ahead'; label: string }
export interface Turning { id: string; kind: 'moon' | 'check' | 'eclipse' | 'peak' | 'season' | 'lunar' | 'date'; at: Date; date: string; key: DayKey; numeral: number; title: string; text: string; sky: string | null; term?: string }
export interface CycleRow { id: string; title: string; text: string; tone: 'open' | 'test'; state: State; start: Date; end: Date; peaks: Date[]; curve: { t: number; v: number }[]; when: string; term?: string }
export interface MilestoneRow { id: string; title: string; text: string; state: State; when: string; age: number; peak: Date; term?: string }
export interface DateRow { id: string; kind: 'birthday' | 'date'; date: string; key: DayKey; numeral: number; title: string; sub: string; personId: string | null }
export interface GoalRow { id: string; title: string; done: boolean; times: { done: number; of: number; text: string } | null }
export interface PickRow { date: string; key: DayKey; numeral: number; title: string; sub: string; text: string; window: { start: Date; end: Date; when: string } | null; fit: number }

const whenOf = (day: Date, now: Date): PlanDay['when'] => isoDate(day) < isoDate(now) ? 'past' : isoDate(day) === isoDate(now) ? 'today' : 'ahead'
const lunarSmall = (day: Date) => { const l = almanac(day).lunar; return `${l.day === 1 ? `1/${l.month}` : l.day}${l.leap ? ' nhuận' : ''}` }

function marksOf(data: AppData, day: Date, r: Reader): Mark[] {
  const date = isoDate(day)
  return [
    ...data.meetings.filter(m => !m.cancelled && isoDate(new Date(m.start)) === date).sort((a, b) => Date.parse(a.start) - Date.parse(b.start)).map((m): Mark => {
      return { id: m.id, kind: 'meeting', text: `${titleOf(m)}, ${r.f.time(new Date(m.start))}`, personId: null }
    }),
    ...data.people.filter(p => daysToBirthday(p, day) === 0).map((p): Mark => ({ id: `birthday-${p.id}`, kind: 'birthday', text: `${possessive(firstName(p.name))} birthday`, personId: p.id })),
    ...[{ owner: null, list: data.reminders }, ...data.people.map(p => ({ owner: p, list: p.followUps }))].flatMap(({ owner, list }) => list.filter(f => !f.doneAt && f.due === date).map((f): Mark => ({
      id: f.id, kind: 'follow-up', personId: owner?.id ?? null,
      text: [f.text, owner && firstName(owner.name), f.at && r.f.time(parseIsoDate(date, ...f.at.split(':').map(Number) as [number, number]))].filter(Boolean).join(', '),
    }))),
    ...keepBetween(data.dates, startOfDay(day), atHour(day, 24)).filter(k => k.date === date).map((k): Mark => {
      const kept = data.dates.find(d => d.id === k.id)!, person = data.people.find(p => p.id === kept.personId)
      return { id: k.id, kind: 'date', text: kept.title, personId: person?.id ?? null }
    }),
  ]
}

export function planDay(data: AppData, day: Date, now: Date): PlanDay {
  const r = dayReading(data, day, now), reader = readerOf(data, now)
  return { date: r.date, key: r.key, numeral: r.numeral, weekday: r.weekday,
    title: isoDate(day) === isoDate(now) ? 'Today' : r.weekday, lunar: data.settings.lunar ? lunarSmall(day) : null,
    quality: r.quality, kind: r.kind, score: r.score, level: r.level, line: r.line,
    best: r.windows.find(w => w.kind === 'best') ?? null, marks: marksOf(data, day, reader), when: whenOf(day, now) }
}

const list = (items: string[]) => items.length < 2 ? items[0] : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven']
export function weekReading(data: AppData, from: Date, now: Date): { title: string; days: PlanDay[]; line: string } {
  const r = readerOf(data, now), days = Array.from({ length: 7 }, (_, i) => planDay(data, addDays(from, i), now))
  // Once a week has begun, its sentence speaks only of the days that are left.
  const today = days.findIndex(d => d.when === 'today'), begun = today > 0, left = begun ? days.slice(today) : days
  const strong = left.filter(d => d.quality === 'strong'), week = begun ? ' left this week' : today === 0 ? ' this week' : ''
  const say = (d: PlanDay) => d.when === 'today' ? 'today' : d.weekday
  let line = 'Add your birthday to see which days are strong.'
  if (r.chart) {
    if (strong.length) line = `${NUM[strong.length]} strong ${strong.length === 1 ? 'day' : 'days'}${week}: ${list(strong.map(say))}.`
    else if (left.length === 1) line = 'Today is the last day of this week.'
    else {
      const top = say([...left].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0])
      line = `No strong day${week}. ${begun ? `The best is ${top}` : `${cap(top)} is the best of it`}.`
    }
  }
  const to = addDays(from, 6), sameMonth = from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear()
  const title = sameMonth ? r.f.dayFirst ? `${from.getDate()} to ${to.getDate()} ${monthName(from.getMonth())}` : `${monthName(from.getMonth())} ${from.getDate()} to ${to.getDate()}`
    : `${r.f.day(from, { year: from.getFullYear() !== to.getFullYear() })} to ${r.f.day(to, { year: from.getFullYear() !== to.getFullYear() })}`
  return { title, days, line }
}

const fromJd = (jd: number) => new Date((jd - 2440587.5) * 86400000)
const skyCache = new Map<string, { moons: ReturnType<typeof findLunarPhases>; stations: ReturnType<typeof findStations>; eclipses: EclipseEvent[]; seasons: ReturnType<typeof findSeasons> }>()
function skyBetween(from: Date, to: Date) {
  const key = `${from.getTime()}/${to.getTime()}`
  let events = skyCache.get(key)
  if (!events) {
    const a = toTT(jdFromDate(from)), b = toTT(jdFromDate(to))
    events = { moons: findLunarPhases(a, b, { phases: ['new-moon', 'full-moon'] }), stations: findStations('Mercury' as CelestialBody, a, b + 40),
      // Nobody notices a penumbral one, so it stays a plain full moon.
      eclipses: findEclipses(a, b).filter(e => e.type !== 'penumbral'), seasons: findSeasons(a, b) }
    skyCache.set(key, events)
    if (skyCache.size > 16) skyCache.delete(skyCache.keys().next().value!)
  }
  return events
}

function turningRow(at: Date, row: Omit<Turning, 'at' | 'date' | 'key' | 'numeral'>): Turning {
  return { ...row, at, date: isoDate(at), key: dayKey(at), numeral: at.getDate() }
}

function eclipseRow(r: Reader, event: EclipseEvent, used = new Set<string>()): Turning {
  const at = fromJd(event.jdUT), key = event.kind === 'solar' ? 'sun-eclipse' : 'moon-eclipse', copy = TURNING[key]
  return turningRow(at, { id: `${key}-${isoDate(at)}`, kind: 'eclipse', title: copy.title,
    text: pick(copy.lines, r.seed + key, Math.floor(dayNumber(at) / 29), { used }).text,
    sky: event.kind === 'solar' ? 'Solar eclipse' : 'Lunar eclipse', ...(r.astro ? { term: `${cap(event.type)} ${event.kind} eclipse` } : {}) })
}

function turnings(r: Reader, from: Date, to: Date): Turning[] {
  const events = skyBetween(from, to), used = new Set<string>(), candidates: { rank: number; weight?: number; row: Turning }[] = []
  const add = (at: Date, key: TurningKind, kind: Turning['kind'], rank: number, sky: string | null, until?: string) => {
    const copy = TURNING[key], text = pick(copy.lines, r.seed + key, Math.floor(dayNumber(at) / 29), { used }).text.replaceAll('{until}', until ?? r.f.day(at))
    candidates.push({ rank, row: turningRow(at, { id: `${key}-${isoDate(at)}`, kind, title: copy.title, text, sky }) })
  }
  for (let i = 0; i < events.stations.length; i++) {
    const event = events.stations[i], at = fromJd(event.jdUT)
    if (at > to) continue
    add(at, event.type === 'retrograde' ? 'check-start' : 'check-end', 'check', 1, r.astro ? `Mercury ${event.type}` : null,
      events.stations[i + 1] ? r.f.day(fromJd(events.stations[i + 1].jdUT)) : undefined)
  }
  for (const event of events.eclipses) candidates.push({ rank: 2, row: eclipseRow(r, event, used) })
  for (const event of events.moons) {
    const at = fromJd(event.jdUT)
    if (events.eclipses.some(e => isoDate(fromJd(e.jdUT)) === isoDate(at))) continue
    const key = event.phase === 'new-moon' ? 'new-moon' : 'full-moon'
    add(at, key, 'moon', 4, key === 'new-moon' ? 'New moon' : 'Full moon')
  }
  if (r.chart) for (const cycle of cycles(r.chart, from, to)) {
    const copy = CYCLES[cycle.body][cycle.point][cycle.tone]
    for (const peak of cycle.peaks.filter(p => p >= from && p <= to)) candidates.push({ rank: 3, weight: cycle.weight, row: turningRow(peak, {
      id: `${cycle.id}-${isoDate(peak)}`, kind: 'peak', title: copy.title, text: copy.text, sky: null,
      ...(r.astro ? { term: `${cycle.body} ${cycle.aspect} ${cycle.point}` } : {}),
    }) })
  }
  for (const kept of keepBetween(r.data.dates, from, to)) {
    const date = r.data.dates.find(d => d.id === kept.id)!, at = parseIsoDate(kept.date)
    candidates.push({ rank: 0, row: turningRow(at, { id: `${date.id}-${kept.date}`, kind: 'date', title: date.title,
      text: date.calendar === 'lunar' ? `${r.f.day(at)}, ${almanac(at).label}.` : `${r.f.day(at)}.`, sky: null }) })
  }
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const lunar = almanac(day).lunar
    if (r.data.settings.lunar && !lunar.leap) for (const holiday of HOLIDAYS.filter(h => h.month === lunar.month && h.day === lunar.day))
      candidates.push({ rank: 5, row: turningRow(atHour(day, 12), { id: `holiday-${holiday.month}-${holiday.day}-${isoDate(day)}`, kind: 'lunar', title: holiday.title, text: holiday.text, sky: null }) })
  }
  if (r.astro) for (const event of events.seasons) add(fromJd(event.jdUT), 'season', 'season', 6, cap(event.type.replaceAll('-', ' ')))
  for (const phase of ['new-moon', 'full-moon']) {
    const moons = candidates.map(c => c.row).filter(row => row.kind === 'moon' && row.id.startsWith(phase))
    if (moons.length > 1) for (const moon of moons) moon.title = `${moon.title}, ${r.f.day(moon.at)}`
  }
  const seen = new Set<string>()
  return candidates.sort((a, b) => a.rank - b.rank || (b.weight ?? 0) - (a.weight ?? 0) || a.row.at.getTime() - b.row.at.getTime())
    .filter(({ row }) => { if (row.kind !== 'date' && (seen.has(row.title) || seen.has(row.text))) return false; seen.add(row.title); seen.add(row.text); return true })
    .slice(0, 6).map(c => c.row).sort((a, b) => a.at.getTime() - b.at.getTime())
}

export function monthReading(data: AppData, year: number, month0: number, now: Date): { title: string; blanks: number; weekdays: string[]; days: MonthDay[]; turning: Turning[] } {
  const r = readerOf(data, now), from = new Date(year, month0, 1), count = new Date(year, month0 + 1, 0).getDate()
  const days = Array.from({ length: count }, (_, i): MonthDay => {
    const day = addDays(from, i), ix = r.chart ? dayIndex(r.chart, day, r.tuneFor(day)) : null, marks = marksOf(data, day, r)
    return { date: isoDate(day), numeral: day.getDate(), lunar: data.settings.lunar ? lunarSmall(day) : null,
      quality: ix?.quality ?? null, level: ix ? levelOf(ix) : null, marks, when: whenOf(day, now),
      label: [r.f.day(day, { weekday: true }), ix ? kindOf(ix.quality) : null, ...marks.map(m => m.text)].filter(Boolean).join('. ') }
  })
  return { title: `${monthName(from.getMonth())} ${from.getFullYear()}`, blanks: (from.getDay() - r.f.weekStart + 7) % 7,
    weekdays: Array.from({ length: 7 }, (_, i) => dayName(new Date(2027, 0, 3 + r.f.weekStart + i), true)), days,
    turning: turnings(r, from, new Date(year, month0 + 1, 0, 23, 59, 59, 999)) }
}

function cycleRow(r: Reader, c: Cycle): CycleRow {
  const copy = CYCLES[c.body][c.point][c.tone], today = isoDate(r.now)
  const state: State = isoDate(c.end) < today ? 'past' : isoDate(c.start) <= today ? 'now' : 'ahead'
  const near = c.peaks.find(p => isoDate(p) >= today) ?? c.peaks.at(-1)!
  const date = (d: Date) => r.f.day(d, { year: d.getFullYear() !== r.now.getFullYear() })
  const when = state === 'now' ? `Until ${date(c.end)}, strongest around ${date(near)}` : state === 'ahead'
    ? `From ${monthName(c.start.getMonth())}${c.start.getFullYear() !== r.now.getFullYear() ? ` ${c.start.getFullYear()}` : ''}, strongest around ${date(near)}` : `Ended ${date(c.end)}`
  return { id: c.id, ...copy, tone: c.tone, state, start: c.start, end: c.end, peaks: c.peaks, curve: c.curve, when,
    ...(r.astro ? { term: `${c.body} ${c.aspect} ${c.point}` } : {}) }
}

export function yearReading(data: AppData, year: number, now: Date): { line: string; weeks: { from: string; level: number }[]; running: CycleRow[]; coming: CycleRow[]; eclipses: Turning[] } | null {
  const r = readerOf(data, now)
  if (!r.chart) return null
  const from = new Date(year, 0, 1), to = new Date(year, 11, 31, 23, 59, 59, 999)
  const all = cycles(r.chart, from, to).filter(c => isoDate(c.end) >= isoDate(now)).sort((a, b) => b.weight - a.weight)
  const seen = new Set<string>(), rows = all.map(c => cycleRow(r, c)).filter(row => {
    if (seen.has(row.title) || seen.has(row.text)) return false; seen.add(row.title); seen.add(row.text); return true
  }).slice(0, 7)
  const running = rows.filter(c => c.state === 'now').sort((a, b) => a.end.getTime() - b.end.getTime())
  const coming = rows.filter(c => c.state === 'ahead').sort((a, b) => a.start.getTime() - b.start.getTime())
  const month = year === now.getFullYear() ? now.getMonth() : 0
  const opening = rows.find(c => c.tone === 'open' && c.end.getFullYear() === year && c.end.getMonth() > month)
  const testing = rows.find(c => c.tone === 'test' && c.start.getFullYear() === year && c.start.getMonth() > Math.max(month, opening?.end.getMonth() ?? -1))
  const tone = opening && testing ? 'mixed' : opening ? 'open' : testing ? 'test' : 'quiet'
  const line = pick(YEAR[tone], r.seed + 'year', year).text.replaceAll('{until}', opening ? monthName(opening.end.getMonth()) : monthName(to.getMonth()))
    .replaceAll('{from}', testing ? monthName(testing.start.getMonth()) : monthName(from.getMonth()))
  const days = dayNumber(new Date(year + 1, 0, 1)) - dayNumber(from), weeks: { from: string; level: number }[] = []
  for (let i = 0; i < days; i += 7) {
    let sum = 0, count = 0
    for (let j = i; j < Math.min(i + 7, days); j++) { const day = addDays(from, j); sum += dayIndex(r.chart, day, r.tuneFor(day)).score; count++ }
    weeks.push({ from: isoDate(addDays(from, i)), level: sum / count })
  }
  const smooth = weeks.map((w, i) => {
    let sum = 0, weight = 0
    for (let offset = -2; offset <= 2; offset++) if (weeks[i + offset]) { const g = Math.exp(-offset * offset / 2.4); sum += weeks[i + offset].level * g; weight += g }
    return { from: w.from, level: sum / weight }
  })
  const eclipseUsed = new Set<string>()
  const eclipses = skyBetween(from, to).eclipses.filter(e => r.chart!.points.some(p =>
    (r.chart!.hasTime || !['Ascendant', 'Midheaven'].includes(p.name)) && ASPECTS.some(a => Math.abs(separation(e.kind === 'solar' ? e.sunLongitude : e.moonLongitude, p.lon) - a.angle) <= 3)))
    .map(e => eclipseRow(r, e, eclipseUsed))
  const repeated = new Set(eclipses.filter(e => eclipses.filter(other => other.title === e.title).length > 1).map(e => e.title))
  for (const eclipse of eclipses) if (repeated.has(eclipse.title))
    eclipse.title = `${eclipse.title}, ${r.f.day(eclipse.at)}`
  return { line, weeks: smooth, running, coming, eclipses }
}

export function lifeReading(data: AppData, now: Date): { age: number; chapter: { from: number; to: number; title: string; text: string; question: string }; milestones: MilestoneRow[] } | null {
  const r = readerOf(data, now), birth = data.profile.birth?.date
  if (!r.chart || !birth) return null
  const age = ageOn(birth, now), i = Math.max(0, Math.min(CHAPTERS.length - 1, Math.floor(age / 7))), all = milestones(r.chart, birth, now)
  const upcoming = new Set<string>()
  const next = all.filter(m => { if (m.state !== 'ahead' || upcoming.has(m.kind)) return false; upcoming.add(m.kind); return true }).slice(0, 4)
  const selected = [...all.filter(m => m.state === 'past').slice(-2), ...all.filter(m => m.state === 'now'), ...next]
  const above = new Set<string>()
  return { age, chapter: { from: i * 7, to: i * 7 + 6, ...CHAPTERS[i] }, milestones: selected.map(m => {
    const again = m.state !== 'past' && above.has(m.kind)
    if (m.state !== 'ahead') above.add(m.kind)
    return {
    id: m.id, title: `${MILESTONES[m.kind].title}${again ? ', again' : ''}`, text: MILESTONES[m.kind][m.state], state: m.state, age: m.age, peak: m.peak,
    when: m.state === 'past' ? `${m.peak.getFullYear()}, when you were ${m.age}` : m.state === 'now' ? `Until ${monthName(m.end.getMonth())} ${m.end.getFullYear()}` : `${m.peak.getFullYear()}, when you are ${m.age}`,
    ...(r.astro ? { term: cap(m.kind.replaceAll('-', ' ')) } : {}),
  } }) }
}

export function datesAhead(data: AppData, now: Date, days = 14): DateRow[] {
  const r = readerOf(data, now), from = startOfDay(now), end = addDays(from, Math.max(0, days - 1)), rows: DateRow[] = []
  const sub = (day: Date) => { const relative = r.f.relative(day, now); return relative.startsWith('on ') && dayNumber(day) - dayNumber(now) > 6 ? r.f.day(day) : cap(relative) }
  for (const p of data.people) {
    const n = daysToBirthday(p, now)
    if (n === null || n >= days) continue
    const day = addDays(from, n)
    rows.push({ id: `birthday-${p.id}`, kind: 'birthday', date: isoDate(day), key: dayKey(day), numeral: day.getDate(), title: `${possessive(firstName(p.name))} birthday`, sub: sub(day), personId: p.id })
  }
  for (const kept of data.dates) {
    const date = nextKeep(kept, from)
    if (!date || date > isoDate(end) || days <= 0) continue
    const day = parseIsoDate(date), person = data.people.find(p => p.id === kept.personId)
    rows.push({ id: kept.id, kind: 'date', date, key: dayKey(day), numeral: day.getDate(), title: kept.title,
      sub: kept.calendar === 'lunar' ? `${r.f.day(day)}, ${almanac(day).label}` : sub(day), personId: person?.id ?? null })
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
}

export function goalRows(data: AppData, horizon: Horizon, now: Date): GoalRow[] {
  const r = readerOf(data, now)
  return data.goals.filter(g => g.horizon === horizon && g.status !== 'archived').map(g => {
    const p = goalProgress(g, now, r.f.weekStart)
    return { id: g.id, title: g.title, done: g.status === 'done' || p.done,
      times: g.perWeek ? { done: p.count, of: p.target, text: `${p.count}\u00a0of\u00a0${p.target} ${p.target === 1 ? 'time' : 'times'}` } : null }
  }).sort((a, b) => Number(a.done) - Number(b.done))
}

function reasonText(reason: DateReason, day: Date, quality: Quality, person: Person | undefined): string | null {
  const side = reason.value >= 0 ? 'up' : 'down'
  if (Object.hasOwn(WHY_DAY, reason.body)) return WHY_DAY[reason.body as keyof typeof WHY_DAY][side]
  if (reason.body === 'Day') return WHY_DATE.Day[quality]
  if (reason.body === 'Phase') return WHY_DATE.Phase[moonPhase(atHour(day, 12)).waxing ? 'growing' : 'shrinking']
  if (reason.body === 'Person' && person) {
    const template = WHY_DATE.Person[side === 'up' && quality === 'strong' ? 'both' : side]
    return guardText(template, framingFor(person.role)).replaceAll('{name}', () => firstName(person.name))
  }
  if (reason.body === 'Check') return WHY_DATE.Check.down
  return null
}

export function datePicks(data: AppData,
  ask: { purpose?: Purpose; personId?: string; days: number; from?: Date; hours?: [number, number]; work?: boolean }, now: Date): PickRow[] {
  const r = readerOf(data, now)
  if (!r.chart) return []
  const candidate = data.people.find(p => p.id === ask.personId), raw = candidate && personChart(candidate), other = raw ? certainChart(raw, candidate!.birth!) : null
  const person = candidate, work = ask.work || person && framingFor(person.role) === 'workplace', s = data.settings
  const times = new Map<string, ReturnType<typeof goodTimes>>()
  const timesFor = (day: Date) => {
    const date = isoDate(day), saved = times.get(date)
    if (saved) return saved
    const personal: [number, number] = s.workdays.includes(day.getDay()) ? [18, 21] : [9, 21]
    const windows = goodTimes(data, day, now, ask.hours ?? (person && !work ? personal : hoursFor(data, ask.purpose, person)))
    times.set(date, windows)
    return windows
  }
  const picks = findDates({ chart: r.chart, place: r.place, purpose: ask.purpose, from: ask.from ?? now, days: ask.days,
    hours: s.waking, workHours: s.workHours, workdays: s.workdays, person: other ? { chart: other, place: person?.lives } : undefined,
    weekdays: work ? workWeek(s) : undefined, within: ask.hours ?? (work ? s.workHours : person ? [18, 21] : undefined),
    tune: r.tuneFor(addDays(now, 2)), count: 3, windows: false,
    ...(ask.hours ? { available: (day: Date) => timesFor(day).length > 0 } : {}) })
  const used = new Set<string>(), usedSentences = new Set<string>()
  return picks.map(p => {
    const day = parseIsoDate(p.date), reasons = [...p.reasons]
    if (p.retrograde && ask.purpose && ['sign', 'launch', 'travel'].includes(ask.purpose)) reasons.push({ body: 'Check', value: -1 })
    const further = sumsOf(p.index.parts, WHY_DAY).filter(([, value]) => value > 0).map(([body, value]) => ({ body, value }))
    const seen = new Set<string>()
    const sentences = [...reasons, ...further, { body: 'Day', value: p.index.score - 50 }].flatMap(reason => {
      const text = reasonText(reason, day, p.index.quality, person)
      if (!text || seen.has(text)) return []
      seen.add(text)
      return [{ text, helping: reason.body === 'Day' ? p.index.quality === 'strong' : reason.value > 0 }]
    })
    const options: { text: string; rows: typeof sentences; fresh: number; reused: number; priority: number }[] = []
    const offer = (rows: typeof sentences, priority: number) => {
      rows = [...rows].sort((a, b) => Number(b.helping) - Number(a.helping))
      const [a, b] = rows
      const text = !b ? `${a.text}.` : a.helping && !b.helping ? `${a.text}, though ${b.text.charAt(0).toLowerCase() + b.text.slice(1)}.` : `${a.text}. ${b.text}.`
      const fresh = rows.filter(row => !usedSentences.has(row.text)).length
      if (!used.has(text)) options.push({ text, rows, fresh, reused: rows.length - fresh, priority })
    }
    for (let i = 0; i < sentences.length; i++) {
      for (let j = i + 1; j < sentences.length; j++) offer([sentences[i], sentences[j]], i * sentences.length + j)
      offer([sentences[i]], i * sentences.length + sentences.length)
    }
    options.sort((a, b) => b.fresh - a.fresh || a.reused - b.reused || a.priority - b.priority)
    const choice = options[0]
    // Identical evidence may have no third arrangement; a real date keeps it distinct.
    const text = choice?.text ?? `${r.f.day(day)}: ${WHY_DATE.Day[p.index.quality]}.`
    choice?.rows.forEach(row => usedSentences.add(row.text))
    used.add(text)
    const offered = timesFor(day)[0]
    const window = offered ? { start: offered.start, end: offered.end, when: r.f.range(offered.start, offered.end) } : null
    return { date: p.date, key: dayKey(day), numeral: day.getDate(), title: r.f.day(day, { weekday: true }),
      sub: `${kindOf(p.index.quality)}${window ? `, best ${window.when}` : ''}`, text, window, fit: p.fit }
  })
}
