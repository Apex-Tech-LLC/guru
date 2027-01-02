import { even, horizon, meaning, result, timed, W, type Line } from './words'
import type { Understood } from './types'

export function questions(s: Line): Understood | undefined {
  const k = s.key
  if (W.thanks.test(k)) return result(s, 'thanks')
  if (W.upset.test(k)) return result(s, 'upset')
  if (W.hello.test(k)) return result(s, 'hello')
  if (W.idiom.test(k)) return result(s, 'chat')
  const help = meaning(k, 'help')
  if (help) return result(s, 'help', { topic: help })
  const outside = meaning(k, 'outside')
  if (outside) return result(s, 'not-mine', { topic: outside })
  const charts = meaning(k, 'charts')
  if (charts) return result(s, 'charts', { topic: charts })
  if (W.queryDate.test(k) || W.memorial.test(s.text) || meaning(k, 'festival')) return calendarQuestion(s)
  if (W.prep.test(k)) return timed(s, 'prep', { ...(W.next.test(k) ? { next: true } : {}) })
  if (W.open.test(k)) return timed(s, 'open')
  if (W.goals.test(k)) return timed(s, 'goals', { ...(horizon(k) ? { horizon: horizon(k) } : {}), ...(W.done.test(k) ? { done: true } : {}) })
  if (W.worked.test(k)) return result(s, 'worked', { ...(W.hours.test(k) ? { topic: 'hours' } : {}) })
  if (W.known.test(k)) return result(s, 'known', { ...(W.family.test(k) ? { topic: 'family' } : {}) })
  if (W.birthday.test(k)) return result(s, 'birthday', { ...(W.mine.test(k) ? { what: 'mine' } : {}), ...(W.next.test(k) ? { next: true } : {}) })
  if (W.reach.test(k)) return result(s, 'reach')
  if (W.back.test(k)) return timed(s, 'back', { ...(W.pastMeeting.test(k) ? { what: 'meetings' } : {}) })
  if (W.free.test(k)) return timed(s, 'free')
  if (W.agenda.test(k) && !W.whenAsk.test(k) && !W.dayAsk.test(k) && !(W.hourAsk.test(k) && W.best.test(k))) return timed(s, 'agenda', { ...(W.next.test(k) ? { next: true } : {}) })
  if (W.match.test(k) && (s.who.ids.length || s.who.ambiguous.length || W.animals.test(k))) return result(s, 'match', { ...(W.animals.test(k) ? { topic: 'animals' } : {}) })
  if (W.person.test(k) && (s.who.ids.length || s.who.ambiguous.length || W.refer.test(k))) return person(s)
  if (W.life.test(k)) return result(s, 'life', topic(s))
  if (W.year.test(k) && (W.commandQuestion.test(k) || W.day.test(k) || W.yearShape.test(k))) return timed(s, 'year', topic(s))
  if (W.rate.test(k) && s.when) return timed(s, 'rate', { pick: W.rateBad.test(k) ? 'worst' : 'best' })
  if ((W.good.test(k) && s.time.start) || (W.canActivity.test(k) && s.when)) return timeQuestion(s, 'good-time')
  if (W.whenAsk.test(k) || (W.best.test(k) && (W.hourAsk.test(k) || W.dayAsk.test(k)))) return timeQuestion(s, 'best-time')
  if (W.good.test(k) && (s.when || meaning(k, 'purpose'))) return timeQuestion(s, 'good-time')
  const feeling = meaning(k, 'feeling')
  if (feeling) return result(s, 'feeling', { topic: feeling })
  if (s.when && ((W.day.test(k) && (W.commandQuestion.test(k) || W.broadDayQuestion.test(k))) || !even(s.time.rest).key)) return timed(s, 'day', { ...(W.avoid.test(k) ? { topic: 'skip' } : W.focus.test(k) ? { topic: 'do' } : {}), ...(W.worst.test(k) ? { pick: 'worst' } : {}) })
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
