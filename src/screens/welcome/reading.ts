import type { AppData } from '../../types'
import { dayReading } from '../../reading/day'
import { DISCOVERY_PROMPTS } from '../../content/discovery'
import type { DiscoveryState } from '../../engine/discovery'
import { result } from '../../engine/discovery'
import { formatOf } from '../../lib/format'

const word = { best: 'Best', good: 'Good', careful: 'Careful' }
export function morningReading(data: AppData, now: Date) {
  const own = data.profile.sampleBirth ? { ...data, profile: { ...data.profile, birth: undefined } } : data
  const day = dayReading(own, now, now)
  return { day, title: day.kind ? `Today is a ${day.kind.toLowerCase()} for you` : 'Today', hour: day.next ? `${word[day.next.kind]} ${day.next.when}.` : null, note: day.next ? `${day.kind ? day.kind + '. ' : ''}${word[day.next.kind]} ${day.next.when}` : day.kind ?? 'Today' }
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
  const numbers = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven']
  const counts = ` ${numbers[supporting]} of your ${numbers[answers.length].toLowerCase()} answers point the same way.`
  const confidence = found.confidence === 'open' ? 'Your answers did not settle it.' : `${found.confidence === 'clear' ? 'Fairly sure.' : 'Not very sure.'}${counts}`
  const middle = best ? minute(best.mid) : 0
  const part = middle < 240 ? 'night' : middle < 420 ? 'early morning' : middle < 660 ? 'morning' : middle < 840 ? 'middle of the day' : middle < 1080 ? 'afternoon' : middle < 1320 ? 'evening' : 'night'
  return { ...found, best, title: best ? `You were most likely born between ${range(best.from, best.to)}.` : 'Your answers did not settle it.', confidenceText: confidence, remaining: found.confidence === 'open' ? 'Still open.' : `Most likely in the ${part} now.`, next: second ? `The next best guess is ${range(second.from, second.to)}.` : 'There is no other time in this span.', ticks: [0, 6, 12, 18, 24].map(hour => f.time(new Date(2000, 0, 1, hour))), segments: found.ranked.slice(0, 3).map((c, i) => ({ from: minute(c.from), to: minute(c.to), kind: i === 0 ? 'top' : 'next' })) }
}
