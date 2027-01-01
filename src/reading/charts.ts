import type { AppData, Place } from '../types'
import { aspectBetween, signOf, type SignName } from '../engine/astro'
import { personChart, certainChart } from '../engine/synastry'
import { baZi, tuVi, relocate, MAIN_STARS_PLAIN } from '../engine/eastern'
import { ANIMALS_VI, BRANCHES_VI, STEMS_VI } from '../engine/lunar'
import { SIGN } from '../content/signs'
import { CHART_WORDS, ELEMENT_WORDS, HOUSE_WORDS, PALACE_NAMES, PLACE_LINES, PLANET_LINES, POINT_ABOUT, SLOW_LINES } from '../content/charts'
import { cap } from './shared'

/** Every chart is read in rows like these: what it is about, what it says, and where that comes from. */
export interface ChartRow { id: string; title: string; text: string; source: string }
export interface WesternView {
  points: { id: string; lon: number; sign: SignName; mine: boolean }[]
  rising: number | null; top: number | null; houses: number[] | null
  links: { a: string; b: string; side: 'easy' | 'hard' }[]
  rows: ChartRow[]; slow: { note: string; rows: ChartRow[] }
}
export interface TuviView {
  palaces: { branch: number; title: string; name: string; stars: string[]; own: boolean; later: boolean }[]
  animal: string; year: string; when: string; cuc: string
  rows: ChartRow[]
}
export interface BaziView {
  pillars: { id: 'year' | 'month' | 'day' | 'hour'; title: string; stem: string; element: string; branch: string; animal: string; mine: boolean }[]
  units: { element: string; count: number }[]; text: string; missing: string | null
}

const READ = ['Sun', 'Moon', 'Ascendant', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Midheaven'], SLOW = ['Uranus', 'Neptune', 'Pluto']
const nth = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`

export function westernView(data: AppData): WesternView | null {
  const birth = data.profile.birth, raw = personChart({ birth })
  if (!raw || !birth) return null
  const chart = certainChart(raw, birth), links: WesternView['links'] = []
  const points = chart.points.filter(p => p.tier !== 'not_public')
  // The lines of the wheel: two planets that stand apart. Two slow ones stand like that for everybody of the same age.
  const planets = points.filter(p => !['Ascendant', 'Midheaven'].includes(p.name))
  for (let i = 0; i < planets.length; i++) for (let j = i + 1; j < planets.length; j++) {
    const a = planets[i], b = planets[j], hit = aspectBetween(a.lon, b.lon)
    if (hit?.rule.angle && !(SLOW.includes(a.name) && SLOW.includes(b.name))) links.push({ a: a.name, b: b.name, side: hit.rule.feel < 0 ? 'hard' : 'easy' })
  }
  const rows = (names: string[]): ChartRow[] => names.flatMap(name => {
    const p = points.find(p => p.name === name)
    if (!p) return []
    const c = SIGN[p.sign], line = name === 'Sun' ? c.sunLine : name === 'Moon' ? c.moonLine : name === 'Ascendant' ? c.risingLine
      : SLOW_LINES[name as keyof typeof SLOW_LINES] ?? PLANET_LINES[name as keyof typeof PLANET_LINES][p.sign]
    return [{ id: name, title: POINT_ABOUT[name], text: line,
      source: `${name === 'Ascendant' ? `${p.sign} Rising` : `${name} in ${p.sign}`}${p.house ? `, ${nth(p.house)} house: ${HOUSE_WORDS[p.house - 1]}` : ''}` }]
  })
  return {
    points: points.map(p => ({ id: p.name, lon: p.lon, sign: p.sign, mine: ['Sun', 'Moon', 'Ascendant'].includes(p.name) })),
    rising: chart.asc ?? null, top: chart.mc ?? null, houses: chart.cusps ?? null, links,
    rows: rows(READ), slow: { note: CHART_WORDS.slow + (chart.cusps ? ` ${CHART_WORDS.slowHouse}` : ''), rows: rows(SLOW) },
  }
}

export function tuviView(data: AppData): TuviView | null {
  const birth = data.profile.birth
  if (!birth?.date || birth.dateTier === 'not_public' || birth.timeTier === 'not_public') return null
  const t = tuVi(birth.date, birth.time)
  if (!t) return null
  const hour = ANIMALS_VI[Math.floor((Number(birth.time!.split(':')[0]) + 1) / 2) % 12]
  return { animal: t.animal, year: t.yearName, cuc: t.cuc,
    when: CHART_WORDS.lunar.replace('{day}', String(t.lunar.day)).replace('{month}', String(t.lunar.month))
      .replace('{leap}', t.lunar.leap ? CHART_WORDS.leap : '').replace('{hour}', hour),
    palaces: t.palaces.map(p => ({ branch: p.branch, title: PALACE_NAMES[p.palace], name: p.palace, stars: p.stars, own: p.palace === 'Mệnh', later: p.isThan })),
    rows: t.palaces.map(p => ({ id: `palace-${p.branch}`, title: PALACE_NAMES[p.palace], source: `${p.palace}: ${p.stars.length ? p.stars.join(', ') : 'no main star'}`,
      text: p.stars.length ? `${cap(p.stars.map(s => MAIN_STARS_PLAIN[s]).join(', '))}.` : CHART_WORDS.borrowed.replace('{opposite}', () => PALACE_NAMES[t.palaces.find(other => other.branch === (p.branch + 6) % 12)!.palace]) })),
  }
}

export function baziView(data: AppData): BaziView | null {
  const birth = data.profile.birth, chart = personChart({ birth })
  if (!birth?.date || birth.dateTier === 'not_public' || !chart) return null
  const time = birth.timeTier !== 'not_public' ? birth.time : undefined
  const z = baZi(birth.date, time, chart.utcOffset)
  return {
    pillars: z.pillars.map(p => ({ id: p.label.toLowerCase() as BaziView['pillars'][number]['id'], title: p.label,
      stem: STEMS_VI[p.stem], element: p.element, branch: BRANCHES_VI[p.branch], animal: ANIMALS_VI[p.branch], mine: p.label === 'Day' })),
    units: Object.entries(z.counts).map(([element, count]) => ({ element, count })),
    text: CHART_WORDS.bazi.replace('{element}', z.dayMaster).replace('{meaning}', ELEMENT_WORDS[z.dayMaster])
      .replace('{most}', z.strongest).replaceAll('{least}', z.weakest),
    missing: time ? null : CHART_WORDS.hourMissing,
  }
}

export function placeViews(data: AppData, extra?: Place): ChartRow[] {
  const birth = data.profile.birth, chart = personChart({ birth })
  if (!birth || !chart?.hasTime || !birth.place) return []
  const places = [extra, birth.place, data.profile.currentPlace].filter((p): p is Place => !!p)
  const same = (a: Place, b?: Place) => !!b && a.lat === b.lat && a.lon === b.lon
  const seen = new Set<string>()
  return places.filter(p => {
    const key = `${p.lat},${p.lon}`
    if (seen.has(key)) return false
    seen.add(key); return true
  }).map(p => {
    const r = relocate(chart.jd, p)
    const born = same(p, birth.place), live = same(p, data.profile.currentPlace)
    return { id: `place-${p.lat}-${p.lon}`, title: `${p.name}${born && live ? ', where you were born and live now' : born ? ', where you were born' : live ? ', where you live now' : ''}`,
      text: `${PLACE_LINES.rising[signOf(r.asc).element]} ${PLACE_LINES.midheaven[signOf(r.mc).element]}`,
      source: `${r.ascSign} Rising, Midheaven in ${r.mcSign}` }
  })
}
