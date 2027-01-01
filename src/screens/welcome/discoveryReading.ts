import type { AppData } from '../../types'
import { DISCOVERY_PROMPTS } from '../../content/discovery'
import { result, type DiscoveryState } from '../../engine/discovery'
import { formatOf } from '../../lib/format'

export function answerCount(supporting: number, answers: number) {
  const numbers = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven']
  return supporting ? ` ${numbers[supporting]} of your ${numbers[answers].toLowerCase()} answers ${supporting === 1 ? 'points' : 'point'} the same way.` : ''
}

const minute = (time: string) => { const [h, m] = time.split(':').map(Number); return h * 60 + m }
export function discoveryReading(state: DiscoveryState, data: AppData) {
  const found = result(state), best = found.ranked[0], second = found.ranked[1], f = formatOf(data.settings)
  const at = (time: string) => { const d = new Date(2000, 0, 1); d.setMinutes(minute(time)); return d }
  const range = (from: string, to: string) => f.range(at(from), at(to))
  const answers = state.answers.filter(a => a.optionId !== 'both')
  const supporting = answers.filter(a => {
    const prompt = DISCOVERY_PROMPTS.find(p => a.questionId.startsWith(`${p.id}-`)), sign = prompt && best?.[prompt.part]
    return prompt && sign && prompt.options[sign].id === a.optionId
  }).length
  const counts = answerCount(supporting, answers.length)
  const confidence = found.confidence === 'open' ? 'Your answers did not settle it.' : `${found.confidence === 'clear' ? 'Fairly sure.' : 'Not very sure.'}${counts}`
  const middle = best ? minute(best.mid) : 0
  const part = middle < 240 ? 'night' : middle < 420 ? 'early morning' : middle < 660 ? 'morning' : middle < 840 ? 'middle of the day' : middle < 1080 ? 'afternoon' : middle < 1320 ? 'evening' : 'night'
  return { ...found, best, title: best ? `You were most likely born between ${f.between(at(best.from), at(best.to))}.` : 'Your answers did not settle it.', confidenceText: confidence, remaining: found.confidence === 'open' ? 'Still open.' : `Most likely in the ${part} now.`, next: second ? `The next best guess is ${range(second.from, second.to)}.` : 'There is no other time in this span.', ticks: [0, 6, 12, 18, 24].map(hour => f.time(new Date(2000, 0, 1, hour))), segments: found.ranked.slice(0, 3).map((c, i) => ({ from: minute(c.from), to: minute(c.to), kind: i === 0 ? 'top' : 'next' })) }
}
