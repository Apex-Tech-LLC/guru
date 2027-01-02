// The charts of the user: the only answers with words from astrology.
import { CHARTS, KNOWN } from '../../content/memory'
import { tuVi } from '../../engine/eastern'
import { personSigns } from '../../engine/synastry'
import { baziView, placeViews } from '../../reading/charts'
import { selfReading } from '../../reading/self'
import { possessive } from '../../engine/names'
import { personReading, type PersonReading } from '../../reading/people'
import type { AppData, ChatLink, Person } from '../../types'
import { listOf } from '../../screens/me/say'
import type { Answer, Reply, Understood } from '../types'
import type { Question } from '../wording'
import { asked } from './asked'
import { daySpan, follow, livePeople, nameOf, reply, rowsCard } from './shared'
import { whoIsMeant } from './who'
import { isoDate } from '../../engine/dates'

type Item = { icon?: string; title: string; sub?: string; to?: ChatLink }
const sheet = (icon: string, title: string, tab: string): Item => ({ icon, title, to: { sheet: 'chart', values: { tab } } })
const addTime: Item = { icon: 'clock', title: CHARTS.rows.time, to: { href: '#/welcome/2?edit' } }
const addCity: Item = { icon: 'pin', title: CHARTS.rows.city, to: { href: '#/welcome/1?edit' } }

const hasTime = (data: AppData): boolean => !!data.profile.birth?.time && data.profile.birth.timeTier !== 'not_public'

const joinParts = (parts: string[]): string => parts.length > 2 ? `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}` : listOf(parts)

function western(data: AppData): { text: string; items: Item[] } {
  const self = selfReading(data)!, signs = personSigns({ birth: data.profile.birth }), birth = data.profile.birth!
  const parts = [signs.sun && CHARTS.sun(signs.sun.sign.name), signs.moon && CHARTS.moon(signs.moon.sign.name), signs.rising && CHARTS.risingIs(signs.rising.sign.name)].filter((x): x is string => !!x)
  const joined = joinParts(parts)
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

/** The piece of somebody's birth that the page of the person lacks first, as the field of the form that fills it. */
function lacks(p: Person, reading: PersonReading): 'birthday' | 'year' | 'time' | null {
  return !reading.signs.sun ? 'birthday' : !p.birth?.date ? 'year' : !reading.signs.rising ? 'time' : null
}

/** What the page of somebody says about their signs, and the row that adds what is missing. */
function ofPerson(u: Understood, p: Person, data: AppData, now: Date, topic: string): Reply {
  const reading = personReading(data, p.id, now)!, name = nameOf(data, p), { sun, moon, rising, missing } = reading.signs, lack = lacks(p, reading), chart = p.birth?.date ? tuVi(p.birth.date, p.birth.time ?? '12:00') : null
  const add = (field: 'birthday' | 'year' | 'time'): Item => ({ icon: field === 'time' ? 'clock' : 'gift', title: CHARTS.addFor[field](possessive(name)), to: { sheet: 'person', id: p.id, values: { field } } })
  const sentence = (text: string, field: 'birthday' | 'year' | 'time' | null) => ({ text, items: field ? [add(field)] : [] })
  const signs = (lead = ''): { text: string; items: Item[] } => {
    const parts = [sun && CHARTS.theirSun(possessive(name), sun), moon && CHARTS.theirMoon(moon), rising && CHARTS.risingIs(rising)].filter((x): x is string => !!x)
    return sentence(`${lead}${joinParts(parts)}.${missing ? ` ${missing}` : ''}`, lack)
  }
  const made = !sun ? sentence(CHARTS.theirBirthday(possessive(name)), 'birthday')
    : topic === 'tuvi' ? (chart ? sentence(CHARTS.bornIn(name, chart.yearName, chart.animal), null) : sentence(CHARTS.theirYear(possessive(name)), 'year'))
    : topic === 'western' ? signs() : signs(`${CHARTS.onlyYours} `)
  const next = follow(u, data, now, { intent: 'person', people: [p.id], situation: 'ask' }, { intent: 'known', people: [p.id] }, { intent: 'best-time', people: [p.id] })
  return reply(u, made.text, [{ type: 'someone', personId: p.id }, ...made.items.length ? [rowsCard(...made.items)] : []], next, { topic })
}

const ORDER: Record<string, Question[]> = {
  western: [{ intent: 'charts', topic: 'tuvi' }, { intent: 'charts', topic: 'bazi' }],
  tuvi: [{ intent: 'charts', topic: 'bazi' }, { intent: 'charts', again: true }],
  bazi: [{ intent: 'charts', topic: 'tuvi' }, { intent: 'charts', again: true }],
  places: [{ intent: 'charts', again: true }, { intent: 'charts', topic: 'tuvi' }],
}

export const charts: Answer = asked((u: Understood, data, now) => {
  const topic = u.topic && u.topic in ORDER ? u.topic : 'western'
  const unsure = whoIsMeant(u, data, now, u.unknown.length || u.unsure.length ? 1 : 0)
  if (unsure) return unsure
  const person = livePeople(u, data)[0]
  if (person) return ofPerson(u, person, data, now, topic)
  const lunar: Question[] = data.profile.birth ? [] : [{ intent: 'when-is', topic: 'tet' }, { intent: 'when-is', when: daySpan(isoDate(now)) }]
  const next = follow(u, data, now, ...ORDER[topic], ...lunar, { intent: 'help', topic: 'about' })
  if (!data.profile.birth || !selfReading(data)) return reply(u, CHARTS.needBirthday, [rowsCard({ icon: 'sun', title: KNOWN.addBirthday, to: { href: '#/welcome/1' } })], next, { topic })
  const { text, items } = { western, tuvi, bazi, places }[topic as 'western'](data)
  return reply(u, text, [rowsCard(...items)], next, { topic })
})
