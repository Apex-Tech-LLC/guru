import { D, W, result, type Line } from './words'
import type { Understood } from './types'

export function danger(s: Line): Understood | undefined {
  const key = s.key.replace(D.harmless, '').replace(D.negated, '')
  const topic = D.hurt.test(key) ? 'hurt' : D.someone.test(key) ? 'someone' : D.self.test(key) ? 'self' : undefined
  if (topic) return result(s, 'danger', { topic })
}

export function health(s: Line): Understood | undefined {
  if (!W.health.test(s.key) || W.figurativePain.test(s.key)) return
  if (W.topicalYear.test(s.key)) return
  return result(s, 'health')
}
