// The charts of the user: the only answers with words from astrology.
import { CHARTS, KNOWN } from '../../content/memory'
import { tuVi } from '../../engine/eastern'
import { personSigns } from '../../engine/synastry'
import { baziView, placeViews } from '../../reading/charts'
import { selfReading } from '../../reading/self'
import type { AppData } from '../../types'
import { listOf } from '../../screens/me/say'
import type { Answer, Understood } from '../types'
import type { Question } from '../wording'
import { asked } from './asked'
import { daySpan, follow, reply, rowsCard } from './shared'
import { isoDate } from '../../engine/dates'

type Item = { icon?: string; title: string; sub?: string; to?: { href: string } | { sheet: string; values?: Record<string, string> } }
const sheet = (icon: string, title: string, tab: string): Item => ({ icon, title, to: { sheet: 'chart', values: { tab } } })
const addTime: Item = { icon: 'clock', title: CHARTS.rows.time, to: { href: '#/welcome/2?edit' } }
const addCity: Item = { icon: 'pin', title: CHARTS.rows.city, to: { href: '#/welcome/1?edit' } }

const hasTime = (data: AppData): boolean => !!data.profile.birth?.time && data.profile.birth.timeTier !== 'not_public'

function western(data: AppData): { text: string; items: Item[] } {
  const self = selfReading(data)!, signs = personSigns({ birth: data.profile.birth }), birth = data.profile.birth!
  const parts = [signs.sun && CHARTS.sun(signs.sun.sign.name), signs.moon && CHARTS.moon(signs.moon.sign.name), signs.rising && CHARTS.risingIs(signs.rising.sign.name)].filter((x): x is string => !!x)
  const joined = parts.length > 2 ? `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}` : listOf(parts)
  const more = signs.rising ? '' : birth.time ? CHARTS.needCity : CHARTS.needTime
  const items: Item[] = [...self.rows.map(row => ({ title: row.title, sub: row.text })), signs.rising ? sheet('sun', CHARTS.rows.show, 'western') : birth.time ? addCity : addTime]
  return { text: `${joined}.${more}`, items }
}

function tuvi(data: AppData): { text: string; items: Item[] } {
  const chart = tuVi(data.profile.birth!.date, data.profile.birth!.time ?? '12:00')!, text = CHARTS.year(chart.yearName, chart.animal)
  return hasTime(data) ? { text, items: [sheet('star', CHARTS.rows.tuvi, 'tuvi')] } : { text: `${text}${CHARTS.tuviTime}`, items: [addTime] }
}

function bazi(data: AppData): { text: string; items: Item[] } {
  return baziView(data)?.missing === null ? { text: CHARTS.bazi, items: [sheet('star', CHARTS.rows.bazi, 'bazi')] } : { text: CHARTS.bazi3, items: [addTime] }
}

function places(data: AppData): { text: string; items: Item[] } {
  return placeViews(data).length ? { text: CHARTS.places, items: [sheet('star', CHARTS.rows.places, 'places')] }
    : { text: CHARTS.placesNeed, items: [hasTime(data) ? addCity : addTime] }
}

const ORDER: Record<string, Question[]> = {
  western: [{ intent: 'charts', topic: 'tuvi' }, { intent: 'charts', topic: 'bazi' }],
  tuvi: [{ intent: 'charts', topic: 'bazi' }, { intent: 'charts', again: true }],
  bazi: [{ intent: 'charts', topic: 'tuvi' }, { intent: 'charts', again: true }],
  places: [{ intent: 'charts', again: true }, { intent: 'charts', topic: 'tuvi' }],
}

export const charts: Answer = asked((u: Understood, data, now) => {
  const topic = u.topic && u.topic in ORDER ? u.topic : 'western'
  const lunar: Question[] = data.profile.birth ? [] : [{ intent: 'when-is', topic: 'tet' }, { intent: 'when-is', when: daySpan(isoDate(now)) }]
  const next = follow(u, data, now, ...ORDER[topic], ...lunar, { intent: 'help', topic: 'about' })
  if (!data.profile.birth || !selfReading(data)) return reply(u, CHARTS.needBirthday, [rowsCard({ icon: 'sun', title: KNOWN.addBirthday, to: { href: '#/welcome/1' } })], next, { topic })
  const { text, items } = { western, tuvi, bazi, places }[topic as 'western'](data)
  return reply(u, text, [rowsCard(...items)], next, { topic })
})
