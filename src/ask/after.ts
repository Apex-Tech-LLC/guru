import { readWhen } from '../engine/sentence'
import { addDays, hhmm, isoDate } from '../engine/dates'
import { ABILITIES, type Ability, type Span, type Understood } from './types'
import { even, result, W, type Line } from './words'
import { timeQuestion } from './questions'

const ability = (last: Understood): Ability | undefined => ABILITIES.find(x => x === last.intent) ?? last.of
const copy = <T>(value: T): T => structuredClone(value)
function carry(s: Line, intent: Understood['intent'], lists = false): Understood {
  const last = s.context.last, u = result(s, intent)
  if (!last) return u
  for (const key of ['people', 'unknown', 'unsure', 'purpose', 'text', 'topic', 'when', 'situation', 'unit', 'message', 'tone', 'horizon'] as const) {
    if (last[key] !== undefined) Object.assign(u, { [key]: copy(last[key]) })
  }
  if (lists) for (const key of ['offered', 'shown'] as const) if (last[key]) u[key] = copy(last[key]) as never
  return u
}
export function after(s: Line): Understood | undefined {
  const k = s.key, last = s.context.last, of = last ? ability(last) : undefined
  for (const [shape, intent] of [[W.save, 'save'], [W.drop, 'drop'], [W.why, 'why'], [W.other, 'other']] as const) {
    if (!shape.test(k)) continue
    const u = carry(s, intent, ['save', 'why', 'other'].includes(intent))
    if (of) u.of = of
    if (intent === 'why' && W.doubt.test(k)) u.doubt = true
    if (intent === 'other' && W.otherDay.test(k)) u.unit = 'day'
    const nth = k.match(W.ordinal)
    if (intent === 'save' && nth) u.nth = W.lastOne.test(nth[0]) ? -1 : W.secondOne.test(nth[0]) ? 2 : 1
    return u
  }
  if (W.change.test(k)) return change(s)
  if (!last) return
  if (W.thatDay.test(k)) {
    const from = last.when?.from === last.when?.to ? last.when?.from : undefined
    const offered = last.offered?.[0]?.at
    const day = from ?? (offered ? offered.includes('T') ? isoDate(new Date(offered)) : offered : undefined)
    return result(s, 'day', day ? { when: { kind: 'day', from: day, to: day } } : {})
  }
  if (W.forThat.test(k)) {
    const own = timeQuestion(s, 'best-time'), u = carry(s, 'best-time')
    if (own.when) u.when = own.when
    if (own.unit) u.unit = own.unit
    return u
  }
  const person = namedOnly(s)
  if (person && (last.unsure.length || (!last.people.length && last.shown?.length && ['person', 'best-time', 'good-time', 'prep', 'known', 'open', 'birthday'].includes(last.intent)))) return { ...copy(last), people: [...s.who.ids], unsure: [], unknown: [] }
  if (person && W.ellipsis.test(k)) {
    const u = carry(s, last.intent)
    u.people = [...s.who.ids]; u.unknown = [...s.who.unknown]; u.unsure = copy(s.who.ambiguous)
    if (u.text && last.people.length) delete u.text
    return u
  }
  const bare = k.match(W.bareHourReply)
  if (bare && !s.time.start) {
    const read = readWhen(`${W.clockPrefix}${bare[1]}`, s.context), day = last.when?.from ?? (read.start ? isoDate(read.start) : undefined)
    if (read.start && day) return { ...carry(s, 'good-time'), when: { kind: 'day', from: day, to: day, at: hhmm(read.start) } }
  }
  const whole = W.commandQuestion.test(k) && !(W.hourReply.test(k) && !W.good.test(s.time.rest)) && !W.better.test(k) && !W.aboutReply.test(k)
  if (!whole && s.when && (W.ellipsis.test(k) || !even(s.time.rest).key || W.hourReply.test(k))) {
    const hour = !!s.time.start, kind = hour || W.better.test(k) ? 'good-time' : last.intent
    const u = carry(s, kind)
    u.when = continuationTime(s, hour)
    if (!s.time.daySaid && !hour && last.when && s.when.part) u.when = { kind: 'day', from: last.when.from, to: last.when.to, part: s.when.part }
    if (W.better.test(k) && u.when) { delete u.when.at; delete u.when.part }
    if (kind === 'best-time' && !s.time.start && u.when) delete u.when.at
    return u
  }
}
function namedOnly(s: Line): boolean {
  if (!s.who.ids.length && !s.who.ambiguous.length && !s.who.unknown.length) return false
  const key = s.key.replace(W.barePerson, ''), count = key.split(' ').length
  return !W.commandQuestion.test(key) && count <= 3 && !s.when
}
function continuationTime(s: Line, hour = !!s.time.start): Span | undefined {
  if (!s.when) return
  const when = { ...s.when }, last = s.context.last?.when
  if (s.time.daySaid && when.from === isoDate(s.context.now) && when.part) {
    const next = readWhen(s.text, { ...s.context, now: addDays(s.context.now, 1) })
    if (next.from === isoDate(addDays(s.context.now, 7))) { when.from = next.from; when.to = next.to! }
  }
  if (!s.time.daySaid && last && last.from === last.to) { when.from = last.from; when.to = last.to }
  if (!hour && !when.part && last?.at && when.from === when.to) when.at = last.at
  return when
}
function change(s: Line): Understood {
  const last = s.context.last, of = last ? ability(last) : undefined
  if (of && ['best-time', 'good-time'].includes(of) && s.when && !W.draftChange.test(s.key)) {
    const u = carry(s, 'good-time'); u.when = continuationTime(s); return u
  }
  const u = result(s, 'change', { ...(of ? { of } : {}) })
  if (last) {
    u.people = [...last.people]
    if (last.message) u.message = last.message
  }
  if (W.short.test(s.key)) u.tone = 'short'
  else if (W.soft.test(s.key)) u.tone = 'soft'
  else if (W.later.test(s.key) && last?.when?.at) {
    const start = new Date(`${last.when.from}T${last.when.at}:00`)
    start.setMinutes(start.getMinutes() + (s.time.minutes ?? 60))
    u.when = { kind: 'day', from: isoDate(start), to: isoDate(start), at: hhmm(start) }
  } else if (s.when) u.when = continuationTime(s)
  else if (s.time.minutes) u.minutes = s.time.minutes
  else {
    const n = s.key.match(/\b\d{1,2}\b/u)?.[0]
    if (n) {
      const read = readWhen(`${W.clockPrefix}${n}`, s.context)
      if (read.start) {
        const day = last?.when?.from ?? isoDate(read.start)
        u.when = { kind: 'day', from: day, to: day, at: hhmm(read.start) }
      }
    }
  }
  return u
}
export function complete(s: Line, u: Understood): Understood {
  if (u.people.length || u.unknown.length || u.unsure.length) return u
  const about = s.context.last ? null : s.context.about
  const refer = W.refer.test(s.key)
  const implicit = ['person', 'open', 'birthday', 'known', 'note', 'say', 'best-time', 'good-time', 'prep'].includes(u.intent)
  if (about && (implicit || (refer && ['meeting', 'follow-up'].includes(u.intent)))) u.people = [about]
  else if (refer && implicit && s.context.last) u.people = [...s.context.last.people]
  return u
}
