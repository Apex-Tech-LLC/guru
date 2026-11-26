// Lunar (âm lịch) and Western (dương lịch) dates, both ways.
// Based on Ho Ngoc Duc's published algorithm for the Vietnamese and Chinese
// calendars. Vietnam reckons at UTC+7 and China at UTC+8, which is why a few
// years (for example 1985) start the new year on different days.

const PI = Math.PI

export function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = Math.floor((14 - mm) / 12)
  const y = yy + 4800 - a
  const m = mm + 12 * a - 3
  let jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045
  if (jd < 2299161) jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083
  return jd
}

export function jdToDate(jd: number): [number, number, number] {
  let a: number, b: number, c: number
  if (jd > 2299160) {
    a = jd + 32044
    b = Math.floor((4 * a + 3) / 146097)
    c = a - Math.floor((b * 146097) / 4)
  } else {
    b = 0
    c = jd + 32082
  }
  const d = Math.floor((4 * c + 3) / 1461)
  const e = c - Math.floor((1461 * d) / 4)
  const m = Math.floor((5 * e + 2) / 153)
  const day = e - Math.floor((153 * m + 2) / 5) + 1
  const month = m + 3 - 12 * Math.floor(m / 10)
  const year = b * 100 + d - 4800 + Math.floor(m / 10)
  return [day, month, year]
}

function newMoon(k: number): number {
  const T = k / 1236.85
  const T2 = T * T
  const T3 = T2 * T
  const dr = PI / 180
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3
  Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr)
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M)
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr)
  C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr)
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr))
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M))
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr))
  C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M))
  let deltat: number
  if (T < -11) deltat = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
  else deltat = -0.000278 + 0.000265 * T + 0.000262 * T2
  return Jd1 + C1 - deltat
}

function sunLongitude(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525
  const T2 = T * T
  const dr = PI / 180
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M)
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M)
  let L = (L0 + DL) * dr
  L = L - PI * 2 * Math.floor(L / (PI * 2))
  return L
}

function getSunLongitude(dayNumber: number, timeZone: number): number {
  return Math.floor((sunLongitude(dayNumber - 0.5 - timeZone / 24) / PI) * 6)
}

function getNewMoonDay(k: number, timeZone: number): number {
  return Math.floor(newMoon(k) + 0.5 + timeZone / 24)
}

function getLunarMonth11(yy: number, timeZone: number): number {
  const off = jdFromDate(31, 12, yy) - 2415021
  const k = Math.floor(off / 29.530588853)
  let nm = getNewMoonDay(k, timeZone)
  const sunLong = getSunLongitude(nm, timeZone)
  if (sunLong >= 9) nm = getNewMoonDay(k - 1, timeZone)
  return nm
}

function getLeapMonthOffset(a11: number, timeZone: number): number {
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5)
  let last: number
  let i = 1
  let arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone)
  do {
    last = arc
    i++
    arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone)
  } while (arc !== last && i < 14)
  return i - 1
}

export interface LunarDate {
  day: number
  month: number
  year: number
  leap: boolean
}

/** Western date to lunar date. Time zone 7 for Vietnam, 8 for China. */
export function solarToLunar(dd: number, mm: number, yy: number, timeZone = 7): LunarDate {
  const dayNumber = jdFromDate(dd, mm, yy)
  const k = Math.floor((dayNumber - 2415021.076998695) / 29.530588853)
  let monthStart = getNewMoonDay(k + 1, timeZone)
  if (monthStart > dayNumber) monthStart = getNewMoonDay(k, timeZone)
  let a11 = getLunarMonth11(yy, timeZone)
  let b11 = a11
  let lunarYear: number
  if (a11 >= monthStart) {
    lunarYear = yy
    a11 = getLunarMonth11(yy - 1, timeZone)
  } else {
    lunarYear = yy + 1
    b11 = getLunarMonth11(yy + 1, timeZone)
  }
  const lunarDay = dayNumber - monthStart + 1
  const diff = Math.floor((monthStart - a11) / 29)
  let leap = false
  let lunarMonth = diff + 11
  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone)
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10
      if (diff === leapMonthDiff) leap = true
    }
  }
  if (lunarMonth > 12) lunarMonth -= 12
  if (lunarMonth >= 11 && diff < 4) lunarYear -= 1
  return { day: lunarDay, month: lunarMonth, year: lunarYear, leap }
}

/** Lunar date to Western date. Returns null if that leap month does not exist that year. */
export function lunarToSolar(
  lunarDay: number,
  lunarMonth: number,
  lunarYear: number,
  leap: boolean,
  timeZone = 7,
): { day: number; month: number; year: number } | null {
  let a11: number, b11: number
  if (lunarMonth < 11) {
    a11 = getLunarMonth11(lunarYear - 1, timeZone)
    b11 = getLunarMonth11(lunarYear, timeZone)
  } else {
    a11 = getLunarMonth11(lunarYear, timeZone)
    b11 = getLunarMonth11(lunarYear + 1, timeZone)
  }
  const k = Math.floor(0.5 + (a11 - 2415021.076998695) / 29.530588853)
  let off = lunarMonth - 11
  if (off < 0) off += 12
  if (b11 - a11 > 365) {
    const leapOff = getLeapMonthOffset(a11, timeZone)
    let leapMonth = leapOff - 2
    if (leapMonth < 0) leapMonth += 12
    if (leap && lunarMonth !== leapMonth) return null
    if (leap || off >= leapOff) off += 1
  } else if (leap) {
    return null
  }
  const monthStart = getNewMoonDay(k + off, timeZone)
  const [day, month, year] = jdToDate(monthStart + lunarDay - 1)
  return { day, month, year }
}

/** The leap month of a lunar year (1-12), or 0 if the year has none. */
export function leapMonthOf(lunarYear: number, timeZone = 7): number {
  for (let m = 1; m <= 12; m++) if (lunarToSolar(1, m, lunarYear, true, timeZone)) return m
  return 0
}

/** Days in a lunar month (29 or 30). */
export function lunarMonthLength(month: number, year: number, leap: boolean, timeZone = 7): number {
  const a = lunarToSolar(1, month, year, leap, timeZone)
  if (!a) return 0
  const start = jdFromDate(a.day, a.month, a.year)
  const back = solarToLunar(...jdToDate(start + 29), timeZone)
  return back.day === 30 ? 30 : 29
}

// ---------- the sexagenary (can chi) cycle ----------

export const STEMS_VI = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý']
export const BRANCHES_VI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi']
export const STEMS_PINYIN = ['Jia', 'Yi', 'Bing', 'Ding', 'Wu', 'Ji', 'Geng', 'Xin', 'Ren', 'Gui']
export const BRANCHES_PINYIN = ['Zi', 'Chou', 'Yin', 'Mao', 'Chen', 'Si', 'Wu', 'Wei', 'Shen', 'You', 'Xu', 'Hai']
/** Vietnamese zodiac animals (Mão is the Cat in Vietnam, not the Rabbit). */
export const ANIMALS_VI = ['Rat', 'Buffalo', 'Tiger', 'Cat', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig']
export const ANIMALS_CN = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig']

export function yearStem(y: number): number {
  return (((y + 6) % 10) + 10) % 10
}
export function yearBranch(y: number): number {
  return (((y + 8) % 12) + 12) % 12
}
export function canChiYear(y: number): string {
  return `${STEMS_VI[yearStem(y)]} ${BRANCHES_VI[yearBranch(y)]}`
}

/** Plain summary of a lunar date, e.g. "Day 15, month 8 (leap), year Giáp Thìn". */
export function describeLunar(l: LunarDate): string {
  return `Day ${l.day}, month ${l.month}${l.leap ? ' (leap)' : ''}, year ${canChiYear(l.year)} (${l.year})`
}

// ---------- Vietnam birth-record clock guidance ----------

export interface ClockNote {
  offset: number
  text: string
}

/**
 * What clock a Vietnamese birth record was probably written in. The South
 * (Republic of Vietnam) ran on UTC+8 from 1960 to mid-1975; the North stayed
 * on UTC+7. Getting this wrong moves the rising sign by about 15 degrees.
 */
export function vietnamClockNote(dateIso: string, region: 'south' | 'north'): ClockNote {
  const [y, m, d] = dateIso.split('-').map(Number)
  const n = y * 10000 + m * 100 + d
  if (region === 'south') {
    if (n >= 19600101 && n < 19750613)
      return {
        offset: 8,
        text: 'In the South from 1960 to June 1975, clocks ran on UTC+8. A birth record from then is one hour ahead of today’s Vietnam time.',
      }
    if (n >= 19590101 && n < 19600101)
      return { offset: 7, text: 'In 1959 the South used UTC+7. Clocks moved to UTC+8 on 1 January 1960.' }
    if (n >= 19750613 && n < 19760101)
      return {
        offset: 7,
        text: 'The South moved back to UTC+7 in mid-June 1975. If the record is from just before then, it may be UTC+8.',
      }
  }
  if (region === 'north' && n >= 19450101 && n < 19760101)
    return { offset: 7, text: 'The North used UTC+7 in these years.' }
  return { offset: 7, text: 'Vietnam uses UTC+7 for this date.' }
}
