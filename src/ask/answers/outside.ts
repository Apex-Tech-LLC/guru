// What GURU does not answer, and one big word alone.
import { NOT_MINE, WORD, mindOf } from '../../content/talk'
import { addDays, isoDate, startOfDay } from '../../engine/dates'
import type { Answer, Understood } from '../types'
import type { Question } from '../wording'
import { asked } from './asked'
import { aboutPerson } from './known'
import { daySpan, follow, livePeople, nameOf, nextMeeting, nextWeek, openWith, reply, thisSpan, timePerson } from './shared'

const tomorrow = (now: Date): Question => ({ intent: 'day', when: daySpan(isoDate(addDays(startOfDay(now), 1))) })

export const notMine: Answer = asked((u, data, now) => {
  const topic = u.topic && u.topic in NOT_MINE ? u.topic as keyof typeof NOT_MINE : 'law'
  const person = topic === 'mind' ? livePeople(u, data)[0] : undefined, open = openWith(data)
  const text = person ? mindOf(nameOf(data, person)) : NOT_MINE[topic]
  if (person) return reply(u, text, [], follow(u, data, now, { intent: 'person', people: [person.id], situation: 'ask' }, { intent: 'best-time', people: [person.id] }, { intent: 'person', people: [person.id], situation: 'disagree' }))
  const next: (Question | null)[] = topic === 'harm' ? [tomorrow(now), { intent: 'best-time', when: tomorrow(now).when }]
    : topic === 'mind' ? [{ intent: 'reach' }, { intent: 'best-time' }, tomorrow(now)]
    : [{ intent: 'best-time' }, open ? { intent: 'open', people: [open.id] } : { intent: 'open' }, { intent: 'day', when: nextWeek(data, now) }]
  return reply(u, text, [], follow(u, data, now, ...next))
})

const year = (topic: string): Question => ({ intent: 'year', topic })

export const word: Answer = asked((u: Understood, data, now) => {
  const topic = u.topic && u.topic in WORD ? u.topic as keyof typeof WORD : 'love', today: Question = { intent: 'day' }
  const boss = timePerson(data, now), meeting = nextMeeting(data, now), family = data.people.find(p => p.role === 'family')
  const asking: Question | null = boss ? { intent: 'best-time', people: [boss.id], purpose: 'ask', text: `ask ${nameOf(data, boss)} for more budget` } : null
  const next = ({
    love: [year('love'), { intent: 'reach' }, { intent: 'birthday' }],
    money: [year('money'), asking, { intent: 'best-time', unit: 'day', purpose: 'sign', when: thisSpan({ kind: 'week', from: '', to: '' }, data, now) }],
    work: [today, year('work'), meeting ? { intent: 'prep' } : null],
    health: [today, year('health')],
    home: [year('home'), { intent: 'birthday' }, family ? aboutPerson(family, data, now)[0] : null],
  } satisfies Record<keyof typeof WORD, (Question | null)[]>)[topic]
  return reply(u, WORD[topic], [], follow(u, data, now, ...next), { topic })
})
