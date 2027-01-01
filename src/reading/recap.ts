import type { AppData, Pulse, PulseRating } from '../types'
import { LEARNED, LEARNED_LINES, RECAP } from '../content/why'
import { addDays, dayName, isoDate, parseIsoDate, startOfDay } from '../engine/dates'
import { framingFor, guardText } from '../engine/framing'
import { firstName } from '../engine/names'
import { learned, trackRecord } from '../engine/track'
import { dayWords } from './day'
import { goalRows } from './plan'
import { cap, readerOf, type HourKind, type Quality } from './shared'

const RATING: Record<PulseRating, string> = { spot_on: 'Spot on', mixed: 'Partly', off: 'Not really' }
const matches = (pulses: Pulse[]) => Math.floor(pulses.reduce((sum, p) => sum + (p.rating === 'spot_on' ? 1 : p.rating === 'mixed' ? .5 : 0), 0))
const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]))
const latestDays = (data: AppData, now: Date) => {
  const latest = new Map<string, Pulse>()
  for (const p of data.pulses) {
    if (p.meetingId || !['spot_on', 'mixed', 'off'].includes(p.rating) || !/^\d{4}-\d{2}-\d{2}$/.test(p.date)
      || isoDate(parseIsoDate(p.date)) !== p.date || p.date > isoDate(now) || !Number.isFinite(Date.parse(p.at)) || new Date(p.at) > now) continue
    const previous = latest.get(p.date)
    if (!previous || Date.parse(p.at) >= Date.parse(previous.at)) latest.set(p.date, p)
  }
  return [...latest.values()]
}
const cases = (data: AppData, now: Date, from: string) => latestDays(data, now).filter(p => p.date >= from && p.said)

export function record(data: AppData, now: Date): { days: { date: string; numeral: number; weekday: string; rating: PulseRating | null; label: string }[]; rated: number; line: string; learned: string | null } {
  const r = readerOf(data, now), all = latestDays(data, now), track = trackRecord(all, addDays(now, -1), 14)
  const one = track.days.find(d => d.rating)?.rating
  const line = all.length < 5 ? `Rate ${5 - all.length} more ${all.length === 4 ? 'day' : 'days'} and GURU starts to adjust to you.`
    : track.rated === 0 ? 'No ratings in the last two weeks. Rate today and GURU keeps learning.'
    : track.rated === 1 ? `GURU ${one === 'spot_on' ? 'matched' : one === 'mixed' ? 'partly matched' : 'missed'} the one day you rated in the last two weeks.`
    : `GURU matched ${Math.floor(track.spotOn + track.partly * .5)} of your last ${track.rated} days.`
  const weights = learned(r.tuneFor(addDays(now, 2))), up = weights.up.map(b => LEARNED[b as keyof typeof LEARNED]).filter(Boolean).slice(0, 1).join(', ')
  const down = weights.down.map(b => LEARNED[b as keyof typeof LEARNED]).filter(Boolean).slice(0, 1).join(', ')
  const text = up || down ? fill(LEARNED_LINES[up && down ? 'both' : up ? 'up' : 'down'], { up, down }) : null
  return { days: track.days.map(d => {
    const day = parseIsoDate(d.date)
    return { ...d, numeral: day.getDate(), weekday: dayName(day, true), label: `${r.f.day(day, { weekday: true })}. ${d.rating ? RATING[d.rating] : 'Not rated'}` }
  }), rated: track.rated, line, learned: text }
}

export interface RecapLine { id: string; text: string; kind: HourKind | null; personId: string | null; holds: boolean }
export function recap(data: AppData, now: Date): { lines: RecapLine[]; need: string | null } {
  const from = isoDate(addDays(now, -59)), today = isoDate(now)
  const meetings = data.meetings.filter(m => !m.cancelled && m.said && m.outcome && new Date(m.start).getTime() + m.minutes * 60000 <= now.getTime()
    && isoDate(new Date(m.start)) >= from && isoDate(new Date(m.start)) <= today && (!m.debriefAt || new Date(m.debriefAt) <= now))
  const lines: RecapLine[] = [], good = meetings.filter(m => m.outcome === 'well')
  if (meetings.length >= 5) {
    const n = good.filter(m => m.said === 'best' || m.said === 'good').length, m = good.length
    const text = m === 1 ? n === 1 ? RECAP.hour : RECAP.hourOther : m === 0 ? fill(RECAP.noGood, { m: meetings.length }) : fill(RECAP.hours, { n, m })
    lines.push({ id: 'meeting-hours', text, kind: 'good', personId: null, holds: n > 0 })
    const careful = meetings.filter(m => m.said === 'careful'), others = meetings.filter(m => m.said !== 'careful')
    if (careful.length >= 5 && others.length >= 5 && careful.filter(m => m.outcome === 'well').length / careful.length >= others.filter(m => m.outcome === 'well').length / others.length)
      lines.push({ id: 'careful-hours', text: RECAP.careful, kind: 'careful', personId: null, holds: false })
  }
  for (const lens of ['work', 'personal']) {
    const people = data.people.filter(p => (framingFor(p.role) === 'workplace' ? 'work' : 'personal') === lens).map(p => {
      const attended = meetings.filter(m => m.attendeeIds.includes(p.id))
      return { p, m: attended.length, n: attended.filter(m => m.outcome === 'well').length }
    }).filter(p => p.m >= 5 && p.n > p.m / 2 && p.p.name.trim()).sort((a, b) => b.n / b.m - a.n / a.m || b.m - a.m || a.p.id.localeCompare(b.p.id))
    const best = people[0]
    if (best) lines.push({ id: `person-${lens}`, personId: best.p.id, kind: null, holds: best.n > 0,
      text: fill(guardText(RECAP.person, framingFor(best.p.role)), { name: firstName(best.p.name), n: best.n, m: best.m }) })
  }
  const strong = cases(data, now, from).filter(p => p.said === 'strong')
  if (strong.length >= 5) lines.push({ id: 'strong-days', text: fill(RECAP.days, { n: matches(strong), m: strong.length }), personId: null, kind: null, holds: matches(strong) * 2 >= strong.length })
  return { lines, need: meetings.length < 5 ? fill(RECAP.need, { k: 5 - meetings.length }) : null }
}

export function askCheckIn(data: AppData, now: Date): { date: string; when: 'today' | 'yesterday'; said: Quality } | null {
  const r = readerOf(data, now)
  if (!r.chart || (now.getHours() >= 12 && now.getHours() < 17)) return null
  const day = now.getHours() < 12 ? addDays(now, -1) : now, date = isoDate(day)
  if (data.pulses.some(p => !p.meetingId && p.date === date && new Date(p.at) <= now)) return null
  const said = dayWords(r, day).ix!.quality
  return { date, when: isoDate(day) === isoDate(now) ? 'today' : 'yesterday', said }
}

export interface ReviewFact { id: 'meetings' | 'goal' | 'days'; text: string }
export function reviewState(data: AppData, now: Date): { open: boolean; from: string; last: { text: string; when: string } | null; facts: ReviewFact[] } {
  const r = readerOf(data, now), last = data.reviews.filter(x => x.kind === 'weekly' && new Date(x.at) <= now).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0]
  const offset = (now.getDay() - r.f.weekStart + 7) % 7, back = offset === 0 ? addDays(now, -1) : now
  const week = startOfDay(back); week.setDate(week.getDate() - (week.getDay() - r.f.weekStart + 7) % 7)
  const from = isoDate(week), to = isoDate(addDays(week, 7)), lastDay = addDays(week, 6)
  const meetings = data.meetings.filter(m => !m.cancelled && isoDate(new Date(m.start)) >= from && isoDate(new Date(m.start)) < to
    && Date.parse(m.start) + m.minutes * 60000 <= now.getTime())
  const facts: ReviewFact[] = []
  const well = meetings.filter(m => m.outcome === 'well').length
  if (meetings.length) facts.push({ id: 'meetings', text: `${meetings.length} ${meetings.length === 1 ? 'meeting' : 'meetings'}${well ? `, ${well} went well` : ''}` })
  const goals = goalRows(data, 'week', back).filter(g => g.times && g.times.done > 0)
  if (goals[0]?.times) facts.push({ id: 'goal', text: `${goals[0].title}, ${goals[0].times.text}` })
  const pulses = cases(data, now, from).filter(p => p.date < to)
  if (pulses.length) facts.push({ id: 'days', text: `GURU matched ${matches(pulses)}\u00a0of\u00a0${pulses.length} ${pulses.length === 1 ? 'day' : 'days'}` })
  // One line: what they set for this week, else whatever they did write.
  const text = last ? [last.next_focus, last.went_well, last.got_in_way].map(s => s.trim()).find(Boolean) : null
  return { open: (offset === 6 || offset === 0) && !(last && new Date(last.at) >= lastDay), from,
    last: last && text ? { text, when: cap(r.f.relative(new Date(last.at), now)) } : null,
    facts }
}
