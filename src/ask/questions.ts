import { even, horizon, meaning, questionOrder, result, timed, W, type Line, type Meaning } from './words'
import type { Understood } from './types'

type Shape = typeof questionOrder[number]
const shapes: Record<Shape, (s: Line) => Understood | undefined> = {
  thanks: s => W.thanks.test(s.key) ? result(s, 'thanks') : undefined,
  upset: s => W.upset.test(s.key) ? result(s, 'upset') : undefined,
  hello: s => W.hello.test(s.key) ? result(s, 'hello') : undefined,
  idiom: s => W.idiom.test(s.key) ? result(s, 'chat') : undefined,
  help: s => byTopic(s, 'help', 'help'),
  outside: s => byTopic(s, 'outside', 'not-mine'),
  charts: s => byTopic(s, 'charts', 'charts'),
  calendar: s => W.queryDate.test(s.key) || W.memorial.test(s.text) || meaning(s.key, 'festival') ? calendarQuestion(s) : undefined,
  prep: s => W.prep.test(s.key) ? timed(s, 'prep', next(s)) : undefined,
  open: s => W.open.test(s.key) ? timed(s, 'open') : undefined,
  goals: s => W.goals.test(s.key) ? timed(s, 'goals', { ...(horizon(s.key) ? { horizon: horizon(s.key) } : {}), ...(W.done.test(s.key) ? { done: true } : {}) }) : undefined,
  worked: s => W.worked.test(s.key) ? result(s, 'worked', W.hours.test(s.key) ? { topic: 'hours' } : {}) : undefined,
  known: s => W.known.test(s.key) ? result(s, 'known', W.family.test(s.key) ? { topic: 'family' } : {}) : undefined,
  birthday: s => W.birthday.test(s.key) ? result(s, 'birthday', { ...(W.mine.test(s.key) ? { what: 'mine' } : {}), ...next(s) }) : undefined,
  reach: s => W.reach.test(s.key) ? result(s, 'reach') : undefined,
  back: s => W.back.test(s.key) ? timed(s, 'back', W.pastMeeting.test(s.key) ? { what: 'meetings' } : {}) : undefined,
  free: s => W.free.test(s.key) ? timed(s, 'free') : undefined,
  agenda: s => W.agenda.test(s.key) && !W.whenAsk.test(s.key) && !W.dayAsk.test(s.key) && !(W.hourAsk.test(s.key) && W.best.test(s.key)) ? timed(s, 'agenda', next(s)) : undefined,
  match: s => W.match.test(s.key) && (hasPerson(s) || W.animals.test(s.key)) ? result(s, 'match', W.animals.test(s.key) ? { topic: 'animals' } : {}) : undefined,
  person: s => W.person.test(s.key) && (hasPerson(s) || W.refer.test(s.key)) ? person(s) : undefined,
  life: s => W.life.test(s.key) ? result(s, 'life', topic(s)) : undefined,
  year: s => W.year.test(s.key) && (W.commandQuestion.test(s.key) || W.day.test(s.key) || W.yearShape.test(s.key)) ? timed(s, 'year', topic(s)) : undefined,
  rate: s => W.rate.test(s.key) && s.when ? timed(s, 'rate', { pick: W.rateBad.test(s.key) ? 'worst' : 'best' }) : undefined,
  'good-hour': s => (W.good.test(s.key) && s.time.start) || (W.canActivity.test(s.key) && s.when) ? timeQuestion(s, 'good-time') : undefined,
  'best-time': s => W.whenAsk.test(s.key) || (W.best.test(s.key) && (W.hourAsk.test(s.key) || W.dayAsk.test(s.key))) ? timeQuestion(s, 'best-time') : undefined,
  'good-time': s => W.good.test(s.key) && (s.when || meaning(s.key, 'purpose')) ? timeQuestion(s, 'good-time') : undefined,
  feeling: s => byTopic(s, 'feeling', 'feeling'),
  day: s => s.when && ((W.day.test(s.key) && (W.commandQuestion.test(s.key) || W.broadDayQuestion.test(s.key))) || !even(s.time.rest).key) ? timed(s, 'day', { ...(W.avoid.test(s.key) ? { topic: 'skip' } : W.focus.test(s.key) ? { topic: 'do' } : {}), ...(W.worst.test(s.key) ? { pick: 'worst' } : {}) }) : undefined,
}
export function questions(s: Line): Understood | undefined {
  for (const name of questionOrder) { const u = shapes[name](s); if (u) return u }
}
const hasPerson = (s: Line) => s.who.ids.length || s.who.ambiguous.length
const next = (s: Line): Partial<Understood> => W.next.test(s.key) ? { next: true } : {}
function byTopic(s: Line, group: Meaning, intent: Understood['intent']): Understood | undefined {
  const topic = meaning(s.key, group) as string | undefined
  if (topic) return result(s, intent, { topic })
}
function topic(s: Line): Partial<Understood> { const t = meaning(s.key, 'topic'); return t ? { topic: t } : {} }
export function person(s: Line): Understood {
  const situation = meaning(s.key, 'situation')
  return result(s, 'person', { ...(situation ? { situation } : {}) })
}
function calendarQuestion(s: Line): Understood {
  const topic = meaning(s.key, 'festival'), lunar = W.lunar.test(s.key) && /\d/.test(s.key)
  const title = even(s.time.rest), start = title.key.match(W.ownedDate)
  const text = start?.index !== undefined ? title.slice(start.index, start.index + start[0].length) : undefined
  const u = timed(s, 'when-is', { ...(topic ? { topic } : {}), ...(lunar ? { lunar: true } : {}), ...(text ? { text } : {}) })
  if (topic && !/\d/.test(s.key) && !W.holidayCountdown.test(s.key)) delete u.when
  return u
}
export function timeQuestion(s: Line, intent: 'best-time' | 'good-time'): Understood {
  const purpose = meaning(s.key, 'purpose'), unit = W.dayAsk.test(s.key) ? 'day' : undefined
  const text = activity(s)
  return timed(s, intent, { ...(purpose ? { purpose } : {}), ...(text ? { text } : {}), ...(unit ? { unit } : {}), ...(W.worst.test(s.key) ? { pick: 'worst' } : {}) })
}
function activity(s: Line): string | undefined {
  const rest = s.time.rest, v = even(rest), k = v.key
  const connector = [...k.matchAll(new RegExp(W.activity, 'gu'))].filter(m => m.index! > 0).at(-1)
  const verb = k.match(W.activityVerb)
  let start = verb?.index
  if (connector && (start === undefined || connector.index! < start)) start = connector.index! + connector[0].length + 1
  if (start === undefined) return
  const ending = k.match(W.activityTail)
  const text = v.slice(start, ending?.index), key = even(text).key
  return text && !W.genericActivity.test(key) ? text : undefined
}
