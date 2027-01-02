import type { AskContext, Understood } from './types'
import { clean, meaning, result, scan, W, type Line } from './words'
import { danger, health } from './danger'
import { commands, statement } from './commands'
import { after, complete } from './after'
import { person, questions } from './questions'

/** First fitting step wins; only incomplete lines take anything from the last answer. */
export function understand(text: string, context: AskContext): Understood {
  const s = scan(clean(text), context)
  const u = danger(s) ?? commands(s) ?? health(s) ?? after(s) ?? questions(s) ?? statement(s) ?? aboutPerson(s) ?? oneWord(s) ?? lost(s)
  return complete(s, u)
}
function aboutPerson(s: Line): Understood | undefined {
  if (!s.who.ids.length && !s.who.ambiguous.length && !(W.refer.test(s.key) && W.predicate.test(s.key) && (s.context.about || s.context.last?.people.length))) return
  if (W.commandQuestion.test(s.key)) return
  if (!W.predicate.test(s.key)) return
  const when = s.when ? { ...s.when, kind: 'day' as const, to: s.when.from } : undefined
  return result(s, 'note', { text: s.text, ...(when ? { when } : {}) })
}
function lost(s: Line): Understood { return result(s, 'lost', s.text ? { text: s.text } : {}) }
function oneWord(s: Line): Understood | undefined {
  const names = s.who.ids.length || s.who.ambiguous.length
  if (names) return person(s)
  const topic = meaning(s.key, 'topic')
  if (topic && W.plainWord.test(s.key)) return result(s, 'word', { topic })
  if (s.text && !/[\p{L}\p{N}]/u.test(s.text)) return result(s, 'chat')
}
