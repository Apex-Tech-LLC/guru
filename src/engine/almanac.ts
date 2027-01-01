import { BRANCHES_VI, STEMS_VI, canChiYear, jdFromDate, solarToLunar, type LunarDate } from './lunar'

const LUCKY = ['110100101100', '001101001011', '110011010010', '101100110100', '001011001101', '010010110011']

export function almanac(day: Date): { lunar: LunarDate; label: string; dayName: string; yearName: string; lucky: { name: string; from: number; to: number }[] } {
  const lunar = solarToLunar(day.getDate(), day.getMonth() + 1, day.getFullYear(), 7)
  const jd = jdFromDate(day.getDate(), day.getMonth() + 1, day.getFullYear())
  const branch = (jd + 1) % 12
  return {
    lunar, label: `${lunar.day} tháng ${lunar.month}${lunar.leap ? ' nhuận' : ''}`,
    dayName: `${STEMS_VI[(jd + 9) % 10]} ${BRANCHES_VI[branch]}`, yearName: canChiYear(lunar.year),
    lucky: [...LUCKY[branch % 6]].flatMap((value, i) => value === '1' ? [{ name: BRANCHES_VI[i], from: (i * 2 + 23) % 24, to: (i * 2 + 1) % 24 }] : []),
  }
}
