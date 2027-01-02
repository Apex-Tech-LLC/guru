import { readPeople, readSentence, readWhen } from '../engine/sentence'
import { even, W, horizon, meaning, result, tail, timed, frequencyNumbers, type Line } from './words'
import type { Understood } from './types'

export function commands(s: Line): Understood | undefined {
  if (W.commandQuestion.test(s.key) && !W.say.test(s.key)) return
  if (W.actualQuery.test(s.key)) return
  return note(s) ?? followUp(s) ?? goal(s) ?? newPerson(s) ?? date(s) ?? say(s) ?? meeting(s)
}
function note(s: Line): Understood | undefined {
  const head = s.key.match(W.note)
  if (!head || W.save.test(s.key)) return
  let text = tail(s, head[0].length)
  if (W.noteFor.test(even(text).key) || W.noteOn.test(s.key)) {
    const colon = text.indexOf(':')
    if (colon >= 0) text = text.slice(colon + 1).trim()
  }
  if (!text) return
  const names = readPeople(text, s.context), people = [...new Set([...s.who.ids, ...names.ids])]
  const when = s.when ? { ...s.when } : undefined
  if (when && when.kind !== 'day') { when.kind = 'day'; when.to = when.from; delete when.at; delete when.part }
  return result(s, 'note', { people, ...(when ? { when } : {}), text })
}
function followUp(s: Line): Understood | undefined {
  const head = s.key.match(W.follow)
  if (!head) return
  const text = tail(s, head[0].length), read = readWhen(text, s.context)
  let own = read.rest.trim(), v = even(own), connector = v.key.match(W.activity)
  if (connector?.index === 0) own = tail({ ...s, ...v, text: own }, connector[0].length)
  own = own.replace(W.glue, '').trim()
  if (!own) return
  const when = s.when && (s.time.from || s.time.daySaid || s.time.part) ? { ...s.when } : undefined
  return result(s, 'follow-up', { text: own, ...(when ? { when } : {}) })
}
function goal(s: Line): Understood | undefined {
  const head = s.key.match(W.goal)
  if (!head || W.knowledgeWish.test(s.key)) return
  const h = horizon(s.key), v = even(tail(s, head[0].length))
  let text = tail(s, head[0].length)
  const colon = text.indexOf(':')
  if (colon >= 0) text = text.slice(colon + 1).trim()
  const starts = v.key.match(W.starts)
  if (starts?.index !== undefined) text = v.slice(0, starts.index)
  const per = s.key.match(W.frequency)
  const perWeek = per ? Number(per[1]) || (frequencyNumbers.indexOf(per[1]) % 7) + 1 : undefined
  if (!text) return
  return result(s, 'goal', { text, ...(h ? { horizon: h } : {}), ...(perWeek ? { perWeek } : {}), ...(!W.measure.test(s.key) && s.when ? { when: s.when } : {}) })
}
function newPerson(s: Line): Understood | undefined {
  const head = s.key.match(W.newPerson)
  if (!head) return
  const from = head[0].indexOf(head[1]), name = s.slice(from, from + head[1].length)
  const read = readPeople(name, s.context)
  return result(s, 'new-person', { people: read.ids, unknown: read.ids.length || read.ambiguous.length ? [] : [name], unsure: read.ambiguous, text: name })
}
function date(s: Line): Understood | undefined {
  if (!W.dateTell.test(s.key) || !s.when || (!W.isTell.test(s.key) && !W.lunar.test(s.key))) return
  const boundary = s.key.match(W.isTell), text = boundary?.index !== undefined ? s.slice(0, boundary.index) : readWhen(s.text, s.context).rest
  return timed(s, 'date', { ...(W.birthday.test(s.key) ? { what: 'birthday' } : text ? { text } : {}), ...(W.lunar.test(s.key) ? { lunar: true } : {}) })
}
function say(s: Line): Understood | undefined {
  if (!W.say.test(s.key)) return
  const message = meaning(s.key, 'message'), tone = W.soft.test(s.key) ? 'soft' : W.short.test(s.key) ? 'short' : undefined
  let text: string | undefined
  if (!W.sayOnly.test(s.key) && !message) {
    const head = s.key.match(W.sayRecipient) ?? s.key.match(W.say)!
    let rest = tail(s, head[0].length)
    for (let n = 1; n <= even(rest).key.split(' ').length; n++) {
      const v = even(rest), cut = v.key.split(' ').slice(0, n).join(' ').length
      if (readPeople(v.slice(0, cut), s.context).ids.length) { rest = v.slice(cut + 1); break }
    }
    if (rest) text = rest
  }
  return timed(s, 'say', { ...(message ? { message } : {}), ...(tone ? { tone } : {}), ...(text ? { text } : {}) })
}
function meeting(s: Line): Understood | undefined {
  const head = s.key.match(W.meeting)
  if (!head || W.save.test(s.key)) return
  let text = tail(s, head[0].length), v = even(text), cal = v.key.match(W.calendar)
  if (cal?.index !== undefined) text = [v.slice(0, cal.index), v.slice(cal.index + cal[0].length + 1)].filter(Boolean).join(' ')
  if (!text || (W.addHead.test(s.key) && !s.when)) return
  return timed(s, 'meeting', { text })
}
export function statement(s: Line): Understood | undefined {
  if (W.commandQuestion.test(s.key) || /\?/.test(s.text) || !s.when) return
  if (W.predicate.test(s.key) && (s.who.ids.length || s.who.ambiguous.length)) return
  const rest = even(s.time.rest).key
  if (!rest || rest.split(' ').length < 1 || W.day.test(rest)) return
  const read = readSentence(s.text, s.context)
  if (!read.title && !s.who.ids.length) return
  return timed(s, 'meeting', { text: s.text, ...(read.said.minutes ? { minutes: read.minutes } : {}), ...(read.place ? { place: read.place } : {}) })
}
