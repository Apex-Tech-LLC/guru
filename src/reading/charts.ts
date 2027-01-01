import type { AppData, Place } from '../types'
import { aspectBetween, type SignName } from '../engine/astro'
import { personChart, certainChart } from '../engine/synastry'
import { baZi, tuVi, relocate, MAIN_STARS_PLAIN } from '../engine/eastern'
import { ANIMALS_VI, BRANCHES_VI, STEMS_VI } from '../engine/lunar'
import { SIGN } from '../content/signs'
import { GLOSSARY } from '../content/terms'
import { CHART_WORDS, ELEMENT_WORDS, HOUSE_ENDINGS, PALACE_NAMES, POINT_ABOUT } from '../content/charts'

export interface WesternView {
  points: { id: string; lon: number; sign: SignName; mine: boolean }[]
  rising: number | null; top: number | null; houses: number[] | null
  links: { a: string; b: string; side: 'easy' | 'hard' }[]
  rows: { id: string; title: string; sub: string; text: string; house: string | null }[]
}
export interface TuviView {
  palaces: { branch: number; title: string; name: string; stars: string[]; own: boolean; later: boolean }[]
  animal: string; year: string; when: string
  rows: { id: string; title: string; sub: string; text: string }[]
}
export interface BaziView {
  pillars: { id: 'year' | 'month' | 'day' | 'hour'; title: string; stem: string; element: string; branch: string; animal: string; mine: boolean }[]
  units: { element: string; count: number }[]; text: string; missing: string | null
}
export interface PlaceView { id: string; place: string; text: string; source: string }

export function westernView(data: AppData): WesternView | null {
  const birth = data.profile.birth, raw = personChart({ birth })
  if (!raw || !birth) return null
  const chart = certainChart(raw, birth), links: WesternView['links'] = []
  const points = chart.points.filter(p => p.tier !== 'not_public')
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    const hit = aspectBetween(points[i].lon, points[j].lon)
    if (hit) links.push({ a: points[i].name, b: points[j].name, side: hit.rule.feel < 0 ? 'hard' : 'easy' })
  }
  return {
    points: points.map(p => ({ id: p.name, lon: p.lon, sign: p.sign, mine: ['Sun', 'Moon', 'Ascendant'].includes(p.name) })),
    rising: chart.asc ?? null, top: chart.mc ?? null, houses: chart.cusps ?? null, links,
    rows: points.map(p => {
      const c = SIGN[p.sign], name = p.name === 'Ascendant' ? 'Rising' : p.name
      const line = p.name === 'Sun' ? c.sunLine : p.name === 'Moon' ? c.moonLine : p.name === 'Ascendant' ? c.risingLine : GLOSSARY[p.sign]
      return { id: p.name, title: `${name} in ${p.sign}`, sub: POINT_ABOUT[p.name],
        text: line + (p.house ? ` ${CHART_WORDS.house.replace('{area}', HOUSE_ENDINGS[p.house - 1])}` : ''),
        house: p.house ? `${p.house}${p.house === 1 ? 'st' : p.house === 2 ? 'nd' : p.house === 3 ? 'rd' : 'th'} house` : null }
    }),
  }
}

export function tuviView(data: AppData): TuviView | null {
  const birth = data.profile.birth
  if (!birth?.date || birth.timeTier === 'not_public') return null
  const t = tuVi(birth.date, birth.time)
  if (!t) return null
  return { animal: t.animal, year: t.yearName,
    when: CHART_WORDS.lunar.replace('{day}', String(t.lunar.day)).replace('{month}', String(t.lunar.month))
      .replace('{leap}', t.lunar.leap ? CHART_WORDS.leap : '').replace('{cuc}', t.cuc).replace('{element}', t.napAm),
    palaces: t.palaces.map(p => ({ branch: p.branch, title: PALACE_NAMES[p.palace], name: p.palace, stars: p.stars, own: p.palace === 'Mệnh', later: p.isThan })),
    rows: t.palaces.map(p => ({ id: `palace-${p.branch}`, title: PALACE_NAMES[p.palace], sub: p.palace,
      text: p.stars.length ? CHART_WORDS.palace.replace('{stars}', p.stars.map(s => `${s} means ${MAIN_STARS_PLAIN[s]}`).join('; ')) : CHART_WORDS.borrowed })),
  }
}

export function baziView(data: AppData): BaziView | null {
  const birth = data.profile.birth, chart = personChart({ birth })
  if (!birth?.date || !chart) return null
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

export function placeViews(data: AppData, extra?: Place): PlaceView[] {
  const birth = data.profile.birth, chart = personChart({ birth })
  if (!birth || !chart?.hasTime || !birth.place) return []
  const places = [birth.place, data.profile.currentPlace, extra].filter((p): p is Place => !!p)
  const seen = new Set<string>()
  return places.filter(p => {
    const key = `${p.lat},${p.lon}`
    if (seen.has(key)) return false
    seen.add(key); return true
  }).map(p => {
    const r = relocate(chart.jd, p)
    return { id: `place-${p.lat}-${p.lon}`, place: p.name,
      text: CHART_WORDS.place.replace('{place}', p.name).replace('{meets}', SIGN[r.ascSign as SignName].meets.toLowerCase())
        .replace('{work}', SIGN[r.mcSign as SignName].drives),
      source: `${r.ascSign} Rising, Midheaven in ${r.mcSign}` }
  })
}
