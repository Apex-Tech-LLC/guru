// The first questions, and the lines of the sheet "What else GURU can do". Each is written through `questionFor` where it is a question,
// and is made for this user: without a birthday, without people, or about the person whose page led here.
import { addDays, hhmm, isoDate, startOfDay } from '../engine/dates'

import type { AppData, Person } from '../types'
import { ahead, closest, daySpan, isWork, lastMonth, lookUp, nameOf, nextMeeting, nextWeek, timePerson } from './answers/shared'
import type { Examples, Starter } from './types'
import { questionFor, type Question } from './wording'

/** A starter is a question that `understand` reads as it is written, or a line to write down. */
interface Pick { starter: Starter; asks: boolean }

const ask = (icon: Starter['icon'], question: Question | string | null, sub: string, data: AppData, now: Date): Pick | null => {
  const text = typeof question === 'string' ? question : question && questionFor(ahead(question, data, now, true), data, now)
  return text ? { starter: { icon, text, sub }, asks: typeof question !== 'string' } : null
}
const write = (icon: Starter['icon'], text: string, sub: string): Pick => ({ starter: { icon, text, sub }, asks: false })

/** The meeting that runs or comes next as a question, and who is in it: "Get me ready for my 3 pm" today, "… for my meeting with Alex" on another day. */
function prepFor(data: AppData, now: Date, people: string[] = []): { question: Question; who?: string } | null {
  const meeting = nextMeeting(data, now, people[0]), start = meeting && new Date(meeting.start)
  if (!meeting || !start) return null
  const who = meeting.attendeeIds.find(id => data.people.some(p => p.id === id))
  if (isoDate(start) === isoDate(now)) return { question: { intent: 'prep', when: daySpan(isoDate(start), hhmm(start)) }, who }
  return { question: { intent: 'prep', ...who ? { people: [who] } : {}, next: true }, who }
}

const KEYS_NOTE = 'Note on {name}: keys on the 28th'
const BANK = 'Remind me to call the bank tomorrow'
const noteFor = (p: Person, data: AppData): string => isWork(p) ? `Note on ${nameOf(data, p)}: likes short messages` : KEYS_NOTE.replace('{name}', nameOf(data, p))

function ownStarters(data: AppData, now: Date): Pick[] {
  const boss = timePerson(data, now), born = !!data.profile.birth, kin = boss ? undefined : closest(data), prep = prepFor(data, now)
  // Nobody stands in two of the four: the people of the first two are not looked up again.
  const look = lookUp(data, [boss?.id ?? kin?.id, prep?.who].filter((id): id is string => !!id))
  const first: Question | null = boss ? { intent: 'best-time', people: [boss.id], purpose: 'ask', text: `ask ${nameOf(data, boss)} for more budget` }
    : kin ? { intent: 'best-time', people: [kin.id], purpose: 'together', text: `call ${nameOf(data, kin)}` } : null
  const time = (born && ask('clock', first ?? { intent: 'best-time' }, 'Find a time', data, now)) || ask('sun', { intent: 'day' }, 'See your day', data, now)
  const ready = ask('check', prep?.question ?? null, 'Get ready for a meeting', data, now) ?? write('plan', 'Lunch tomorrow at noon', 'Add a meeting')
  const people = look ? ask('people', { intent: 'person', people: [look.id], situation: 'ask' }, 'Look someone up', data, now)
    : data.people.length ? ask('people', { intent: 'reach' }, 'Keep in touch', data, now) : ask('people', { intent: 'help', topic: 'add-person' }, 'Add someone', data, now)
  const note = look && !isWork(look) ? write('note', noteFor(look, data), 'Write something down') : write('note', BANK, 'Write something down')
  return [time!, ready, people!, note]
}

function aboutStarters(p: Person, data: AppData, now: Date): Pick[] {
  const one = [p.id]
  // Without a birthday there is no hour to find: then the first question is who they are.
  const time = ask('clock', { intent: 'best-time', people: one }, 'Find a time', data, now) ?? ask('star', { intent: 'person', people: one }, 'See who they are', data, now)
  const ready = prepFor(data, now, one) ? ask('check', { intent: 'prep', people: one, next: true }, 'Get ready for a meeting', data, now) : ask('check', { intent: 'open', people: one }, 'See what is open', data, now)
  return [time!, ask('people', { intent: 'person', people: one, situation: 'ask' }, 'Look them up', data, now)!, ready!, write('note', noteFor(p, data), 'Write something down')]
}

function picks(data: AppData, now: Date, about: string | null): Pick[] {
  const person = data.people.find(p => p.id === about)
  return person ? aboutStarters(person, data, now) : ownStarters(data, now)
}

/** Exactly four first questions from the user's own day, or about one person when their page led here. */
export function startersFor(data: AppData, now: Date, about: string | null = null): Starter[] {
  return picks(data, now, about).map(pick => pick.starter)
}

/** The starters that are questions, not lines to write down: what "hello" offers. */
export function askingStarters(data: AppData, now: Date): string[] {
  return picks(data, now, null).filter(pick => pick.asks).map(pick => pick.starter.text)
}

// ---------- the sheet "What else GURU can do" ----------

function nextMonday(now: Date): string {
  const today = startOfDay(now)
  return isoDate(addDays(today, (8 - today.getDay()) % 7 || 7))
}

/** Groups of questions for the sheet. A line that this user cannot get an answer to is left out, and so is a group without lines. */
export function examplesFor(data: AppData, now: Date): Examples[] {
  const work = data.people.filter(isWork), named = (p: Person | undefined) => p ? nameOf(data, p) : ''
  const oldest = [...work].filter(p => p.lastContact).sort((a, b) => a.lastContact!.localeCompare(b.lastContact!))[0] ?? work[0]
  const boss = timePerson(data, now), friend = lookUp(data), other = data.people.find(p => p.role === 'coworker') ?? work.find(p => p !== boss)
  const tomorrow = isoDate(addDays(startOfDay(now), 1))
  const said = (q: Question | string | false | null): string[] => { const text = typeof q === 'string' ? q : q ? questionFor(ahead(q, data, now, true), data, now) : null; return text ? [text] : [] }
  const groups: Examples[] = [
    { title: 'Days and hours', lines: [...said({ intent: 'best-time' }), ...said({ intent: 'good-time', when: daySpan(tomorrow, '16:00'), text: 'signing the lease' }), ...said({ intent: 'day', when: nextWeek(data, now) })] },
    { title: 'People', lines: [...said(oldest ? { intent: 'person', people: [oldest.id], situation: 'bad-news' } : null), ...said(nextMeeting(data, now) ? { intent: 'prep' } : null), ...said({ intent: 'birthday' })] },
    { title: 'Writing down', lines: [BANK, friend ? `Lunch with ${named(friend)} on Saturday at noon` : 'Lunch on Saturday at noon', 'I want to read one book a month'] },
    { title: 'Words to send', lines: [...said({ intent: 'say', message: 'late', people: boss ? [boss.id] : [] }), ...said({ intent: 'say', message: 'no', people: other ? [other.id] : [] })] },
    { title: 'Calendar', lines: [...data.settings.lunar ? ['When is Tết?', 'What is 10/3 lunar this year?'] : said({ intent: 'when-is', topic: 'full-moon' }), ...said({ intent: 'agenda', when: daySpan(nextMonday(now)) })] },
    { title: 'Looking back', lines: [...said(other ? { intent: 'back', people: [other.id], when: lastMonth(now) } : null), ...said({ intent: 'worked', topic: 'hours' })] },
    { title: 'GURU itself', lines: [...said({ intent: 'help', topic: 'about' }), ...said({ intent: 'help', topic: 'privacy' }), ...said({ intent: 'help', topic: 'backup' })] },
  ]
  return groups.filter(group => group.lines.length > 0)
}
