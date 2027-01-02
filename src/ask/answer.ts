// One table of abilities. Every intent has exactly one place that answers it.
import type { AppData } from '../types'
import { days } from './answers/days'
import { memory } from './answers/memory'
import { people } from './answers/people'
import { talk } from './answers/talk'
import { write } from './answers/write'
import { WRITE_INTENTS, MEMORY_INTENTS, TALK_INTENTS, type Ability, type Answers, type Reply, type Understood } from './types'
import { nextQuestions } from './wording'
import { isoDate } from '../engine/dates'
import { whoIsMeant } from './answers/who'
import { bounds } from './answers/agenda'
import { personChart } from '../engine/synastry'
import { beginSearch } from './answers/choices'

export const ANSWERS: Answers<Ability> = { ...days, ...people, ...write, ...memory, ...talk }
function peopleNeeded(ability: Ability, u: Understood): number {
  const person = (ability === 'person' || ability === 'match') && u.topic !== 'animals'
  const named = ['agenda', 'open', 'birthday', 'prep', 'reach'].includes(ability) && u.unknown.length > 0 && !u.people.length
  return person || named ? 1 : 0
}

/** "Why?" and "another one" go to the ability that gave the answer before. */
export function answer(u: Understood, data: AppData, now: Date, zone = Intl.DateTimeFormat().resolvedOptions().timeZone): Reply {
  beginSearch()
  const externalWhy = u.intent === 'why' && u.of && [...WRITE_INTENTS, ...MEMORY_INTENTS, ...TALK_INTENTS].includes(u.of as never)
  if (externalWhy) return ANSWERS[u.of!](u, data, now, zone)
  let question = { ...u, people: u.people.filter(id => data.people.some(p => p.id === id)) }
  let ability: Ability
  if (u.intent === 'why') ability = u.of && ['day', 'best-time', 'good-time', 'person', 'match', 'reach'].includes(u.of) ? u.of : 'help'
  else if (u.intent === 'other') ability = u.of ?? 'lost'
  else ability = u.intent
  if (u.people.length && !question.people.length && !WRITE_INTENTS.includes(ability as never)) {
    return {
      text: 'That person is not in People any more.',
      cards: [],
      replies: nextQuestions([
        { intent: 'reach' },
        { intent: 'birthday', next: true },
        { intent: 'known' },
        { intent: 'agenda' },
        { intent: 'day' }
      ],
        question,
        data,
        now),
      topic: question,
    }
  }
  if (u.intent === 'why' && ability === 'help') question = { ...question, intent: 'help', topic: 'about' }
  if (u.intent === 'other' && u.of && !['best-time', 'good-time', 'reach', 'say', 'meeting'].includes(u.of)) question = { ...question, intent: u.of }
  const span = question.when
  const past = span && (span.to < isoDate(now) || bounds(span).end <= now)
  if (ability === 'day' && u.intent !== 'why') {
    if (past && span.from !== span.to) ability = 'back'
    else if (span?.kind === 'year') ability = 'year'
    if (ability !== 'day') question = { ...question, intent: ability }
  }
  if (ability === 'good-time'
    && question.intent === 'good-time'
    && span
    && span.from !== span.to) {
    ability = 'best-time'
    const person = question.people.length === 1 && data.people.find(p => p.id === question.people[0])
    question = { ...question, intent: ability, ...(person && personChart(person) ? {} : { unit: 'day' as const }) }
  }
  if (ability === 'free' && past) { ability = 'agenda'; question = { ...question, intent: ability } }
  const aboutPeople = ['person', 'match', 'prep', 'open', 'birthday', 'reach', 'agenda', 'best-time', 'good-time'].includes(ability)
  if (['day', 'year', 'life'].includes(ability)) question = { ...question, people: [], unknown: [], unsure: [] }
  if (aboutPeople) {
    const needed = peopleNeeded(ability, question)
    const unclear = whoIsMeant(question, data, now, needed)
    if (unclear) return unclear
    if (question.people.length && !['best-time', 'good-time'].includes(ability)) question = { ...question, unknown: [] }
  }
  return ANSWERS[ability](question, data, now, zone)
}
