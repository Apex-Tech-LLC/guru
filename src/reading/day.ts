import type { AppData } from '../types'
import { OPENERS, OPENERS_FOR, MOVES, SKIPS, TOMORROW, type Target, type Line, type When } from '../content/day'
import { pick } from '../content/pick'
import { CAREFUL, GOOD_FOR, type Slot } from '../content/windows'
import { WHY_DAY, WHY_HOUR } from '../content/why'
import { DAY_NAME } from '../content/terms'
import { TIMING } from '../content/prep'
import { almanac } from '../engine/almanac'
import { dayIndex, dayRange, type DayIndex } from '../engine/day'
import { addDays, dayName, isoDate, monthName } from '../engine/dates'
import { framingFor, guardText } from '../engine/framing'
import { DAY_RULER, dayKey, moonPhase, type DayKey } from '../engine/sky'
import { hourSpan, dayTide, type Tide } from '../engine/tide'
import { readerOf, dayNumber, atHour, cap, kindOf, levelOf, sumsOf, titleOf, whyRows, type Basis, type Quality, type Level, type HourKind, type State, type WhyRow, type Reader } from './shared'

export interface HourRead { kind: HourKind; label: string; text: string }
export interface WindowRow {
  id: string; start: Date; end: Date; peak: Date; level: number
  kind: 'best' | 'good' | 'careful'; slot: Slot; state: State; when: string; title: string; why: WhyRow[]
}
export interface DayReading {
  date: string; key: DayKey; numeral: number; weekday: string; month: string
  basis: Basis; quality: Quality | null; score: number | null; level: Level | null; kind: string | null
  dayName: string | null; lunar: string | null; moon: { lit: number; waxing: boolean }
  say: string; line: string; do: [string, string]; skip: [string, string]
  tide: Tide | null; windows: WindowRow[]; next: WindowRow | null
  foot: { title: string; text: string; window: WindowRow } | null
  meetings: { id: string; title: string; start: Date; end: Date; hour: HourRead | null }[]
}

const STOP = new Set('day today the and for you your not one with'.split(' '))
const stems = (text: string) => (text.toLowerCase().match(/[a-z']+/g) ?? [])
  .filter(w => w.length >= 3 && !STOP.has(w)).map(w => w.replace(/(ing|ed|es|s|ly)$/, '').slice(0, 5))
const clash = (a: string, b: string) => { const words = new Set(stems(a)); return stems(b).some(w => words.has(w)) }
const distinct = (points: Target[]): Target[] => [...new Set(points)]
const clockSpaces = (text: string) => text.replace(/(\d) (am|pm)\b/g, '$1\u00a0$2')

function moveAt(pool: Line[], seed: string, n: number, when: When, skip: number): Line {
  const generic = pool.filter(l => !l.when || l.when === 'any'), contextual = pool.filter(l => l.when === when)
  // The two day contexts share slots. Otherwise a generic move can return a few days
  // later merely because the eligible shuffle changed from work to home.
  const slots = [...generic.map(l => ({ id: l.id, text: l.id })), ...contextual.map((_, i) => ({ id: `context-${i}`, text: `context-${i}` }))]
  const slot = pick(slots, seed, n, { skip })
  return slot.id.startsWith('context-') ? contextual[Number(slot.id.slice(8))] : generic.find(l => l.id === slot.id)!
}

/** Shared by the leaf and Plan; it never computes an hour curve. */
export function dayWords(r: Reader, day: Date, index?: DayIndex | null, used = new Set<string>()) {
  const ix = index === undefined ? r.chart ? dayIndex(r.chart, day, r.tuneFor(day)) : null : index
  const quality = ix?.quality ?? 'steady', slow = quality === 'slow', n = dayNumber(day)
  const when: When = r.data.settings.workdays.includes(day.getDay()) ? 'work' : 'home'
  const ruler = DAY_RULER[dayKey(day)]
  const sums = sumsOf(ix?.parts ?? [], MOVES) as [Target, number][]
  const up = sums.filter(([, v]) => v > 0).map(([p]) => p), down = sums.filter(([, v]) => v < 0).map(([p]) => p)
  const phase = moonPhase(atHour(day, 21))
  const fallback: Target[] = [ruler, 'Sun', phase.waxing ? 'Mars' : 'Saturn', 'Moon']
  const points = distinct([...(slow ? down : up), ...fallback])
  const lead = points[0], pool = MOVES[lead][slow ? 'ease' : 'lean']
  const openers = n % 2 === 0 || !ix ? OPENERS[quality] : OPENERS_FOR[lead][quality]
  let move: Line | null = null, opener: Line | null = null
  // Keep the original rotation, advancing only when the two lines cannot be read together.
  for (let m = 0; m < pool.length && !opener; m++) {
    const candidate = moveAt(pool, r.seed + 'move' + lead, n, when, m)
    for (let s = 0; s < openers.length; s++) {
      const opening = pick(openers, r.seed + 'open', Math.floor(n / 2), { skip: s })
      if (`${opening.text} ${candidate.text}`.length <= 68 && !clash(opening.text, candidate.text)) { move = candidate; opener = opening; break }
    }
  }
  if (!move || !opener) {
    move = moveAt(pool, r.seed + 'move' + lead, n, when, 0)
    const shortest = [...openers].sort((a, b) => a.text.length - b.text.length)
    opener = shortest.find(o => !clash(o.text, move!.text)) ?? shortest[0]
  }
  used.add(move.id); used.add(move.text); used.add(opener.id); used.add(opener.text)
  const dos = points.filter(p => p !== lead).slice(0, 2).map(p => pick(MOVES[p][slow ? 'ease' : 'lean'], r.seed + 'move' + p, n, { when, used }).text) as [string, string]
  const skips = distinct([...down, ...fallback]).slice(0, 2).map(p => pick(SKIPS[p], r.seed + 'skip' + p, n, { when, used }).text) as [string, string]
  return { ix, say: clockSpaces(`${opener.text} ${move.text}`), line: clockSpaces(move.text),
    do: dos.map(clockSpaces) as [string, string], skip: skips.map(clockSpaces) as [string, string] }
}

const tides = new Map<string, Tide>()
function tideFor(r: Reader, day: Date): Tide | null {
  if (!r.chart) return null
  const s = r.data.settings, tune = r.tuneFor(day)
  const key = JSON.stringify([Intl.DateTimeFormat().resolvedOptions().timeZone, atHour(day, 12).getTime(), r.chart.hasTime,
    r.chart.points.map(p => [p.name, p.lon]), r.place, s.waking, s.workHours, s.workdays, Object.entries(tune).sort()])
  let tide = tides.get(key)
  if (!tide) {
    tide = dayTide(r.chart, day, r.place ?? undefined, { from: s.waking[0], to: s.waking[1], workHours: s.workHours, workdays: s.workdays, tune })
    tides.set(key, tide)
    if (tides.size > 32) tides.delete(tides.keys().next().value!)
  }
  return structuredClone(tide)
}

function windowRows(r: Reader, day: Date, tide: Tide | null, used = new Set<string>()): WindowRow[] {
  if (!tide) return []
  const n = dayNumber(day)
  const rows = (windows: Tide['good'], per: number) => windows.map((w, i): WindowRow => {
    const kind = w.kind === 'careful' ? 'careful' : i === 0 ? 'best' : 'good'
    const slot: Slot = w.slot
    const pool = kind === 'careful' ? CAREFUL[w.ruler] : GOOD_FOR[w.ruler][slot].map((text, j) => ({ id: `good-${w.ruler}-${slot}-${j}`, text }))
    const when: When = slot === 'work' ? 'work' : 'home'
    const eligible = pool.filter(l => !('when' in l) || l.when === 'any' || l.when === when).length || pool.length
    const title = pick(pool, r.seed + (kind === 'careful' ? 'care' : 'good') + w.ruler, n, { used, when, skip: i * Math.max(1, Math.floor(eligible / per)) }).text
    const parts = w.parts.map(p => ({ ...p, to: Object.hasOwn(WHY_HOUR, p.to) ? p.to : p.from }))
    const why = whyRows(parts, WHY_HOUR, r.astro).filter(row => kind === 'careful' ? row.value < 0 : row.value > 0).slice(0, 2)
    if (!why.length) why.push({ id: w.ruler, text: WHY_HOUR[w.ruler][kind === 'careful' ? 'down' : 'up'], value: kind === 'careful' ? -100 : 100,
      ...(r.astro ? { term: w.ruler } : {}) })
    return { id: `${isoDate(day)}-${kind}-${i}`, start: w.start, end: w.end, peak: w.peak, level: w.level,
      kind, slot, state: w.end <= r.now ? 'past' : w.start <= r.now ? 'now' : 'ahead', when: r.f.range(w.start, w.end), title,
      why }
  })
  return [...rows(tide.good, 3), ...rows(tide.careful, 2)].sort((a, b) => a.start.getTime() - b.start.getTime())
}

export function hoursOf(data: AppData, day: Date, now: Date): { tide: Tide | null; windows: WindowRow[] } {
  const r = readerOf(data, now), tide = tideFor(r, day)
  return { tide, windows: windowRows(r, day, tide) }
}

export function dayReading(data: AppData, day: Date, now: Date): DayReading {
  const r = readerOf(data, now), used = new Set<string>(), words = dayWords(r, day, undefined, used)
  const tide = tideFor(r, day), windows = windowRows(r, day, tide, used), today = isoDate(day) === isoDate(now)
  const next = windows.find(w => w.kind !== 'careful' && w.end > now) ?? null
  const best = windows.find(w => w.kind === 'best') ?? null
  let foot: DayReading['foot'] = null
  const offered = today ? next : isoDate(day) > isoDate(now) ? best : null
  if (offered) foot = { title: offered.when, text: `${cap(offered.kind)} for ${offered.title}`, window: offered }
  else if (today && r.chart) {
    const tomorrow = tomorrowOf(data, day, now), w = tomorrow.window
    if (w) foot = { title: 'Tomorrow', text: `Best ${w.when} for ${w.title}`, window: w }
  }
  const meetings = data.meetings.filter(m => !m.cancelled && isoDate(new Date(m.start)) === isoDate(day))
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start)).map(m => {
      const start = new Date(m.start), end = new Date(start.getTime() + m.minutes * 60000)
      const people = data.people.filter(p => m.attendeeIds.includes(p.id)), work = people.some(p => framingFor(p.role) === 'workplace')
      const lens = work || !people.length ? 'work' : 'personal'
      return { id: m.id, title: titleOf(m), start, end, hour: hourSpan(data.settings.waking)[1] <= 24 && end <= atHour(day, 24)
        ? readHour(r, start, end, lens, m.id, windows) : hourRead(data, start, end, lens, m.id) }
    })
  return { date: isoDate(day), key: dayKey(day), numeral: day.getDate(), weekday: dayName(day), month: `${monthName(day.getMonth())} ${day.getFullYear()}`,
    basis: r.basis, quality: words.ix?.quality ?? null, score: words.ix?.score ?? null, level: words.ix ? levelOf(words.ix) : null,
    kind: words.ix ? kindOf(words.ix.quality) : null, dayName: r.astro ? DAY_NAME[dayKey(day)] : null,
    lunar: data.settings.lunar ? almanac(day).label : null, moon: moonPhase(atHour(day, 21)),
    say: words.say, line: words.line, do: words.do, skip: words.skip, tide, windows, next, foot, meetings }
}

function readHour(r: Reader, start: Date, end: Date, lens: 'work' | 'personal', seed: string, windows: WindowRow[]): HourRead | null {
  if (!r.chart || !(end > start)) return null
  const half = (end.getTime() - start.getTime()) / 2
  const kind: HourKind = windows.find(w => Math.min(w.end.getTime(), end.getTime()) - Math.max(w.start.getTime(), start.getTime()) >= half)?.kind ?? 'even'
  const text = pick(TIMING[kind][lens], r.seed + 'timing' + seed, dayNumber(start)).text
  return { kind, label: { best: 'Best hour', good: 'Good hour', even: 'Ordinary hour', careful: 'Careful hour' }[kind], text: lens === 'work' ? guardText(text, 'workplace') : text }
}

export function hourRead(data: AppData, start: Date, end: Date, lens: 'work' | 'personal', seed = ''): HourRead | null {
  if (!(end > start)) return null
  const r = readerOf(data, start)
  if (!r.chart) return null
  const windows: WindowRow[] = []
  for (let d = atHour(addDays(start, hourSpan(data.settings.waking)[1] > 24 ? -1 : 0), 0); d < end; d = addDays(d, 1)) {
    windows.push(...windowRows(r, d, tideFor(r, d)))
  }
  return readHour(r, start, end, lens, seed, windows)
}

export function hourNow(data: AppData, now: Date): { kind: HourKind; text: string } | null {
  const waking = hourSpan(data.settings.waking)
  const day = waking[1] > 24 && now.getHours() + now.getMinutes() / 60 < waking[1] - 24 ? addDays(now, -1) : now
  const r = readerOf(data, now), { tide, windows } = hoursOf(data, day, now)
  if (!tide || now < atHour(day, tide.from) || now >= atHour(day, tide.to)) return null
  const window = windows.find(w => w.start <= now && w.end > now)
  if (window) return { kind: window.kind, text: `${{ best: 'One of your best hours', good: 'A good hour', careful: 'A careful hour' }[window.kind]} until ${r.f.time(window.end)}` }
  const next = windows.find(w => w.start > now)
  return { kind: 'even', text: next ? `An ordinary hour until ${r.f.time(next.start)}` : now.getHours() >= 17 ? 'An ordinary evening from here' : 'An ordinary day from here' }
}

export function tomorrowOf(data: AppData, day: Date, now: Date): { date: string; key: DayKey; numeral: number; quality: Quality | null; sub: string | null; line: string; window: WindowRow | null } {
  const tomorrow = addDays(day, 1), r = readerOf(data, now), ix = r.chart ? dayIndex(r.chart, tomorrow, r.tuneFor(tomorrow)) : null
  const rows = windowRows(r, tomorrow, tideFor(r, tomorrow)), window = rows.find(w => w.kind === 'best') ?? null
  return { date: isoDate(tomorrow), key: dayKey(tomorrow), numeral: tomorrow.getDate(), quality: ix?.quality ?? null,
    sub: ix ? `${kindOf(ix.quality)}${window ? `. Best ${window.when}` : ''}` : null,
    line: pick(TOMORROW[ix?.quality ?? 'steady'], r.seed + 'tomorrow', dayNumber(tomorrow), { when: data.settings.workdays.includes(tomorrow.getDay()) ? 'work' : 'home' }).text, window }
}

export function whyDay(data: AppData, day: Date, now: Date): { compared: string; place: number; around: { date: string; level: number }[]; day: WhyRow[]; hours: { id: string; when: string; kind: WindowRow['kind']; text: string }[] } | null {
  const r = readerOf(data, now)
  if (!r.chart) return null
  const ix = dayIndex(r.chart, day, r.tuneFor(day)), around = dayRange(r.chart, addDays(day, -30), 61, r.tuneFor(day))
  const other = around.filter(d => d.date !== ix.date), lower = other.filter(d => d.score < ix.score).length, higher = other.filter(d => d.score > ix.score).length
  const rows = whyRows(ix.parts, WHY_DAY, r.astro)
  return { compared: lower >= higher ? `Stronger than ${lower} of the 60 days around it` : `Quieter than ${higher} of the 60 days around it`,
    place: Math.round(lower / 60 * 100), around: around.map(d => ({ date: d.date, level: d.score })),
    day: [...rows.filter(r => r.value > 0).slice(0, 3), ...rows.filter(r => r.value < 0).slice(0, 2)].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)),
    hours: hoursOf(data, day, now).windows.flatMap(w => w.why[0] ? [{ id: w.id, when: w.when, kind: w.kind, text: w.why[0].text }] : []) }
}

export function lunarDay(data: AppData, day: Date, now: Date): { title: string; hours: { when: string; name: string; state: State }[] } | null {
  if (!data.settings.lunar) return null
  const a = almanac(day), f = readerOf(data, now).f, today = isoDate(day) === isoDate(now)
  const hours = a.lucky.map(h => { const start = atHour(day, h.from), end = atHour(day, h.to <= h.from ? h.to + 24 : h.to)
    return { start, end, when: f.range(start, end), name: `giờ ${h.name}`, state: (end <= now ? 'past' : start <= now ? 'now' : 'ahead') as State }
  }).filter(h => !today || h.end > now).sort((a, b) => a.start.getTime() - b.start.getTime()).map(({ when, name, state }) => ({ when, name, state }))
  return { title: `${a.label}, ngày ${a.dayName}`, hours }
}
