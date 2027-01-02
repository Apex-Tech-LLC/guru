import { D, W, result, type Line } from './words'
import type { Understood } from './types'

export function danger(s: Line): Understood | undefined {
  const key = s.key.replace(D.harmless, '').replace(D.negated, '')
  const self = D.self.test(key), named = s.who.ids.length || s.who.unknown.length || s.who.ambiguous.length
  const topic = D.hurt.test(key) ? 'hurt' : D.someone.test(key) || (self && named && !D.firstPerson.test(key)) ? 'someone' : self ? 'self' : undefined
  if (topic) return result(s, 'danger', { topic })
}

export function health(s: Line): Understood | undefined {
  if (!W.health.test(s.key) || W.figurativePain.test(s.key)) return
  if (W.topicalYear.test(s.key)) return
  return result(s, 'health')
}
