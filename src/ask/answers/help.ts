// How GURU works. The texts stand in `content/talk.ts`, and the rows carry the names and the small lines they have in Me.
import { HELP_ROWS as ROW } from '../../content/memory'
import { HELP, helpOn } from '../../content/talk'
import { isoDate } from '../../engine/dates'
import { deviceWord } from '../../lib/device'
import { aiSub, hoursSub, installRow, lastOneSub, serverSub, serviceName, thirtySub, whereSub, workSub } from '../../screens/me/say'
import type { AppData, ChatCard, ChatLink } from '../../types'
import type { Answer, Understood } from '../types'
import type { Question } from '../wording'
import { asked, recordLine } from './asked'
import { daySpan, follow, nextMeeting, openWith, reply, rowsCard, words } from './shared'

type Row = Extract<ChatCard, { type: 'rows' }>['items'][number]
const row = (icon: string, title: string, to: ChatLink, sub?: string): Row => ({ icon, title, ...sub ? { sub } : {}, to })
const sheet = (name: string): ChatLink => ({ sheet: name })

interface Help { text: string; rows?: Row[]; cards?: ChatCard[]; next: (Question | null)[] }
type Topic = (data: AppData, now: Date, device: string) => Help

const all: Question = { intent: 'help' }
const topic = (t: string): Question => ({ intent: 'help', topic: t })
const privacy = topic('privacy'), backup = topic('backup'), known: Question = { intent: 'known' }, birthdays: Question = { intent: 'birthday' }
const today = (now: Date): Question => ({ intent: 'agenda', when: daySpan(isoDate(now)) })
const day = (now: Date, at = 0): Question => ({ intent: 'day', when: daySpan(isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + at))) })
const backupRow = (data: AppData, now: Date): Row => row('save', ROW.backup, { act: 'backup' }, lastOneSub(data, now).split('. ')[0].replace(/\.$/, ''))
const aiRow = (data: AppData): Row[] => data.settings.ai ? [row('star', ROW.ai, sheet('ai'), aiSub(data.settings.ai))] : []
const calendarOut = (data: AppData, now: Date): Row => row('plan', ROW.calendarOut, sheet('calendar-out'), thirtySub(data, now))
const calendarIn: Row = row('down', ROW.calendarIn, sheet('calendar-in'), ROW.calendarInSub)
const birthTopics: Question[] = [{ intent: 'charts' }]

const TOPICS: Record<string, Topic> = {
  all: (_d, now) => ({ text: HELP.all, rows: [row('ask', ROW.all, sheet('ask-more'))], next: [{ intent: 'best-time' }, today(now), { intent: 'reach' }] }),
  'add-person': () => ({ text: HELP['add-person'], rows: [row('people', ROW.addPerson, sheet('person')), row('down', ROW.contacts, sheet('contacts'))], next: [birthdays, known, all] }),
  contacts: () => ({ text: HELP.contacts, rows: [row('down', ROW.contacts, sheet('contacts'))], next: [topic('add-person'), birthdays, all] }),
  'change-meeting': (data, now) => {
    const meeting = nextMeeting(data, now)
    if (!meeting) return { text: ROW.noMeeting, rows: [row('plan', 'Add a meeting', sheet('meeting'))], next: [today(now), all] }
    return { text: HELP['change-meeting'], cards: [{ type: 'agenda', items: [{ kind: 'meeting', id: meeting.id, date: isoDate(new Date(meeting.start)) }] }], next: [today(now), { intent: 'prep' }, all] }
  },
  calendar: (data, now) => ({ text: HELP.calendar, rows: [calendarOut(data, now), calendarIn], next: [topic('reminders'), topic('change-meeting'), { intent: 'agenda', when: daySpan(isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1))) }] }),
  'calendar-in': (_d, now) => ({ text: HELP['calendar-in'], rows: [calendarIn], next: [topic('change-meeting'), { intent: 'agenda', when: daySpan(isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1))) }, all] }),
  reminders: (data, now) => {
    const open = openWith(data)
    return { text: HELP.reminders, rows: [row('bell', ROW.reminder, sheet('follow-up')), calendarOut(data, now)], next: [open ? { intent: 'open', people: [open.id] } : { intent: 'open' }, today(now), all] }
  },
  mornings: (_d, now, device) => ({ text: helpOn.mornings(device), rows: [row('me', ROW.mornings, { href: '#/me' })], next: [topic('reminders'), day(now, 1), all] }),
  'my-birthday': (data, now) => data.profile.birth && !data.profile.sampleBirth
    ? { text: HELP['my-birthday'], rows: [row('edit', ROW.editBirth, { href: '#/welcome/1?edit' })], next: [...birthTopics, day(now), known] }
    : { text: HELP['no-birthday'], rows: [row('sun', 'Add your birthday', { href: '#/welcome/1' })], next: [day(now), known, all] },
  'birth-time': (_d, now) => ({ text: HELP['birth-time'], rows: [row('clock', ROW.birthTime, { href: '#/welcome/2?edit' })], next: [...birthTopics, day(now), known] }),
  backup: (data, now) => ({ text: HELP.backup, rows: [backupRow(data, now)], next: [privacy, topic('change-meeting')] }),
  install: (_d, _n, device) => ({ text: HELP.install, rows: [row('home', installRow(device as 'phone').title, sheet('install'), installRow(device as 'phone').sub)], next: [backup, privacy, all] }),
  delete: (data, now, device) => ({ text: helpOn.delete(device), rows: [backupRow(data, now), row('trash', ROW.delete, sheet('delete-all'))], next: [backup, privacy, all] }),
  ai: data => ({ text: data.settings.ai ? helpOn.ai(serviceName(data.settings.ai)) : HELP['ai-off'], rows: [row('star', ROW.ai, sheet('ai'), aiSub(data.settings.ai))], next: [privacy, topic('about'), all] }),
  privacy: (data, _n, device) => ({
    text: data.settings.ai ? helpOn.privateWith(device, serviceName(data.settings.ai)) : helpOn.private(device),
    rows: [...aiRow(data), row('me', ROW.data, { href: '#/me' })], next: [backup, known],
  }),
  server: (data, now) => ({ text: HELP.server, rows: [row('web', ROW.server, sheet('server'), serverSub(data.settings))], next: [day(now), all] }),
  look: (_d, now, device) => ({ text: helpOn.look(device), rows: [row('moon', ROW.look, sheet('look'))], next: [day(now), all] }),
  hours: (data, now) => ({ text: HELP.hours, rows: [row('clock', ROW.hours, sheet('hours'), hoursSub(data.settings)), row('clock', ROW.work, sheet('work'), workSub(data.settings))], next: [day(now), all] }),
  where: (data, now, device) => ({ text: HELP.where, rows: [row('pin', ROW.where, sheet('where'), whereSub(data.profile, now, device as 'phone'))], next: [day(now), all] }),
  language: (_d, now) => ({ text: HELP.language, next: [day(now), all] }),
  about: (data, now) => ({ text: words(HELP.about, recordLine(data, now)), next: [{ intent: 'worked' }, { intent: 'worked', topic: 'hours' }, { intent: 'best-time' }, day(now)] }),
}

export const help: Answer = asked((u: Understood, data, now) => {
  const name = u.topic && u.topic in TOPICS ? u.topic : 'all', found = TOPICS[name](data, now, deviceWord())
  return reply(u, found.text, [...found.cards ?? [], ...found.rows?.length ? [rowsCard(...found.rows)] : []], follow(u, data, now, ...found.next), { topic: name })
})
