// One table of abilities. Every intent has exactly one place that answers it.
import type { AppData } from '../types'
import { days } from './answers/days'
import { memory } from './answers/memory'
import { people } from './answers/people'
import { talk } from './answers/talk'
import { write } from './answers/write'
import type { Ability, Answers, Reply, Understood } from './types'

export const ANSWERS: Answers<Ability> = { ...days, ...people, ...write, ...memory, ...talk }

/** "Why?" and "another one" go to the ability that gave the answer before. */
export function answer(u: Understood, data: AppData, now: Date, zone = Intl.DateTimeFormat().resolvedOptions().timeZone): Reply {
  const ability = u.intent === 'why' || u.intent === 'other' ? u.of ?? 'lost' : u.intent
  return ANSWERS[ability](u, data, now, zone)
}
