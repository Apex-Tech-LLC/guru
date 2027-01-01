// How you and another person fit, read through the right lens. Workplace
// people get work advice only: no romance wording, no scores, no couple view.
import type { BirthData, Fact, Framing, Person, ReadingStyle, Tier } from '../types'
import {
  ASPECT_PLAIN,
  aspectBetween,
  birthInputFrom,
  bodyAt,
  jdFromDate,
  knownOffset,
  natalChart,
  point,
  signOf,
  type NatalChart,
  type SignInfo,
} from './astro'
import { addDays, fullDate, isoDate, monthName, parseIsoDate } from './dates'
import { firstName, possessive } from './names'
import { ROLE_LABEL, allowsCoupleView, allowsScore, framingFor, guardSections, pronouns, type Section } from './framing'
import { weakestTier } from './tiers'

const charts = new Map<string, NatalChart | null>()
export function personChart(p: Pick<Person, 'birth'>): NatalChart | null {
  if (p.birth?.dateTier === 'not_public') return null
  const input = birthInputFrom(p.birth)
  if (!input) return null
  if (input.timeTier === 'not_public' || !p.birth?.place) input.time = undefined
  const key = JSON.stringify(input)
  if (charts.has(key)) return charts.get(key)!
  try {
    const chart = natalChart(input)
    if (charts.size >= 64) charts.delete(charts.keys().next().value!)
    charts.set(key, chart)
    return chart
  } catch {
    return null
  }
}

/** Unknown time covers the whole civil day, or every possible birth zone. */
export function certainChart(chart: NatalChart, birth: Partial<BirthData>): NatalChart {
  const input = birthInputFrom(birth)!
  if (chart.hasTime && birth.timeTier !== 'not_public' && birth.place && knownOffset(input) !== undefined) return chart
  const [y, m, d] = birth.date!.split('-').map(Number)
  const start = Date.UTC(y, m - 1, d)
  const a = knownOffset({ ...input, time: '00:00' })
  const next = addDays(parseIsoDate(birth.date!), 1)
  const nextIso = isoDate(next)
  const b = knownOffset({ ...input, date: nextIso, time: '00:00' })
  const from = new Date(start - (a ?? 14) * 3600000)
  const until = new Date(start + 86400000 - (b ?? -12) * 3600000 - 1)
  const points = chart.points.filter(p => p.tier !== 'not_public' && p.name !== 'Ascendant' && p.name !== 'Midheaven')
    .filter(p => signOf(bodyAt(p.name, jdFromDate(from)).lon).name === p.sign && signOf(bodyAt(p.name, jdFromDate(until)).lon).name === p.sign)
    .map(({ house: _house, ...p }) => p)
  return { ...chart, hasTime: false, asc: undefined, mc: undefined, cusps: undefined, points }
}

const monthDaySigns = new Map<string, SignInfo | null>()
/** Use the entire supported birth-year range and all possible time zones. */
export function certainSunFromMonthDay(md: string): SignInfo | null {
  if (monthDaySigns.has(md)) return monthDaySigns.get(md)!
  const [m, d] = md.split('-').map(Number)
  if (!/^\d{2}-\d{2}$/.test(md) || m < 1 || m > 12 || d < 1 || d > new Date(2000, m, 0).getDate()) return null
  let result: SignInfo | null = null
  for (let y = 1900; y <= 2100; y++) {
    if (d > new Date(y, m, 0).getDate()) continue
    for (const ms of [Date.UTC(y, m - 1, d) - 14 * 3600000, Date.UTC(y, m - 1, d + 1) + 12 * 3600000 - 1]) {
      const sign = signOf(bodyAt('Sun', jdFromDate(new Date(ms))).lon)
      if (result && result.name !== sign.name) { monthDaySigns.set(md, null); return null }
      result = sign
    }
  }
  monthDaySigns.set(md, result)
  return result
}

export interface PersonSigns {
  sun?: { sign: SignInfo; tier: Tier }
  moon?: { sign: SignInfo; tier: Tier }
  rising?: { sign: SignInfo; tier: Tier }
}

export function personSigns(p: Pick<Person, 'birth'>, chart = personChart(p)): PersonSigns {
  if (p.birth?.dateTier === 'not_public') return {}
  if (chart) {
    chart = certainChart(chart, p.birth!)
    const sun = point(chart, 'Sun')
    const moon = point(chart, 'Moon')
    const asc = point(chart, 'Ascendant')
    return {
      sun: sun && sun.tier !== 'not_public' ? { sign: signOf(sun.lon), tier: sun.tier } : undefined,
      moon: moon && moon.tier !== 'not_public' ? { sign: signOf(moon.lon), tier: moon.tier } : undefined,
      rising: asc && asc.tier !== 'not_public' ? { sign: signOf(asc.lon), tier: asc.tier } : undefined,
    }
  }
  const md = p.birth?.monthDay
  if (md) {
    const sign = certainSunFromMonthDay(md)
    return sign ? { sun: { sign, tier: 'estimated' } } : {}
  }
  return {}
}

/** "Needs their birth time" style wording for a missing rising sign. */
export function missingRising(owner: 'you' | Person): string {
  if (owner === 'you') return 'Needs your birth time'
  return `Needs ${pronouns(owner.pronoun).poss} birth time`
}

export function personFacts(p: Person): Fact[] {
  const s = personSigns(p)
  const facts: Fact[] = [{ label: 'Role', value: ROLE_LABEL[p.role] + (p.org ? ` at ${p.org}` : ''), tier: 'verified' }]
  if (p.birth?.date) facts.push({ label: 'Birthday', value: fullDate(p.birth.date), tier: p.birth.dateTier ?? 'estimated' })
  else if (p.birth?.monthDay) {
    const [m, d] = p.birth.monthDay.split('-').map(Number)
    facts.push({ label: 'Birthday', value: `${d} ${monthName(m - 1)} (year unknown)`, tier: p.birth.dateTier ?? 'estimated' })
  } else facts.push({ label: 'Birthday', value: 'Not known yet', tier: 'not_public' })
  if (p.birth?.date || p.birth?.monthDay) facts.push(
    s.sun
      ? { label: 'Sun sign', value: s.sun.sign.name, tier: s.sun.tier }
      : { label: 'Sun sign', value: p.birth?.monthDay ? 'Needs the birth year' : 'Needs a birthday and time', tier: 'not_public' },
  )
  if (p.birth?.date || p.birth?.monthDay) facts.push(
    s.moon
      ? { label: 'Moon sign', value: s.moon.sign.name, tier: s.moon.tier }
      : { label: 'Moon sign', value: p.birth?.date ? 'Needs the birth time and city' : 'Needs a full birth date', tier: 'not_public' },
  )
  if (p.birth?.date || p.birth?.monthDay) facts.push(
    s.rising
      ? { label: 'Rising sign', value: s.rising.sign.name, tier: s.rising.tier }
      : { label: 'Rising sign', value: missingRising(p), tier: 'not_public' },
  )
  if (p.birth?.place) facts.push({ label: 'Birth place', value: p.birth.place.name, tier: p.birth.placeTier ?? 'estimated' })
  return facts
}

/** "How they tick" lines: what the user wrote first, then lines from the chart. */
export function howTheyTick(p: Person, style: ReadingStyle = 'plain'): string[] {
  const s = personSigns(p)
  const out = [...p.manual]
  if (s.sun) out.push(style === 'astro' ? `${s.sun.sign.name} Sun: ${s.sun.sign.tick}` : s.sun.sign.tick)
  if (s.moon && s.moon.tier !== 'not_public')
    out.push(
      style === 'astro'
        ? `${s.moon.sign.name} Moon: ${cap(s.moon.sign.moon)}.`
        : `Under stress, ${pronouns(p.pronoun).subj} ${s.moon.sign.moon.replace(/^needs/, pronouns(p.pronoun).verbS ? 'needs' : 'need')}.`,
    )
  if (s.sun) out.push(`Best way to tell ${pronouns(p.pronoun).obj} things: ${lower(s.sun.sign.comms)}`)
  return [...p.manual, ...unique(out.slice(p.manual.length)).filter(line => !p.manual.includes(line))]
}

/** The single line shown on a prep card. */
export function tickLine(p: Person, style: ReadingStyle = 'plain'): string {
  return howTheyTick(p, style)[0] ?? 'Add a note after you meet to teach GURU how they work.'
}

export function lastNote(p: Person): string | null {
  if (!p.notes.length) return null
  return [...p.notes].sort((a, b) => b.at.localeCompare(a.at))[0].text
}

const WORK_MOVE: Record<SignInfo['element'], string> = {
  Fire: 'Lead with the goal and a clear yes-or-no ask. Keep it short.',
  Earth: 'Bring one number and one date. Let them take a day to decide.',
  Air: 'Give two options and the reason for each. Leave room to talk it through.',
  Water: 'Ask how it is landing before you push the plan. Follow up in writing.',
}
const PERSONAL_MOVE: Record<SignInfo['element'], string> = {
  Fire: 'Suggest something to do together rather than a long talk.',
  Earth: 'Show up on time and keep the plan simple.',
  Air: 'Send a message about something you know they are into.',
  Water: 'Check in on how they are, and mean it.',
}

/** One move for the next meeting. Always workplace-safe for work roles. */
export function nextMove(p: Person): string {
  const s = personSigns(p)
  const framing = framingFor(p.role)
  if (!s.sun) return framing === 'workplace' ? 'Send a short agenda the day before.' : 'Ask one real question and listen.'
  return framing === 'workplace' ? WORK_MOVE[s.sun.sign.element] : PERSONAL_MOVE[s.sun.sign.element]
}

const ELEMENT_FIT: Record<string, { work: string; personal: string; score: number }> = {
  same: { work: 'You think alike, so agree early on who owns what.', personal: 'You get each other quickly.', score: 74 },
  'Fire-Air': { work: 'Ideas move fast between you. Write down who does what.', personal: 'Easy, lively company.', score: 70 },
  'Earth-Water': { work: 'A steady pair. Good for long projects.', personal: 'A calm, loyal bond.', score: 70 },
  'Fire-Earth': { work: 'One pushes, one checks. Agree on dates up front.', personal: 'Different speeds. Meet in the middle.', score: 54 },
  'Air-Water': { work: 'One thinks, one feels. Put the facts and the people side by side.', personal: 'Take time to really listen.', score: 54 },
  'Fire-Water': { work: 'Pace differs. Give notice before big changes.', personal: 'Strong feelings both ways. Go gently.', score: 48 },
  'Air-Earth': { work: 'Ideas meet practice. Turn every idea into a next step.', personal: 'Different rhythms. Plan ahead together.', score: 50 },
}

function elementFit(a: SignInfo['element'], b: SignInfo['element']) {
  if (a === b) return ELEMENT_FIT.same
  return ELEMENT_FIT[`${a}-${b}`] ?? ELEMENT_FIT[`${b}-${a}`]
}

export interface CrossAspect {
  mine: string
  theirs: string
  type: string
  orb: number
  feel: number
}

export function crossAspects(me: NatalChart, them: NatalChart): CrossAspect[] {
  const names = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Ascendant']
  const out: CrossAspect[] = []
  for (const a of me.points.filter((x) => names.includes(x.name))) {
    for (const b of them.points.filter((x) => names.includes(x.name))) {
      if (b.tier === 'not_public') continue
      const hit = aspectBetween(a.lon, b.lon, 0.8)
      if (hit) out.push({ mine: a.name, theirs: b.name, type: hit.rule.type, orb: hit.orb, feel: hit.rule.feel })
    }
  }
  return out.sort((x, y) => x.orb - y.orb)
}

export interface Reading {
  framing: Framing
  lensLabel: string
  lensNote: string
  sections: Section[]
  /** Only for non-workplace people. */
  score?: number
  coupleView: boolean
  move: string
  tier: Tier
  aspects: CrossAspect[]
}

const ROMANCE_SECTION = (name: string): Section => ({
  title: 'Romance',
  text: `How love and attraction flow between you and ${name}.`,
  kind: 'romance',
})

/** The full reading, already passed through the workplace guard. */
export function reading(me: NatalChart | null, p: Person, style: ReadingStyle = 'plain'): Reading {
  const framing = framingFor(p.role)
  const pr = pronouns(p.pronoun)
  const first = firstName(p.name)
  const theirChart = personChart(p)
  const theirs = personSigns(p, theirChart)
  const mySun = me ? signOf(point(me, 'Sun')!.lon) : undefined
  const sections: Section[] = []
  let score: number | undefined
  let tier: Tier = 'not_public'
  if (mySun && theirs.sun) {
    const fit = elementFit(mySun.element, theirs.sun.sign.element)
    tier = weakestTier(theirs.sun.tier, 'estimated')
    sections.push({
      title: framing === 'workplace' ? 'How you work together' : 'How you get on',
      text:
        style === 'astro'
          ? `Your ${mySun.name} Sun and ${pr.poss} ${theirs.sun.sign.name} Sun (${mySun.element} and ${theirs.sun.sign.element}): ${framing === 'workplace' ? fit.work : fit.personal}`
          : framing === 'workplace'
            ? fit.work
            : fit.personal,
      kind: framing === 'workplace' ? 'work' : 'personal',
    })
    score = fit.score
  } else {
    sections.push({
      title: framing === 'workplace' ? 'How you work together' : 'How you get on',
      text: `Add {namePoss} birthday to see how you fit. Until then GURU learns from your notes.`,
      kind: framing === 'workplace' ? 'work' : 'personal',
    })
  }
  if (theirs.sun) {
    sections.push({
      title: framing === 'workplace' ? 'Giving feedback' : 'Talking things through',
      text: theirs.sun.sign.comms,
      kind: framing === 'workplace' ? 'work' : 'personal',
    })
  }
  if (theirs.moon && theirs.moon.tier !== 'not_public') {
    sections.push({
      title: 'Under pressure',
      text: `${pr.Subj} ${theirs.moon.sign.moon.replace(/^needs/, pr.verbS ? 'needs' : 'need')}.`,
      kind: framing === 'workplace' ? 'work' : 'personal',
    })
  }
  const aspects = me && theirChart ? crossAspects(me, theirChart) : []
  if (aspects[0]) {
    const a = aspects[0]
    const plainEasy = framing === 'workplace' ? 'You find a shared rhythm easily on joint work.' : 'There is an easy pull between you.'
    const plainHard = framing === 'workplace' ? 'You can clash on pace. Agree the plan in writing.' : 'You can rub each other the wrong way. Name it early.'
    sections.push({
      title: 'Strongest link',
      text:
        style === 'astro'
          ? `Your ${a.mine} ${ASPECT_PLAIN[a.type as keyof typeof ASPECT_PLAIN]} ${pr.poss} ${a.theirs} (${a.orb.toFixed(1)}° orb).`
          : a.feel >= 0
            ? plainEasy
            : plainHard,
      kind: framing === 'workplace' ? 'work' : 'personal',
    })
  }
  if (framing === 'romantic') sections.push(ROMANCE_SECTION(first))

  const guarded = guardSections(sections, framing).map(section => ({ ...section,
    text: section.text.replaceAll('{namePoss}', () => possessive(first)).replaceAll('{name}', () => first) }))
  const lensLabel = framing === 'workplace' ? 'Work advice only' : framing === 'family' ? 'Family' : framing === 'romantic' ? 'Partner' : 'Personal'
  const lensNote =
    framing === 'workplace'
      ? `${first} is ${p.role === 'report' ? 'on your team' : `your ${ROLE_LABEL[p.role].toLowerCase()}`}, so GURU gives work advice only.`
      : framing === 'romantic'
        ? `${first} is your ${ROLE_LABEL[p.role].toLowerCase()}, so GURU can show the couple view.`
        : `${first} is ${p.role === 'other' ? 'someone you know' : `your ${ROLE_LABEL[p.role].toLowerCase()}`}, so GURU keeps it personal and friendly.`
  return {
    framing,
    lensLabel,
    lensNote,
    sections: guarded,
    score: allowsScore(framing) ? score : undefined,
    coupleView: allowsCoupleView(framing),
    move: nextMove(p),
    tier,
    aspects: framing === 'workplace' ? aspects.filter((a) => a.theirs !== 'Venus' && a.mine !== 'Venus') : aspects,
  }
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
function lower(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1)
}
function unique<T>(a: T[]): T[] {
  return [...new Set(a)]
}
