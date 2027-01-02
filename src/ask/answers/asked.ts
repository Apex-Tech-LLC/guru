// "Why?" and "another one" reach every ability the same way. This wraps an answer so that each ability needs to say only its own.
import { DOUBT, WHY } from '../../content/talk'
import { record } from '../../reading/recap'
import type { AppData } from '../../types'
import type { Ability, Answer, Reply, Understood } from '../types'
import { follow, words } from './shared'
/** What the record says about GURU's hits, but only when it has one to say. */

export function recordLine(data: AppData, now: Date): string | null {
  const { line } = record(data, now)
  return line.startsWith('GURU ') ? line : null
}

export function doubtText(data: AppData, now: Date, person?: string): string {
  const sentence = person ? DOUBT.replace('your day', () => person) : DOUBT
  return person ? sentence : words(sentence, recordLine(data, now))
}
const GROUP: Partial<Record<Ability, keyof typeof WHY>> = {
  note: 'write',
  'follow-up': 'write',
  meeting: 'write',
  goal: 'write',
  date: 'write',
  'new-person': 'write',
  rate: 'write',
  say: 'write',
  change: 'write',
  save: 'write',
  drop: 'write',
  back: 'memory',
  known: 'memory',
  worked: 'memory',
  goals: 'memory',
  charts: 'memory',
  help: 'memory',
}

function why(u: Understood, data: AppData, now: Date): Reply {
  const text = u.doubt ? doubtText(data, now) : WHY[GROUP[u.of ?? 'lost'] ?? 'talk']
  return {
    text,
    cards: [],
    replies: follow(u, data, now, { intent: 'worked' }, { intent: 'help', topic: 'about' }, { intent: 'day' }),
    topic: u
  }
}
/** `other`: the answer again, so the ability looks for something new itself. `own`: it answers `other` by itself. */

export function asked(answer: Answer, { other = false } = {}): Answer {
  return (u, data, now, zone) => {
    if (u.intent === 'why') return why(u, data, now)
    return u.intent === 'other' && u.of && !other ? answer({ ...u, intent: u.of }, data, now, zone) : answer(u, data, now, zone)
  }
}
