// Hello, thank you, and the lines that GURU did not understand.
import { CHAT, LOST, NEAR, THANKS, UPSET, hello as greeting, meetAt } from '../../content/talk'
import { addDays, isoDate, startOfDay } from '../../engine/dates'
import { firstName } from '../../engine/names'
import { listOf } from '../../screens/me/say'
import type { AppData } from '../../types'
import { hourWord } from '../phrase'
import { lastAnswer } from '../context'
import { askingStarters } from '../starters'
import type { Answer } from '../types'
import { guessedQuestions, type Question } from '../wording'
import { asked } from './asked'
import { daySpan, follow, nameOf, nextMeeting, reply } from './shared'
import { turnOf } from './turns'

/** The meeting that is today and not over: who, and when. */
function meetingNews(data: AppData, now: Date): string | null {
  const meeting = nextMeeting(data, now)
  if (!meeting || isoDate(new Date(meeting.start)) !== isoDate(now)) return null
  const names = listOf(data.people.filter(p => meeting.attendeeIds.includes(p.id)).slice(0, 3).map(p => nameOf(data, p)))
  return meetAt(names, hourWord(new Date(meeting.start), data.settings))
}

const today = (now: Date): Question => ({ intent: 'day', when: daySpan(isoDate(now)) })
const tomorrow = (now: Date): Question => ({ intent: 'day', when: daySpan(isoDate(addDays(startOfDay(now), 1))) })

export const hello: Answer = asked((u, data, now) => {
  const again = lastAnswer(data)?.topic?.intent === 'hello', name = data.profile.name.trim() ? firstName(data.profile.name) : ''
  const text = greeting(name, meetingNews(data, now), again)
  return reply(u, text, [], follow(u, data, now, ...askingStarters(data, now), { intent: 'help' }))
})

export const thanks: Answer = asked((u, data) => reply(u, THANKS[turnOf(THANKS, data)]))

export const chat: Answer = asked((u, data, now) => reply(u, CHAT, [], follow(u, data, now, { intent: 'best-time' }, { intent: 'agenda', when: daySpan(isoDate(now)) }, { intent: 'help' })))

export const upset: Answer = asked((u, data, now) => reply(u, UPSET[turnOf(UPSET, data)], [], follow(u, data, now, today(now), { intent: 'best-time' }, { intent: 'help' })))

export const lost: Answer = asked((u, data, now) => {
  const guesses = guessedQuestions(u, data, now)
  const usual = [[{ intent: 'best-time' }, { intent: 'agenda', when: daySpan(isoDate(now)) }, { intent: 'help' }], [tomorrow(now), { intent: 'reach' }, { intent: 'known' }]] satisfies Question[][]
  if (guesses.length >= 2) return reply(u, NEAR[turnOf(NEAR, data)], [], guesses)
  const at = turnOf(LOST, data)
  return reply(u, LOST[at], [], follow(u, data, now, ...guesses, ...usual[at % 2]))
})
