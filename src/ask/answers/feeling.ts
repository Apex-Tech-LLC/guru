// How somebody feels. GURU does not read the feeling: it gives one small, kind thing to do, and leads to a person or to the day.
import { FEELING, angryWith, boredWith, goodTime, lonelyWith } from '../../content/talk'
import { WRITE } from '../../content/say'
import { addDays, isoDate, startOfDay } from '../../engine/dates'
import { hoursOf } from '../../reading/day'
import { personReading } from '../../reading/people'
import type { AppData } from '../../types'
import type { Answer, Understood } from '../types'
import type { Question } from '../wording'
import { asked } from './asked'
import { coldest, dateWord, daySpan, follow, livePeople, nextMeeting, reply, rowsCard } from './shared'
import { turnOf } from './turns'

/** "Your next good time is today from 3 to 4:20 pm." when the page of today still has one; else nothing. */
function timeLeft(data: AppData, now: Date): string | null {
  const window = data.profile.birth ? hoursOf(data, now, now).windows.find(w => w.kind !== 'careful' && w.end > now) : undefined
  return window ? goodTime(window.when) : null
}

/** What the page of somebody says for a disagreement, as far as the page has it. */
function disagreement(data: AppData, id: string, now: Date): string | null {
  const reading = personReading(data, id, now)
  return reading ? [...reading.rows, ...reading.more].find(row => row.id === 'disagree')?.text ?? null : null
}

export const feeling: Answer = asked((u: Understood, data, now) => {
  const today: Question = { intent: 'agenda', when: daySpan(isoDate(now)) }, tomorrow: Question = { intent: 'day', when: daySpan(isoDate(addDays(startOfDay(now), 1))) }
  const quiet = coldest(data, now), person = livePeople(u, data)[0], topic = u.topic as keyof typeof FEELING | undefined
  const writeTo = (id: string, name: string): Question => ({ intent: 'best-time', people: [id], purpose: 'together', text: `write to ${name}` })
  const say = (text: string, next: (Question | null)[], cards: Parameters<typeof reply>[2] = []) => reply(u, text, cards, follow(u, data, now, ...next))
  const ownName = (p: { name: string }) => p.name.split(' ')[0]
  switch (topic) {
    case 'tired': return say(FEELING.tired[turnOf(FEELING.tired, data)], [today, tomorrow])
    case 'lonely': return quiet ? say(lonelyWith(ownName(quiet.person), quiet.days), [writeTo(quiet.person.id, ownName(quiet.person)), tomorrow], [{ type: 'someone', personId: quiet.person.id }]) : say(FEELING.lonely, [today, tomorrow])
    case 'stressed': return say([FEELING.stressed, timeLeft(data, now)].filter(Boolean).join(' '), [today, nextMeeting(data, now) ? { intent: 'prep' } : null, { intent: 'day', topic: 'skip', when: daySpan(isoDate(now)) }])
    case 'angry': {
      const line = person && disagreement(data, person.id, now)
      return person && line ? say(angryWith(line), [{ intent: 'best-time', people: [person.id] }, { intent: 'open', people: [person.id] }]) : say(FEELING.angry, [tomorrow, { intent: 'best-time', when: tomorrow.when }])
    }
    case 'happy': return say(FEELING.happy, [{ intent: 'reach' }, tomorrow])
    case 'sad': return say(FEELING.sad, [{ intent: 'reach' }, today])
    case 'bored': {
      const since = quiet?.person.lastContact
      return quiet && since ? say(boredWith(ownName(quiet.person), dateWord(since.slice(0, 10), data, now)), [writeTo(quiet.person.id, ownName(quiet.person)), today], [{ type: 'someone', personId: quiet.person.id }]) : say(FEELING.bored, [today, tomorrow])
    }
    default: return say(FEELING.other, [tomorrow, { intent: 'reach' }], [rowsCard({ icon: 'check', title: WRITE.rateRow('today'), to: { sheet: 'rate', id: isoDate(now) } })])
  }
})
