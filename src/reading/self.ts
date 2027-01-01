import type { AppData } from '../types'
import { SIGN } from '../content/signs'
import { PEOPLE_WORDS } from '../content/prep'
import { parseIsoDate } from '../engine/dates'
import { dayKey, type DayKey } from '../engine/sky'
import { personSigns } from '../engine/synastry'
import { formatOf } from '../lib/format'

export interface SelfReading {
  key: DayKey
  numeral: number
  born: string
  /** One sentence about the Sun for the first leaf, as long as the Sun is certain. */
  line: string | null
  rows: { id: 'sun' | 'moon' | 'rising'; title: string; text: string; source: string }[]
  missing: string | null
}

export function selfReading(data: AppData): SelfReading | null {
  const birth = data.profile.birth
  if (!birth?.date || birth.dateTier === 'not_public') return null
  const f = formatOf(data.settings), date = parseIsoDate(birth.date)
  const signs = personSigns({ birth }), rows: SelfReading['rows'] = []
  if (signs.sun) rows.push({ id: 'sun', title: 'What drives you', text: SIGN[signs.sun.sign.name].drives, source: `Sun in ${signs.sun.sign.name}` })
  if (signs.moon) rows.push({ id: 'moon', title: 'What calms you', text: SIGN[signs.moon.sign.name].settles, source: `Moon in ${signs.moon.sign.name}` })
  if (signs.rising) rows.push({ id: 'rising', title: 'How people meet you', text: SIGN[signs.rising.sign.name].meets, source: `${signs.rising.sign.name} Rising` })
  const time = signs.rising && birth.time ? new Date(date) : null
  if (time) { const [h, m] = birth.time!.split(':').map(Number); time.setHours(h, m) }
  const born = `Born ${f.day(date, { year: true })}${time ? `, ${birth.timeTier === 'estimated' ? 'about ' : ''}${f.time(time)}` : ''}${birth.place ? `, in ${birth.place.name}` : ''}`
  return { key: dayKey(birth.date), numeral: date.getDate(), born, rows, line: signs.sun ? SIGN[signs.sun.sign.name].sunLine : null,
    missing: signs.rising ? null : birth.time && !birth.place ? PEOPLE_WORDS.selfCity : PEOPLE_WORDS.selfMissing }
}
