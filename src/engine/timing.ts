// Timing from live ephemeris: how strong each day is, the best and careful
// hours, turning points in a month, the shape of a birthday year and the
// seven-year life chapters. Everything is worded in plain English by default.
import type { ReadingStyle, Tier, Window } from '../types'
import {
  ASPECT_PLAIN,
  NATURE,
  anglesAt,
  aspectBetween,
  bodyAt,
  jdFromDate,
  norm,
  signOf,
  skyAt,
  type NatalChart,
} from './astro'
import { addDays, ageOn, hhmm, isoDate, monthName, pad, parseIsoDate, startOfDay } from './dates'

export type DayQuality = 'strong' | 'steady' | 'slow'

export interface Factor {
  transit: string
  natal: string
  type: string
  effect: number
}

export interface DayReading {
  date: string
  score: number
  quality: DayQuality
  factors: Factor[]
}

const TRANSIT_WEIGHT: Record<string, number> = {
  Moon: 6,
  Sun: 4,
  Mercury: 4,
  Venus: 5,
  Mars: 5,
  Jupiter: 7,
  Saturn: 7,
}

const NATAL_TARGETS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Ascendant', 'Midheaven']

function effectOf(transit: string, natal: string, feel: number): number {
  const t = NATURE[transit] ?? 0
  const n = NATURE[natal] ?? 0
  if (feel === 0) return t * 0.7 + n * 0.3
  return feel * 0.65 + t * 0.25 + n * 0.1
}

function natalTargets(natal: NatalChart) {
  return natal.points.filter((p) => NATAL_TARGETS.includes(p.name))
}

/** Score 0-100 for a day, read at local noon. */
export function readDay(natal: NatalChart, day: Date, bodies = Object.keys(TRANSIT_WEIGHT)): DayReading {
  const noon = new Date(day)
  noon.setHours(12, 0, 0, 0)
  const sky = skyAt(noon, bodies)
  const targets = natalTargets(natal)
  let score = 52
  const factors: Factor[] = []
  for (const s of sky) {
    for (const t of targets) {
      const hit = aspectBetween(s.lon, t.lon, s.name === 'Moon' ? 1.2 : 1)
      if (!hit) continue
      const close = 1 - hit.orb / (hit.rule.orb * (s.name === 'Moon' ? 1.2 : 1))
      const e = effectOf(s.name, t.name, hit.rule.feel) * (TRANSIT_WEIGHT[s.name] ?? 3) * (0.4 + 0.6 * close)
      score += e
      factors.push({ transit: s.name, natal: t.name, type: hit.rule.type, effect: e })
    }
  }
  // Mercury turning backwards blurs paperwork and plans.
  const merc = sky.find((s) => s.name === 'Mercury')
  if (merc && merc.speed < 0) {
    score -= 4
    factors.push({ transit: 'Mercury', natal: 'retrograde', type: 'retrograde', effect: -4 })
  }
  score = Math.max(6, Math.min(96, Math.round(score)))
  factors.sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))
  return { date: isoDate(day), score, quality: qualityOf(score), factors }
}

export function qualityOf(score: number): DayQuality {
  if (score >= 60) return 'strong'
  if (score <= 44) return 'slow'
  return 'steady'
}

export const QUALITY_LABEL: Record<DayQuality, string> = {
  strong: 'Strong day',
  steady: 'Steady day',
  slow: 'Slow day',
}

export interface HourSlot {
  start: Date
  end: Date
  score: number
  factors: Factor[]
}

/** Hour-by-hour reading for one local day, using the place you are in now. */
export function readHours(
  natal: NatalChart,
  day: Date,
  place: { lat: number; lon: number } | undefined,
  fromHour = 7,
  toHour = 21,
): HourSlot[] {
  const slots: HourSlot[] = []
  const targets = natalTargets(natal)
  for (let h = fromHour; h < toHour; h++) {
    const start = new Date(day)
    start.setHours(h, 0, 0, 0)
    const mid = new Date(start.getTime() + 30 * 60000)
    const end = new Date(start.getTime() + 60 * 60000)
    const jd = jdFromDate(mid)
    const factors: Factor[] = []
    let score = 50
    const moon = bodyAt('Moon', jd).lon
    for (const t of targets) {
      const hit = aspectBetween(moon, t.lon, 0.7)
      if (!hit) continue
      const e = effectOf('Moon', t.name, hit.rule.feel) * 9 * (1 - hit.orb / (hit.rule.orb * 0.7) * 0.5)
      score += e
      factors.push({ transit: 'Moon', natal: t.name, type: hit.rule.type, effect: e })
    }
    if (place) {
      const ang = anglesAt(mid, place.lat, place.lon)
      for (const [angleName, angleLon] of [
        ['Rising', ang.asc],
        ['Peak', ang.mc],
      ] as const) {
        for (const t of targets) {
          if (t.name === 'Ascendant' || t.name === 'Midheaven') continue
          const sep = Math.min(Math.abs(norm(angleLon - t.lon)), 360 - Math.abs(norm(angleLon - t.lon)))
          if (sep > 7) continue
          const n = NATURE[t.name] ?? 0
          const e = n * 10 * (1 - sep / 7)
          score += e
          factors.push({ transit: angleName, natal: t.name, type: 'conjunction', effect: e })
        }
      }
    }
    score = Math.max(5, Math.min(97, Math.round(score)))
    factors.sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))
    slots.push({ start, end, score, factors })
  }
  return slots
}

/** Finds the best (or most careful) block of 1-2 hours in a set of slots. */
function pickBlock(slots: HourSlot[], mode: 'good' | 'careful'): HourSlot[] | null {
  if (!slots.length) return null
  let best: HourSlot[] | null = null
  let bestVal = mode === 'good' ? -Infinity : Infinity
  for (let i = 0; i < slots.length; i++) {
    for (const len of [1, 2]) {
      const block = slots.slice(i, i + len)
      if (block.length < len) continue
      // Two-hour blocks win only if both hours hold up.
      const val =
        mode === 'good'
          ? Math.min(...block.map((b) => b.score)) + (len === 2 ? 1 : 0)
          : Math.max(...block.map((b) => b.score)) - (len === 2 ? 1 : 0)
      if ((mode === 'good' && val > bestVal) || (mode === 'careful' && val < bestVal)) {
        bestVal = val
        best = block
      }
    }
  }
  return best
}

const GOOD_WHY: Record<string, string> = {
  Mercury: 'Your thinking is clear and your words land the way you mean them.',
  Venus: 'People are open and easy to bring round.',
  Jupiter: 'A generous hour: good for asks, pitches and offers.',
  Sun: 'You come across with confidence.',
  Moon: 'You read the room well and people feel heard.',
  Mars: 'Good energy for getting a hard task done.',
  Saturn: 'Good for careful, serious work and commitments.',
}
const CAREFUL_WHY: Record<string, string> = {
  Saturn: 'Things feel heavier than they are. Check before you commit.',
  Mars: 'Patience runs short. Do not push a hard ask now.',
  Mercury: 'Messages get crossed. Confirm details in writing.',
  Moon: 'Moods swing. Keep big talks for later.',
  Venus: 'Easy to over-promise. Keep offers modest.',
  Jupiter: 'Easy to overreach. Keep the scope small.',
  Sun: 'Egos are touchy. Give credit freely.',
}

function factorWhy(f: Factor | undefined, quality: 'good' | 'careful', style: ReadingStyle): string {
  if (!f) return quality === 'good' ? 'A calm, clear hour with little in the way.' : 'A flat hour. Use it for routine work.'
  if (style === 'astro') {
    const t = f.transit === 'Rising' ? 'The rising degree' : f.transit === 'Peak' ? 'The midheaven' : `The ${f.transit}`
    const verb = f.transit === 'Rising' || f.transit === 'Peak' ? 'crosses' : ASPECT_PLAIN[f.type as keyof typeof ASPECT_PLAIN] ?? 'meets'
    return `${t} ${verb} your natal ${f.natal}.`
  }
  const table = quality === 'good' ? GOOD_WHY : CAREFUL_WHY
  return table[f.natal] ?? (quality === 'good' ? 'A clear hour with things on your side.' : 'A sticky hour. Keep it simple.')
}

export function windowLabel(start: Date, end: Date): string {
  return `${hhmm(start)} to ${hhmm(end)}`
}

function blockToWindow(block: HourSlot[], quality: 'good' | 'careful', style: ReadingStyle, tier: Tier): Window {
  const start = block[0].start
  const end = block[block.length - 1].end
  const top = [...block.flatMap((b) => b.factors)]
    .filter((f) => (quality === 'good' ? f.effect > 0 : f.effect < 0))
    .sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))[0]
  return {
    start: start.toISOString(),
    end: end.toISOString(),
    label: windowLabel(start, end),
    quality,
    why: factorWhy(top, quality, style),
    tier,
  }
}

export function windowTier(natal: NatalChart): Tier {
  const sun = natal.points.find((p) => p.name === 'Sun')
  if (!sun || sun.tier === 'not_public') return 'not_public'
  return natal.hasTime && natal.points.find((p) => p.name === 'Ascendant')?.tier === 'verified' ? 'verified' : 'estimated'
}

export interface DayWindows {
  best: Window | null
  careful: Window | null
  morningBest: Window | null
  afternoonBest: Window | null
  slots: HourSlot[]
}

export function dayWindows(
  natal: NatalChart,
  day: Date,
  place: { lat: number; lon: number } | undefined,
  style: ReadingStyle = 'plain',
): DayWindows {
  const slots = readHours(natal, day, place)
  const tier = windowTier(natal)
  const b = pickBlock(slots, 'good')
  const c = pickBlock(slots, 'careful')
  const morning = slots.filter((s) => s.start.getHours() < 12)
  const afternoon = slots.filter((s) => s.start.getHours() >= 12)
  const mb = pickBlock(morning, 'good')
  const ab = pickBlock(afternoon, 'good')
  return {
    best: b ? blockToWindow(b, 'good', style, tier) : null,
    careful: c ? blockToWindow(c, 'careful', style, tier) : null,
    morningBest: mb ? blockToWindow(mb, 'good', style, tier) : null,
    afternoonBest: ab ? blockToWindow(ab, 'good', style, tier) : null,
    slots,
  }
}

// ---------- morning and evening guidance ----------

export interface Guidance {
  headline: string
  do: string[]
  avoid: string[]
}

const DO_BY_NATAL: Record<string, string> = {
  Mercury: 'Write the hard email or proposal.',
  Venus: 'Reach out to someone you have not spoken to in a while.',
  Jupiter: 'Make the ask. Name the number.',
  Sun: 'Put your name on a decision.',
  Moon: 'Check in with the people closest to you.',
  Mars: 'Start the task you have been putting off.',
  Saturn: 'Tidy up commitments and deadlines.',
  Midheaven: 'Do the visible piece of work first.',
  Ascendant: 'Lead the meeting rather than follow it.',
}
const AVOID_BY_NATAL: Record<string, string> = {
  Saturn: 'Signing anything new in a hurry.',
  Mars: 'Arguing a point by email.',
  Mercury: 'Long email threads. Pick up the phone.',
  Moon: 'Big talks when you are tired.',
  Sun: 'Taking feedback personally.',
  Venus: 'Saying yes to keep the peace.',
  Jupiter: 'Promising more than you can deliver.',
  Midheaven: 'Picking a public fight.',
  Ascendant: 'Rushing first impressions.',
}

export function morningGuidance(day: DayReading, w: DayWindows, style: ReadingStyle): Guidance {
  const good = day.factors.filter((f) => f.effect > 0).slice(0, 2)
  const bad = day.factors.filter((f) => f.effect < 0).slice(0, 2)
  const head =
    day.quality === 'strong'
      ? w.morningBest
        ? `A clear-headed morning. Good for hard conversations before noon.`
        : 'A strong day. Move the important things first.'
      : day.quality === 'slow'
        ? 'A slower morning. Do the routine work and keep big asks for later.'
        : 'A steady day. Lead with the decision you need.'
  const doList = unique([
    ...good.map((f) => DO_BY_NATAL[f.natal]).filter(Boolean),
    w.morningBest ? `Use ${w.morningBest.label} for the thing that matters most.` : 'Say the ask in one sentence.',
  ]).slice(0, 3)
  const avoidList = unique([
    ...bad.map((f) => (f.natal === 'retrograde' ? 'Signing contracts without a second read.' : AVOID_BY_NATAL[f.natal])).filter(Boolean),
    w.careful ? `Hard asks between ${w.careful.label}.` : 'Long email threads after 15:00.',
  ]).slice(0, 3)
  if (style === 'astro' && good[0]) {
    return {
      headline: `${head} (${good[0].transit} ${ASPECT_PLAIN[good[0].type as keyof typeof ASPECT_PLAIN] ?? 'meets'} your natal ${good[0].natal}.)`,
      do: doList,
      avoid: avoidList,
    }
  }
  return { headline: head, do: doList, avoid: avoidList }
}

export function eveningGuidance(day: DayReading, built: string[], style: ReadingStyle): Guidance {
  const head =
    day.quality === 'slow'
      ? 'Rest early. Tomorrow is a better day to push.'
      : day.quality === 'strong'
        ? 'Wind down. Let today be finished.'
        : 'A quiet evening. Write down one thing for tomorrow.'
  const bad = day.factors.find((f) => f.effect < 0)
  const letGo = bad
    ? style === 'astro'
      ? `Re-running today's friction (${bad.transit} ${bad.type} ${bad.natal}).`
      : "Re-reading today's hard thread tonight."
    : 'Checking work email after 21:00.'
  return { headline: head, do: built.length ? built.slice(0, 3) : ['You showed up and kept going.'], avoid: [letGo] }
}

function unique<T>(a: T[]): T[] {
  return [...new Set(a)]
}

// ---------- week ----------

export interface WeekDay extends DayReading {
  day: Date
  best: Window | null
}

export function readWeek(
  natal: NatalChart,
  from: Date,
  place: { lat: number; lon: number } | undefined,
  style: ReadingStyle,
  days = 7,
): WeekDay[] {
  const out: WeekDay[] = []
  for (let i = 0; i < days; i++) {
    const d = addDays(startOfDay(from), i)
    const r = readDay(natal, d)
    const best = r.quality !== 'slow' ? dayWindows(natal, d, place, style).best : null
    out.push({ ...r, day: d, best })
  }
  return out
}

// ---------- month ----------

export interface TurningPoint {
  date: string
  title: string
  text: string
}

function moonPhaseAngle(d: Date): number {
  const jd = jdFromDate(d)
  return norm(bodyAt('Moon', jd).lon - bodyAt('Sun', jd).lon)
}

export function monthTurningPoints(year: number, month0: number, style: ReadingStyle): TurningPoint[] {
  const out: TurningPoint[] = []
  const days = new Date(year, month0 + 1, 0).getDate()
  let prevPhase = moonPhaseAngle(new Date(year, month0, 0, 12))
  let prevSun = signOf(bodyAt('Sun', jdFromDate(new Date(year, month0, 0, 12))).lon).name
  let prevMercSpeed = bodyAt('Mercury', jdFromDate(new Date(year, month0, 0, 12))).speed
  for (let day = 1; day <= days; day++) {
    const d = new Date(year, month0, day, 12)
    const iso = isoDate(d)
    const phase = moonPhaseAngle(d)
    if (phase < prevPhase) {
      out.push({
        date: iso,
        title: 'New moon',
        text: style === 'astro' ? 'New moon: seed a goal.' : 'A fresh start. Good day to set one small goal.',
      })
    } else if (prevPhase < 180 && phase >= 180) {
      out.push({
        date: iso,
        title: 'Full moon',
        text: style === 'astro' ? 'Full moon: results show.' : 'Things come to a head. Finish, do not start.',
      })
    }
    const jd = jdFromDate(d)
    const sun = signOf(bodyAt('Sun', jd).lon).name
    if (sun !== prevSun) {
      out.push({
        date: iso,
        title: style === 'astro' ? `Sun enters ${sun}` : 'The mood of the month shifts',
        text: style === 'astro' ? `The Sun moves into ${sun}.` : `A new four-week stretch begins: more ${seasonWord(sun)}.`,
      })
    }
    const ms = bodyAt('Mercury', jd).speed
    if (prevMercSpeed >= 0 && ms < 0) {
      out.push({
        date: iso,
        title: style === 'astro' ? 'Mercury turns retrograde' : 'Plans start to slip',
        text: 'For about three weeks, double-check dates, contracts and travel.',
      })
    } else if (prevMercSpeed < 0 && ms >= 0) {
      out.push({
        date: iso,
        title: style === 'astro' ? 'Mercury turns direct' : 'Plans move again',
        text: 'Paperwork and decisions flow better from here.',
      })
    }
    prevPhase = phase
    prevSun = sun
    prevMercSpeed = ms
  }
  return out
}

function seasonWord(sign: string): string {
  const el = signOf(['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'].indexOf(sign) * 30).element
  return { Fire: 'push and energy', Earth: 'practical, steady work', Air: 'talk and ideas', Water: 'feeling and reflection' }[el]
}

export function readMonth(natal: NatalChart, year: number, month0: number): DayReading[] {
  const days = new Date(year, month0 + 1, 0).getDate()
  const out: DayReading[] = []
  for (let d = 1; d <= days; d++) out.push(readDay(natal, new Date(year, month0, d, 12)))
  return out
}

// ---------- year (birthday to birthday) ----------

const SECTOR_THEME: { title: string; text: string }[] = [
  { title: 'Fresh start', text: 'Set the year’s goals now. You have the energy to begin.' },
  { title: 'Money and means', text: 'Good for budgets, pay talks and building savings.' },
  { title: 'Talk and learning', text: 'Short trips, courses and lots of conversations.' },
  { title: 'Home and roots', text: 'Quieter at work. Look after home and family.' },
  { title: 'Creative push', text: 'Show your work. Good for pitches and play.' },
  { title: 'Work routines', text: 'Fix your systems and health habits.' },
  { title: 'Partners and clients', text: 'One-to-one deals and agreements move.' },
  { title: 'Deep work', text: 'Shared money, hard problems and focus.' },
  { title: 'Big picture', text: 'Travel, study and long-range plans.' },
  { title: 'Career peak', text: 'Your most visible stretch. Go for the big ask.' },
  { title: 'Allies', text: 'Your network opens doors. Say yes to invitations.' },
  { title: 'Rest and review', text: 'Finish what is open. Rest before the new year begins.' },
]

export interface YearMonth {
  label: string
  start: string
  end: string
  title: string
  text: string
  score: number
  intensity: number
  now: boolean
}

export interface YearReading {
  from: string
  to: string
  months: YearMonth[]
  seasons: { label: string; months: string; title: string; text: string; score: number; now: boolean }[]
  strongest: YearMonth[]
}

export function lastBirthday(birthIso: string, now: Date): Date {
  const b = parseIsoDate(birthIso)
  let d = new Date(now.getFullYear(), b.getMonth(), b.getDate(), 12)
  if (d > now) d = new Date(now.getFullYear() - 1, b.getMonth(), b.getDate(), 12)
  return d
}

export function readYear(natal: NatalChart, birthIso: string, now: Date): YearReading {
  const from = lastBirthday(birthIso, now)
  const natalSun = natal.points.find((p) => p.name === 'Sun')!.lon
  const months: YearMonth[] = []
  for (let i = 0; i < 12; i++) {
    const start = new Date(from.getFullYear(), from.getMonth() + i, from.getDate(), 12)
    const end = new Date(from.getFullYear(), from.getMonth() + i + 1, from.getDate() - 1, 12)
    const mid = new Date((start.getTime() + end.getTime()) / 2)
    const r = readDay(natal, mid, ['Sun', 'Mars', 'Jupiter', 'Saturn'])
    const sunNow = bodyAt('Sun', jdFromDate(mid)).lon
    const sector = Math.floor(norm(sunNow - natalSun) / 30) % 12
    months.push({
      label: monthName(start.getMonth(), true),
      start: isoDate(start),
      end: isoDate(end),
      title: SECTOR_THEME[sector].title,
      text: SECTOR_THEME[sector].text,
      score: r.score,
      intensity: Math.round(r.score / 10),
      now: now >= start && now <= addDays(end, 1),
    })
  }
  const names = [
    ['Plant', 'Begin things. Say what this year is for.'],
    ['Grow', 'Keep going. The work compounds.'],
    ['Harvest', 'Results show. Collect what you earned.'],
    ['Rest and review', 'Finish, rest and get ready for the next year.'],
  ]
  const seasons = [0, 1, 2, 3].map((q) => {
    const ms = months.slice(q * 3, q * 3 + 3)
    const avg = Math.round(ms.reduce((a, m) => a + m.score, 0) / 3)
    return {
      label: `Season ${q + 1}`,
      months: `${ms[0].label} to ${ms[2].label}`,
      title: names[q][0],
      text: names[q][1],
      score: avg,
      now: ms.some((m) => m.now),
    }
  })
  const strongest = [...months].sort((a, b) => b.score - a.score).slice(0, 3)
  const to = addDays(new Date(from.getFullYear() + 1, from.getMonth(), from.getDate(), 12), -1)
  return { from: isoDate(from), to: isoDate(to), months, seasons, strongest }
}

// ---------- seven-year life chapters (date only, no birth time needed) ----------

const CHAPTERS: { title: string; note: string }[] = [
  { title: 'Roots', note: 'Home, safety and first habits.' },
  { title: 'Learning the world', note: 'School, friends and finding what you like.' },
  { title: 'Finding your voice', note: 'Testing limits and choosing your own way.' },
  { title: 'Finding your feet', note: 'First real work and first big choices.' },
  { title: 'Building a base', note: 'Skills, savings and a reputation.' },
  { title: 'Taking the lead', note: 'Step up, hold a steady team and put your name on decisions.' },
  { title: 'Widening the circle', note: 'Mentoring and wider influence grow. Plan for it now.' },
  { title: 'Harvest', note: 'Years to enjoy what you built.' },
  { title: 'Passing it on', note: 'Teaching, advising and handing over.' },
  { title: 'Freedom to choose', note: 'Time back for what matters most to you.' },
  { title: 'Wisdom years', note: 'People come to you for perspective.' },
  { title: 'Full circle', note: 'Looking back with clear eyes.' },
]

export interface Chapter {
  index: number
  from_age: number
  to_age: number
  from_date: string
  to_date: string
  title: string
  state: 'past' | 'current' | 'future'
  note: string
}

export function lifeChapters(birthIso: string, now: Date): Chapter[] {
  const b = parseIsoDate(birthIso)
  const age = ageOn(birthIso, now)
  return CHAPTERS.map((c, i) => {
    const fromAge = i * 7
    const toAge = fromAge + 6
    const from = new Date(b.getFullYear() + fromAge, b.getMonth(), b.getDate(), 12)
    const to = addDays(new Date(b.getFullYear() + fromAge + 7, b.getMonth(), b.getDate(), 12), -1)
    const state = age > toAge ? 'past' : age >= fromAge ? 'current' : 'future'
    return { index: i, from_age: fromAge, to_age: toAge, from_date: isoDate(from), to_date: isoDate(to), title: c.title, state, note: c.note }
  })
}

// ---------- pick a date ----------

export type Purpose = 'hard-talk' | 'ask' | 'launch' | 'sign' | 'travel' | 'first-meeting'

export const PURPOSE_LABEL: Record<Purpose, string> = {
  'hard-talk': 'A hard conversation',
  ask: 'Asking for something (a raise, a yes)',
  launch: 'Launching or announcing',
  sign: 'Signing an agreement',
  travel: 'Travel',
  'first-meeting': 'A first meeting',
}

export interface DatePick {
  date: string
  score: number
  window: Window | null
  why: string
}

export function pickDates(
  natal: NatalChart,
  purpose: Purpose,
  from: Date,
  days: number,
  place: { lat: number; lon: number } | undefined,
  style: ReadingStyle,
  count = 3,
): DatePick[] {
  const scored: { d: Date; s: number; r: DayReading; why: string }[] = []
  for (let i = 0; i < days; i++) {
    const d = addDays(startOfDay(from), i)
    const r = readDay(natal, d)
    let s = r.score
    let why = r.quality === 'strong' ? 'A strong day for you overall.' : 'A workable day.'
    const merc = r.factors.find((f) => f.natal === 'retrograde')
    const phase = moonPhaseAngle(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12))
    const waxing = phase < 180
    const good = (n: string) => r.factors.some((f) => f.natal === n && f.effect > 0) || r.factors.some((f) => f.transit === n && f.effect > 0)
    if (purpose === 'sign' && merc) s -= 25
    if (purpose === 'sign' && good('Saturn')) ((s += 6), (why = 'Solid footing for commitments.'))
    if (purpose === 'ask' && (good('Jupiter') || good('Venus'))) ((s += 10), (why = 'People are generous and open to a yes.'))
    if (purpose === 'hard-talk' && good('Mercury')) ((s += 10), (why = 'Your words land clearly.'))
    if (purpose === 'hard-talk' && r.factors.some((f) => f.transit === 'Mars' && f.effect < 0)) s -= 8
    if (purpose === 'launch') ((s += waxing ? 8 : -6), waxing && (why = 'The month is building, so new things catch on.'))
    if (purpose === 'travel' && merc) s -= 12
    if (purpose === 'first-meeting' && (good('Venus') || good('Moon'))) ((s += 8), (why = 'First impressions go well.'))
    if (d.getDay() === 0 || d.getDay() === 6) s -= purpose === 'travel' ? 0 : 6
    if (style === 'astro' && r.factors[0]) why += ` (${r.factors[0].transit} ${r.factors[0].type} natal ${r.factors[0].natal})`
    scored.push({ d, s, r, why })
  }
  return scored
    .sort((a, b) => b.s - a.s)
    .slice(0, count)
    .sort((a, b) => a.d.getTime() - b.d.getTime())
    .map((x) => ({
      date: isoDate(x.d),
      score: Math.max(0, Math.min(100, Math.round(x.s))),
      window: dayWindows(natal, x.d, place, style).best,
      why: x.why,
    }))
}

/** "YYYY-MM" for a date. */
export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}
