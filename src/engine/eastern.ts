// Eastern readings: BaZi (four pillars), a Tử Vi palace chart with the
// fourteen main stars, and relocation (how a chart shifts in a new city).
// All of these are marked Estimated: the schools differ on details.
import type { Tier } from '../types'
import { anglesAt, bodyAt, jdFromDate as jdOfDate, norm, signOf } from './astro'
import {
  ANIMALS_VI,
  BRANCHES_VI,
  STEMS_VI,
  jdFromDate,
  solarToLunar,
  yearBranch,
  yearStem,
  type LunarDate,
} from './lunar'

export const ELEMENT_OF_STEM = ['Wood', 'Wood', 'Fire', 'Fire', 'Earth', 'Earth', 'Metal', 'Metal', 'Water', 'Water'] as const
export const ELEMENT_OF_BRANCH = ['Water', 'Earth', 'Wood', 'Wood', 'Earth', 'Fire', 'Fire', 'Earth', 'Metal', 'Metal', 'Earth', 'Water'] as const
export type Element5 = (typeof ELEMENT_OF_STEM)[number]

export const ELEMENT_VI: Record<Element5, string> = { Wood: 'Mộc', Fire: 'Hỏa', Earth: 'Thổ', Metal: 'Kim', Water: 'Thủy' }

export interface Pillar {
  label: string
  stem: number
  branch: number
  name: string
  element: Element5
  tier: Tier
}

function pillar(label: string, stem: number, branch: number, tier: Tier): Pillar {
  const s = ((stem % 10) + 10) % 10
  const b = ((branch % 12) + 12) % 12
  return { label, stem: s, branch: b, name: `${STEMS_VI[s]} ${BRANCHES_VI[b]}`, element: ELEMENT_OF_STEM[s], tier }
}

export interface BaZi {
  pillars: Pillar[]
  dayMaster: Element5
  counts: Record<Element5, number>
  strongest: Element5
  weakest: Element5
  note: string
}

const ELEMENT_PLAIN: Record<Element5, string> = {
  Wood: 'growth, planning and patience',
  Fire: 'warmth, visibility and drive',
  Earth: 'steadiness, care and follow-through',
  Metal: 'clarity, rules and clean decisions',
  Water: 'thinking, adapting and listening',
}

/**
 * Four pillars. The BaZi year starts at Lập Xuân (the Sun at 315 degrees,
 * about 4 February), not at the lunar new year; months follow the solar terms.
 */
export function baZi(dateIso: string, time: string | undefined, utcOffset: number): BaZi {
  const [y, m, d] = dateIso.split('-').map(Number)
  const [hh, mm] = (time ?? '12:00').split(':').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d, hh, mm) - utcOffset * 3600000)
  const sun = bodyAt('Sun', jdOfDate(utc)).lon
  // Before Lập Xuân in Jan/Feb still counts as the previous year.
  const baziYear = m <= 2 && (sun < 315 && sun > 270) ? y - 1 : y
  const ys = yearStem(baziYear)
  const yb = yearBranch(baziYear)
  const monthIdx = Math.floor(norm(sun - 315) / 30) // 0 = Dần month
  const ms = ((ys % 5) * 2 + 2 + monthIdx) % 10
  const mb = (2 + monthIdx) % 12
  // Day pillar from the day number; a birth at 23:00 or later belongs to the next day.
  const jdn = jdFromDate(d, m, y) + (hh >= 23 ? 1 : 0)
  const dayIdx = (jdn + 49) % 60
  const ds = dayIdx % 10
  const db = dayIdx % 12
  const pillars = [pillar('Year', ys, yb, 'estimated'), pillar('Month', ms, mb, 'estimated'), pillar('Day', ds, db, 'estimated')]
  if (time) {
    const hb = Math.floor((hh + 1) / 2) % 12
    const hs = ((ds % 5) * 2 + hb) % 10
    pillars.push(pillar('Hour', hs, hb, 'estimated'))
  }
  const counts: Record<Element5, number> = { Wood: 0, Fire: 0, Earth: 0, Metal: 0, Water: 0 }
  for (const p of pillars) {
    counts[ELEMENT_OF_STEM[p.stem]]++
    counts[ELEMENT_OF_BRANCH[p.branch]]++
  }
  const order = (Object.keys(counts) as Element5[]).sort((a, b) => counts[b] - counts[a])
  const dayMaster = ELEMENT_OF_STEM[ds]
  return {
    pillars,
    dayMaster,
    counts,
    strongest: order[0],
    weakest: order[order.length - 1],
    note: `Your day element is ${dayMaster} (${ELEMENT_VI[dayMaster]}): ${ELEMENT_PLAIN[dayMaster]}. You have most ${order[0]} and least ${order[order.length - 1]}, so people and seasons with ${order[order.length - 1]} tend to round you out.`,
  }
}

// ---------- Tử Vi ----------

export const PALACES = [
  'Mệnh',
  'Phụ Mẫu',
  'Phúc Đức',
  'Điền Trạch',
  'Quan Lộc',
  'Nô Bộc',
  'Thiên Di',
  'Tật Ách',
  'Tài Bạch',
  'Tử Tức',
  'Phu Thê',
  'Huynh Đệ',
]
export const PALACE_PLAIN: Record<string, string> = {
  Mệnh: 'You',
  'Phụ Mẫu': 'Parents',
  'Phúc Đức': 'Inner peace and family luck',
  'Điền Trạch': 'Home and property',
  'Quan Lộc': 'Career',
  'Nô Bộc': 'Friends and team',
  'Thiên Di': 'Travel and the outside world',
  'Tật Ách': 'Health',
  'Tài Bạch': 'Money',
  'Tử Tức': 'Children and projects',
  'Phu Thê': 'Partner',
  'Huynh Đệ': 'Siblings',
}

const NAP_AM = [
  'Kim', 'Hỏa', 'Mộc', 'Thổ', 'Kim', 'Hỏa', 'Thủy', 'Thổ', 'Kim', 'Mộc',
  'Thủy', 'Thổ', 'Hỏa', 'Mộc', 'Thủy', 'Kim', 'Hỏa', 'Mộc', 'Thổ', 'Kim',
  'Hỏa', 'Thủy', 'Thổ', 'Kim', 'Mộc', 'Thủy', 'Thổ', 'Hỏa', 'Mộc', 'Thủy',
]
const CUC: Record<string, number> = { Thủy: 2, Mộc: 3, Kim: 4, Thổ: 5, Hỏa: 6 }
const CUC_NAME: Record<number, string> = { 2: 'Thủy Nhị Cục', 3: 'Mộc Tam Cục', 4: 'Kim Tứ Cục', 5: 'Thổ Ngũ Cục', 6: 'Hỏa Lục Cục' }

/** Index in the 60 cycle from a stem and branch of the same parity. */
export function sexagenary(stem: number, branch: number): number {
  return (((6 * stem - 5 * branch) % 60) + 60) % 60
}

export function napAm(stem: number, branch: number): string {
  return NAP_AM[Math.floor(sexagenary(stem, branch) / 2)]
}

export const MAIN_STARS_PLAIN: Record<string, string> = {
  'Tử Vi': 'leadership and standing',
  'Thiên Cơ': 'planning and quick wits',
  'Thái Dương': 'giving, public life',
  'Vũ Khúc': 'money sense and grit',
  'Thiên Đồng': 'ease and good nature',
  'Liêm Trinh': 'principle and drive',
  'Thiên Phủ': 'keeping and protecting',
  'Thái Âm': 'care, home and savings',
  'Tham Lang': 'appetite and charm',
  'Cự Môn': 'debate and careful words',
  'Thiên Tướng': 'fairness and support',
  'Thiên Lương': 'mentoring and protection',
  'Thất Sát': 'courage and bold moves',
  'Phá Quân': 'breaking and rebuilding',
}

export interface TuViPalace {
  branch: number
  branchName: string
  stemName: string
  palace: string
  plain: string
  stars: string[]
  isThan: boolean
}

export interface TuVi {
  lunar: LunarDate
  yearName: string
  animal: string
  menhBranch: number
  thanBranch: number
  cuc: string
  napAm: string
  palaces: TuViPalace[]
  menhStars: string[]
  note: string
  tier: Tier
}

function mod12(n: number): number {
  return ((n % 12) + 12) % 12
}

/**
 * Tử Vi chart from a Western date and local clock time. Needs the hour, so
 * without a birth time it returns null. Uses the Vietnam calendar (UTC+7).
 */
export function tuVi(dateIso: string, time: string | undefined): TuVi | null {
  if (!time) return null
  const [y, m, d] = dateIso.split('-').map(Number)
  const [hh] = time.split(':').map(Number)
  // A birth at 23:00 or later is the Tý hour of the next lunar day.
  let jd = jdFromDate(d, m, y)
  if (hh >= 23) jd += 1
  const date = jdToYmd(jd)
  const lunar = solarToLunar(date[0], date[1], date[2], 7)
  const hourBranch = Math.floor((hh + 1) / 2) % 12
  // A leap month counts as the month it repeats.
  const lm = lunar.month
  const menh = mod12(2 + (lm - 1) - hourBranch)
  const than = mod12(2 + (lm - 1) + hourBranch)
  const ys = yearStem(lunar.year)
  const yb = yearBranch(lunar.year)
  // Stem of the Dần palace from the year stem, then forward.
  const danStem = [2, 4, 6, 8, 0][ys % 5]
  const stemOf = (branch: number) => (danStem + mod12(branch - 2)) % 10
  const menhStem = stemOf(menh)
  const napam = napAm(menhStem, menh)
  const cuc = CUC[napam]

  // Tử Vi star position from the lunar day and the cục number.
  let x = 0
  while ((lunar.day + x) % cuc !== 0) x++
  const q = (lunar.day + x) / cuc
  let tv = 2 + q - 1
  tv = x % 2 === 1 ? tv - x : tv + x
  tv = mod12(tv)
  const tp = mod12(4 - tv)
  const place: Record<number, string[]> = {}
  const put = (b: number, s: string) => {
    const k = mod12(b)
    ;(place[k] ??= []).push(s)
  }
  put(tv, 'Tử Vi')
  put(tv - 1, 'Thiên Cơ')
  put(tv - 3, 'Thái Dương')
  put(tv - 4, 'Vũ Khúc')
  put(tv - 5, 'Thiên Đồng')
  put(tv - 8, 'Liêm Trinh')
  put(tp, 'Thiên Phủ')
  put(tp + 1, 'Thái Âm')
  put(tp + 2, 'Tham Lang')
  put(tp + 3, 'Cự Môn')
  put(tp + 4, 'Thiên Tướng')
  put(tp + 5, 'Thiên Lương')
  put(tp + 6, 'Thất Sát')
  put(tp + 10, 'Phá Quân')

  const palaces: TuViPalace[] = []
  for (let i = 0; i < 12; i++) {
    const branch = mod12(menh + i)
    palaces.push({
      branch,
      branchName: BRANCHES_VI[branch],
      stemName: STEMS_VI[stemOf(branch)],
      palace: PALACES[i],
      plain: PALACE_PLAIN[PALACES[i]],
      stars: place[branch] ?? [],
      isThan: branch === than,
    })
  }
  const menhStars = place[menh] ?? []
  // An empty Mệnh borrows the stars of the opposite palace.
  const borrowed = menhStars.length ? menhStars : place[mod12(menh + 6)] ?? []
  const starText = borrowed.map((s) => `${s} (${MAIN_STARS_PLAIN[s]})`).join(' and ')
  return {
    lunar,
    yearName: `${STEMS_VI[ys]} ${BRANCHES_VI[yb]}`,
    animal: ANIMALS_VI[yb],
    menhBranch: menh,
    thanBranch: than,
    cuc: CUC_NAME[cuc],
    napAm: napam,
    palaces,
    menhStars,
    note: borrowed.length
      ? `${menhStars.length ? 'Your Mệnh (self) palace holds' : 'Your Mệnh palace is empty, so it borrows from across the chart:'} ${starText}.`
      : 'Your Mệnh palace has no main star.',
    tier: 'estimated',
  }
}

function jdToYmd(jd: number): [number, number, number] {
  // Local copy to avoid a name clash with the lunar export.
  const a = jd + 32044
  const b = Math.floor((4 * a + 3) / 146097)
  const c = a - Math.floor((b * 146097) / 4)
  const d = Math.floor((4 * c + 3) / 1461)
  const e = c - Math.floor((1461 * d) / 4)
  const m = Math.floor((5 * e + 2) / 153)
  return [e - Math.floor((153 * m + 2) / 5) + 1, m + 3 - 12 * Math.floor(m / 10), b * 100 + d - 4800 + Math.floor(m / 10)]
}

// ---------- relocation ----------

export interface Relocation {
  place: string
  asc: number
  mc: number
  ascSign: string
  mcSign: string
  text: string
}

const RISING_FEEL: Record<string, string> = {
  Fire: 'people meet a more direct, energetic you',
  Earth: 'you come across as steady and practical',
  Air: 'you come across as social and easy to talk to',
  Water: 'you come across as warm and perceptive',
}
const MC_FEEL: Record<string, string> = {
  Fire: 'work rewards initiative and leading from the front',
  Earth: 'work rewards reliability and building slowly',
  Air: 'work rewards ideas, writing and networks',
  Water: 'work rewards care, intuition and loyalty',
}

/** The birth moment re-cast for another city: same instant, new rising sign and midheaven. */
export function relocate(birthJdUT: number, place: { name: string; lat: number; lon: number }): Relocation {
  // Convert the Julian date back to a JS date (JD 2440587.5 = 1970-01-01).
  const when = new Date((birthJdUT - 2440587.5) * 86400000)
  const a = anglesAt(when, place.lat, place.lon)
  const as = signOf(a.asc)
  const mc = signOf(a.mc)
  return {
    place: place.name,
    asc: a.asc,
    mc: a.mc,
    ascSign: as.name,
    mcSign: mc.name,
    text: `In ${place.name.split(',')[0]}, ${RISING_FEEL[as.element]}, and ${MC_FEEL[mc.element]}.`,
  }
}
