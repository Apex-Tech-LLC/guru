import type { AppData, Meeting, Person } from '../../types'
import { isoDate, parseIsoDate } from '../../engine/dates'
import { framingFor } from '../../engine/framing'
import { firstName, possessive } from '../../engine/names'
import { daysSinceContact } from '../../engine/people'
import { formatOf } from '../../lib/format'
import { personReading, prepFor, reachFor, someoneToReach } from '../../reading/people'
import { listOf } from '../../screens/me/say'
import { hourWord, momentOf, numberWord, spanWords } from '../phrase'
import type { Answer, Answers, PeopleIntent, Understood } from '../types'
import { nextQuestions, type Question } from '../wording'
import { agendaCards, bounds, noMeeting, planned } from './agenda'
import { birthRow } from './best'
import { clockOf, daysOf, daySpan, dayWord } from './days'
import { birthday } from './year'
import { why } from './why'
import { addRow, nameOf } from './who'
const usual: Question[] = [{ intent: 'reach' }, { intent: 'birthday', next: true }, { intent: 'known' }]

const ownName = (text: string, p: Person, data: AppData) => text.replaceAll(firstName(p.name), () => nameOf(data, p.id))

function personNext(u: Understood, data: AppData, now: Date): Question[] {
  const id = u.people[0], meeting = planned(data, now, [id])[0]
  const withPerson = (intent: Question['intent'], rest: Partial<Question> = {}): Question => ({ intent, people: [id], ...rest })
  const prep: Question = meeting
    && isoDate(new Date(meeting.start)) === isoDate(now)
    ? { intent: 'prep', when: { ...daySpan(now), at: clockOf(new Date(meeting.start)) } }
    : withPerson('prep')
  if (!u.situation) return [prep, withPerson('open'), withPerson('person', { situation: 'disagree' })]
  if (u.situation === 'cares') return [
    withPerson('prep'),
    withPerson('person', { situation: 'disagree' }),
    withPerson('person', { situation: 'thanks' })
  ]
  if (u.situation === 'disagree') return [withPerson('person', { situation: 'bad-news' }), withPerson('open'), prep]
  if (u.situation === 'bad-news') return [withPerson('open'), withPerson('birthday'), withPerson('best-time')]
  return [withPerson('best-time'), withPerson('known'), withPerson('person', { situation: 'thanks' })]
}

const person: Answer = (u, data, now, zone) => {
  if (u.intent === 'why') return why(u, data, now, zone)
  const p = data.people.find(p => p.id === u.people[0])!, r = personReading(data, p.id, now)!
  const rows = [...r.rows, ...r.more], row = rows.find(r => r.id === (u.situation ?? 'ask'))
  const name = nameOf(data, p.id)
  if (!row) {
    const year = !!p.birth?.monthDay
    return {
      text: `I do not know ${possessive(name)} ${year ? 'birth year' : 'birthday'} yet. Add it, and I can tell you more.`,
      cards: [birthRow(p, year)],
      replies: nextQuestions(usual, u, data, now),
      topic: u
    }
  }
  const m = planned(data, now, [p.id]).find(m => isoDate(new Date(m.start)) === isoDate(now))
  const manual = p.manual.find(s => s.trim()), text = `${ownName(row.text, p, data)}${!u.situation
    && m ? ` You meet ${name} today at ${hourWord(new Date(m.start), data.settings)}.` : ''}`
  return {
    text,
    cards: [{ type: 'someone', personId: p.id, ...(!u.situation && manual ? { text: manual } : {}) }],
    replies: nextQuestions([
      ...u.people.slice(1).map(id => ({ intent: 'person' as const, people: [id], situation: u.situation })),
      ...personNext(u, data, now)
    ], u, data, now),
    topic: u
  }
}

function matchQuestions(id: string, work: boolean): Question[] {
  if (work) return [
    { intent: 'prep', people: [id] },
    { intent: 'person', people: [id], situation: 'disagree' },
    { intent: 'person', people: [id], situation: 'thanks' }
  ]
  return [
    { intent: 'person', people: [id], situation: 'ask' },
    { intent: 'best-time', people: [id] },
    { intent: 'person', people: [id], situation: 'disagree' }
  ]
}
const match: Answer = (u, data, now, zone) => {
  if (u.intent === 'why') return why(u, data, now, zone)
  if (u.topic === 'animals') return {
    text: 'I do not match people by their animal years. I can compare you with one person by both birthdays.',
    cards: [],
    replies: nextQuestions(usual, u, data, now),
    topic: u
  }
  if (u.people.length > 1) {
    const id = u.people.find(id => !!data.people.find(p => p.id === id)?.birth?.date) ?? u.people[0]
    return {
      text: 'I can only compare you with one person, not two others.',
      cards: [],
      replies: nextQuestions([
        { intent: 'match', people: [id] },
        { intent: 'person', people: [id], situation: 'cares' },
        { intent: 'reach' }
      ], u, data, now),
      topic: u
    }
  }
  if (!data.profile.birth?.date) return {
    text: 'I can compare you only when I know your birthday.',
    cards: [{ type: 'rows', items: [{ icon: 'sun', title: 'Add your birthday', to: { href: '#/welcome/1' } }] }],
    replies: nextQuestions(usual, u, data, now),
    topic: u
  }
  const p = data.people.find(p => p.id === u.people[0])!, name = nameOf(data, p.id)
  const r = personReading(data, p.id, now)!
  if (!p.birth?.date
    || !r.pair.easy.length
    && !r.pair.hard.length) return {
      text: `I can compare you only when I know ${possessive(name)} ${p.birth?.monthDay ? 'birth year' : 'birthday'}.`,
      cards: [birthRow(p, !!p.birth?.monthDay)],
      replies: nextQuestions([
        { intent: 'person', people: [p.id], situation: 'ask' },
        { intent: 'open', people: [p.id] },
        { intent: 'birthday', people: [p.id] }
      ], u, data, now),
      topic: u
    }
  const easy = r.pair.easy, hard = r.pair.hard
  const easyText = easy.length ? `Easy between you: ${listOf(easy.map(r => r.title.toLowerCase()))}.` : 'No easy part stands out.'
  const hardText = hard.length ? ` Harder: ${listOf(hard.map(r => r.title.toLowerCase()))}.` : '', text = easyText + hardText
  const work = framingFor(p.role) === 'workplace'
  return {
    text,
    cards: [{
      type: 'rows',
      items: [...easy, ...hard].map(row => ({ title: row.title, sub: ownName(row.text, p, data) }))
    }],
    replies: nextQuestions(matchQuestions(p.id, work), u, data, now),
    topic: u
  }
}

function prepSentence(u: Understood, data: AppData, now: Date, start: Date, found: boolean, intro: string, openers: string[]): string {
  if (!found && u.when) {
    const at = momentOf(u.when)
    const when = at ? `${dayWord(at, data, now, true, true)} at ${formatOf(data.settings).time(at)}` : spanWords(u.when, data, now)
    const next = `${dayWord(start, data, now, true, true)} at ${hourWord(start, data.settings)}`
    return `I see no meeting ${when}. The next one is ${next}.`
  }
  if (u.when || u.next) return `${intro} Start with ${openers[0]}`
  return `Start with ${openers[0]} Or try ${openers[1]}`
}

const prep: Answer = (u, data, now) => {
  const all = planned(data, now, u.people), at = u.when && momentOf(u.when)
  const candidates = u.when
    ? all.filter(m => {
      const { start, end } = bounds(u.when!)
      return new Date(m.start) >= start
        && new Date(m.start) < end
        && daysOf(u.when!).some(day => isoDate(day) === isoDate(new Date(m.start)))
    })
    : all
  const m = at ? candidates.find(m => +new Date(m.start) === +at) : candidates[0]
  if (!m && !all.length) return noMeeting(u, data, now)
  const chosen = m ?? all[0], r = prepFor(data, chosen.id, now)!
  const block = r.blocks.find(b => b.face && u.people.includes(b.face.id)) ?? r.blocks[0], start = new Date(chosen.start)
  const name = block.face ? nameOf(data, block.face.id) : null
  const names = u.people.length ? name : listOf(chosen.attendeeIds.filter(id => data.people.some(p => p.id === id)).map(id => nameOf(data, id)))
  const words = names ? `You meet ${names}` : 'Your meeting is', kind = r.hour?.kind
  const hour = kind === 'best' ? ', in your best hour' : kind === 'good' ? ', in a good hour' : kind === 'careful' ? ', in a slow hour for you' : ''
  const intro = `${words} ${dayWord(start, data, now, true, true)} at ${hourWord(start, data.settings)}${hour}.`
  const text = prepSentence(u, data, now, start, !!m, intro, block.openers)
  const ids = chosen.attendeeIds.filter(id => data.people.some(p => p.id === id)), primary = block.face?.id ?? ids[0]
  const forNextMeeting = u.next && !u.when
  const questions: Question[] = [
    { intent: 'open', people: primary ? [primary] : [] },
    { intent: 'person', people: primary ? [primary] : [], situation: forNextMeeting ? 'cares' : 'disagree' },
    { intent: 'person', people: primary ? [primary] : [], situation: forNextMeeting ? 'disagree' : 'bad-news' }
  ]
  if (u.when && !at && candidates[1]) {
    const next = new Date(candidates[1].start)
    questions.unshift({ intent: 'prep', when: { ...daySpan(next), at: clockOf(next) } })
  }
  return {
    text,
    cards: [{ type: 'prep', meetingId: chosen.id }],
    replies: nextQuestions(questions, u, data, now),
    topic: { ...u, people: primary ? [primary] : [] }
  }
}
type OpenRow = AppData['reminders'][number] & { personId?: string }

function openSentence(u: Understood, data: AppData, now: Date, rows: OpenRow[], name: string | undefined, m: Meeting | undefined): string {
  const n = rows.length, late = rows.filter(f => f.due && f.due < isoDate(now)).length
  if (!n) return `Nothing is open${name ? ` with ${name}` : ''}.`
  if (n > 1) {
    const quantity = n > 10 ? `You have ${n}` : numberWord(n), lead = `${quantity} things${late ? ' are open' : ''}.`
    if (late) return `${lead} ${numberWord(late)} ${late === 1 ? 'is' : 'are'} late.`
    if (rows[0].due) return `${lead} The first is due ${dayWord(parseIsoDate(rows[0].due), data, now, true, true)}.`
    return `${lead} The first has no day.`
  }
  if (u.when) return `One thing is due ${spanWords(u.when, data, now)}${late ? ', and it is late' : ''}.`
  if (m && isoDate(new Date(m.start)) === isoDate(now)) {
    return `One thing. Do it before you see ${name} at ${hourWord(new Date(m.start), data.settings)} today.`
  }
  if (rows[0].due) return `One thing, due ${dayWord(parseIsoDate(rows[0].due), data, now, true, true)}.`
  return 'One thing, without a day.'
}

function openQuestions(u: Understood, data: AppData, now: Date, n: number, m?: Meeting): Question[] {
  const id = u.people.length === 1 ? u.people[0] : undefined
  if (!id) return [{ intent: 'agenda', when: daySpan(now) }, { intent: 'reach' }, { intent: 'agenda' }]
  const known: Question = { intent: 'known', people: [id] }, best: Question = { intent: 'best-time', people: [id] }
  if (!n) return [known, best, { intent: 'reach' }]
  if (m && isoDate(new Date(m.start)) === isoDate(now)) {
    return [
      { intent: 'prep', when: { ...daySpan(now), at: clockOf(new Date(m.start)) } },
      known,
      { intent: 'person', people: [id], situation: 'disagree' }
    ]
  }
  if (data.people.find(p => p.id === id)?.role === 'family') {
    best.purpose = 'together'
    best.text = `call ${nameOf(data, id)}`
  }
  return [best, { intent: 'birthday', people: [id] }, known]
}

const open: Answer = (u, data, now) => {
  const today = isoDate(now)
  const owners = [{ id: undefined, list: data.reminders }, ...data.people.map(p => ({ id: p.id, list: p.followUps }))]
  const includesToday = u.when && daysOf(u.when).some(day => isoDate(day) === today), dueInSpan = (due?: string) => !!due
    && !!u.when
    && (includesToday
      && due < today
      || daysOf(u.when).some(day => isoDate(day) === due))
  const rows = owners.filter(p => !u.people.length
    || p.id
    && u.people.includes(p.id)).flatMap(p => p.list.filter(f => !f.doneAt
      && (!u.when
        || dueInSpan(f.due))).map(f => ({ ...f, personId: p.id }))).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999')
          || a.createdAt.localeCompare(b.createdAt))
  const n = rows.length, late = rows.filter(f => f.due && f.due < today).length
  const id = u.people.length === 1 ? u.people[0] : undefined, name = id && nameOf(data, id)
  const m = id ? planned(data, now, [id])[0] : undefined
  let text = openSentence(u, data, now, rows, name, m)
  if (u.when && (!n || includesToday && u.when.kind !== 'week')) {
    const due = n - late, when = spanWords(u.when, data, now)
    if (!n) {
      const anyOpen = owners.some(p => (!u.people.length || p.id && u.people.includes(p.id)) && p.list.some(f => !f.doneAt))
      text = anyOpen ? `Nothing is due ${when}.` : `Nothing is open${name ? ` with ${name}` : ''}.`
    } else if (late) {
      const dueText = due ? `${numberWord(due)} ${due === 1 ? 'thing is' : 'things are'} due` : 'Nothing is due'
      const lateText = due
        ? `${numberWord(late).toLowerCase()} ${late === 1 ? 'is' : 'are'} late`
        : `${numberWord(late).toLowerCase()} ${late === 1 ? 'thing is' : 'things are'} late`
      text = `${dueText} ${when}, ${due ? 'and' : 'but'} ${lateText}.`
    }
  }
  const questions = openQuestions(u, data, now, n, m)
  return {
    text,
    cards: agendaCards(rows.map(f => ({
      kind: 'follow-up',
      id: f.id,
      date: f.due ?? today,
      ...(f.personId ? { personId: f.personId } : {})
    }))),
    replies: nextQuestions(questions, u, data, now),
    topic: u
  }
}

const reach: Answer = (u, data, now, zone) => {
  if (u.intent === 'why') return why(u, data, now, zone)
  if (!data.people.length) return {
    text: 'Nobody has been added yet. Add the people you want to keep in touch with.',
    cards: [addRow()],
    replies: nextQuestions([{ intent: 'day' }, { intent: 'best-time' }, { intent: 'help' }], u, data, now),
    topic: u
  }
  const other = u.intent === 'other', shown = u.shown ?? []
  const candidates = data.people.filter(p => !shown.includes(p.id)
    && (daysSinceContact(p, now) ?? -1) >= 14).sort((a, b) => (a.lastContact ?? '').localeCompare(b.lastContact ?? ''))
  const r = other
    ? candidates[0]
    && reachFor(data, candidates[0].id, now)
    : u.people[0] ? reachFor(data, u.people[0], now) : someoneToReach(data, now)
  if (!r) {
    const text = `Nobody ${other ? 'else ' : ''}needs a message from you right now.`
    return {
      text,
      cards: [],
      replies: nextQuestions([
        { intent: 'birthday', next: true },
        ...data.people.filter(p => p.followUps.some(f => !f.doneAt)).slice(0, 1).map(p => ({ intent: 'open' as const, people: [p.id] })),
        { intent: 'agenda', when: daySpan(now) }
      ], u, data, now),
      topic: { ...u, intent: 'reach', ...(shown.length ? { shown } : {}) }
    }
  }
  const name = nameOf(data, r.id), person = data.people.find(p => p.id === r.id)!
  const days = daysSinceContact(person, now), contact = days === 0
    ? `You talked with ${name} today, so there is no hurry.`
    : days === 1 ? `You talked with ${name} yesterday, so there is no hurry.` : ''
  const action = other ? `${name} is next. A short hello is enough there too.` : `Write to ${name}. A short hello is enough.`
  const text = contact ? `${contact} A short hello is enough.` : action, more = candidates.some(p => p.id !== r.id)
  const questions: Question[] = other
    ? [
      { intent: 'known', people: [r.id] },
      { intent: 'best-time', people: [r.id], text: `write to ${name}` },
      { intent: more ? 'other' : 'birthday', ...(more ? { of: 'reach' as const } : { next: true as const }) }
    ]
    : [
      { intent: 'other', of: 'reach' },
      { intent: 'known', people: [r.id] },
      { intent: 'best-time', people: [r.id], text: `write to ${name}` }
    ]
  return {
    text,
    cards: [{ type: 'someone', personId: r.id, text: r.line }],
    replies: nextQuestions(questions, u, data, now),
    topic: { ...u, intent: 'reach', people: [r.id], shown: [r.id, ...shown] }
  }
}
export const people: Answers<PeopleIntent> = { person, match, prep, open, birthday, reach }
