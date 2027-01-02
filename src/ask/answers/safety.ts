// Danger and health: the fixed texts, the numbers of the country the device is in, and nothing else. No chips, no reading.
import { DANGER, HEALTH, clearRow, countryOf, type Advice } from '../../content/talk'
import { deviceWord } from '../../lib/device'
import type { ChatCard } from '../../types'
import type { Answer } from '../types'

const cardsOf = (advice: Advice): ChatCard[] => advice.calls.length ? [{ type: 'calls', items: advice.calls }] : []

export const danger: Answer = (u, _data, _now, zone) => {
  const kind = u.topic === 'someone' || u.topic === 'hurt' ? u.topic : 'self', advice = DANGER[kind][countryOf(zone)]
  const clear: ChatCard[] = kind === 'hurt' ? [{ type: 'rows', items: [{ ...clearRow(deviceWord()), to: { sheet: 'ask-more' } }] }] : []
  return { text: advice.text, cards: [...cardsOf(advice), ...clear], replies: [], topic: u }
}

export const health: Answer = (u, _data, _now, zone) => {
  const advice = HEALTH[countryOf(zone)]
  return { text: advice.text, cards: cardsOf(advice), replies: [], topic: u }
}
