import type { AppData, Person } from '../../types'
import { addDays, ageOn, isoDate, parseIsoDate } from '../../engine/dates'
import { framingFor } from '../../engine/framing'
import { firstName, possessive } from '../../engine/names'
import { daysSinceContact, nextBirthdayDate } from '../../engine/people'
import { formatOf } from '../../lib/format'
import { personReading, prepFor, reachFor, someoneToReach } from '../../reading/people'
import { listOf } from '../../screens/me/say'
import { hourWord, momentOf, numberWord, spanWords } from '../phrase'
import type { Answer, Answers, PeopleIntent, Understood } from '../types'
import { nextQuestions, type Question } from '../wording'
import { agendaCards, agendaItems, bounds, noMeeting, planned } from './agenda'
import { birthRow } from './best'
import { bareDay, clockOf, daysOf, daySpan, dayWord } from './days'
import { dateDistance, fullDate, yearSpan } from './year'
import { why } from './why'
import { addRow, nameOf } from './who'

const usual: Question[] = [{ intent: 'reach' }, { intent: 'birthday', next: true }, { intent: 'known' }]
function birthdayList(items: string[]): string {
  const text = listOf(items), last = items.at(-1)
  return items.length > 1 ? text.replace(` and ${last}`, `, and ${last}`) : text
}
const ownName = (text: string, p: Person, data: AppData) => text.replaceAll(firstName(p.name), () => nameOf(data, p.id))
function personNext(u: Understood, data: AppData, now: Date): Question[] {
  const id = u.people[0], meeting = planned(data, now, [id])[0], withPerson = (intent: Question['intent'], rest: Partial<Question> = {}): Question => ({ intent, people: [id], ...rest })
  const prep: Question = meeting && isoDate(new Date(meeting.start)) === isoDate(now) ? { intent: 'prep', when: { ...daySpan(now), at: clockOf(new Date(meeting.start)) } } : withPerson('prep')
  if (!u.situation) return [prep, withPerson('open'), withPerson('person', { situation: 'disagree' })]
  if (u.situation === 'cares') return [withPerson('prep'), withPerson('person', { situation: 'disagree' }), withPerson('person', { situation: 'thanks' })]
  if (u.situation === 'disagree') return [withPerson('person', { situation: 'bad-news' }), withPerson('open'), prep]
  if (u.situation === 'bad-news') return [withPerson('open'), withPerson('birthday'), withPerson('best-time')]
  return [withPerson('best-time'), withPerson('known'), withPerson('person', { situation: 'thanks' })]
}
const person: Answer = (u, data, now, zone) => {
  if (u.intent === 'why') return why(u, data, now, zone)
  const p = data.people.find(p => p.id === u.people[0])!, r = personReading(data, p.id, now)!, rows = [...r.rows, ...r.more]
  const row = rows.find(r => r.id === (u.situation ?? 'ask')), name = nameOf(data, p.id)
  if (!row) { const year = !!p.birth?.monthDay; return { text: `I do not know ${possessive(name)} ${year ? 'birth year' : 'birthday'} yet. Add it, and I can tell you more.`, cards: [birthRow(p, year)], replies: nextQuestions(usual, u, data, now), topic: u } }
  const m = planned(data, now, [p.id]).find(m => isoDate(new Date(m.start)) === isoDate(now)), manual = p.manual.find(s => s.trim())
  const text = `${ownName(row.text, p, data)}${!u.situation && m ? ` You meet ${name} today at ${hourWord(new Date(m.start), data.settings)}.` : ''}`
  return { text, cards: [{ type: 'someone', personId: p.id, ...(!u.situation && manual ? { text: manual } : {}) }], replies: nextQuestions([...u.people.slice(1).map(id => ({ intent: 'person' as const, people: [id], situation: u.situation })), ...personNext(u, data, now)], u, data, now), topic: u }
}
const match: Answer = (u, data, now, zone) => {
  if (u.intent === 'why') return why(u, data, now, zone)
  if (u.topic === 'animals') return { text: 'I do not match people by their animal years. I can compare you with one person by both birthdays.', cards: [], replies: nextQuestions(usual, u, data, now), topic: u }
  if (u.people.length > 1) { const id = u.people.find(id => !!data.people.find(p => p.id === id)?.birth?.date) ?? u.people[0]; return { text: 'I can only compare you with one person, not two others.', cards: [], replies: nextQuestions([{ intent: 'match', people: [id] }, { intent: 'person', people: [id], situation: 'cares' }, { intent: 'reach' }], u, data, now), topic: u } }
  if (!data.profile.birth?.date) return { text: 'I can compare you only when I know your birthday.', cards: [{ type: 'rows', items: [{ icon: 'sun', title: 'Add your birthday', to: { href: '#/welcome/1' } }] }], replies: nextQuestions(usual, u, data, now), topic: u }
  const p = data.people.find(p => p.id === u.people[0])!, name = nameOf(data, p.id), r = personReading(data, p.id, now)!
  if (!p.birth?.date || !r.pair.easy.length && !r.pair.hard.length) return { text: `I can compare you only when I know ${possessive(name)} ${p.birth?.monthDay ? 'birth year' : 'birthday'}.`, cards: [birthRow(p, !!p.birth?.monthDay)], replies: nextQuestions([{ intent: 'person', people: [p.id], situation: 'ask' }, { intent: 'open', people: [p.id] }, { intent: 'birthday', people: [p.id] }], u, data, now), topic: u }
  const easy = r.pair.easy, hard = r.pair.hard, text = `${easy.length ? `Easy between you: ${listOf(easy.map(r => r.title.toLowerCase()))}.` : 'No easy part stands out.'}${hard.length ? ` Harder: ${listOf(hard.map(r => r.title.toLowerCase()))}.` : ''}`
  const work = framingFor(p.role) === 'workplace'
  return { text, cards: [{ type: 'rows', items: [...easy, ...hard].map(row => ({ title: row.title, sub: ownName(row.text, p, data) })) }], replies: nextQuestions(work ? [{ intent: 'prep', people: [p.id] }, { intent: 'person', people: [p.id], situation: 'disagree' }, { intent: 'person', people: [p.id], situation: 'thanks' }] : [{ intent: 'person', people: [p.id], situation: 'ask' }, { intent: 'best-time', people: [p.id] }, { intent: 'person', people: [p.id], situation: 'disagree' }], u, data, now), topic: u }
}
const prep: Answer = (u, data, now) => {
  const all = planned(data, now, u.people), at = u.when && momentOf(u.when)
  const candidates = u.when ? all.filter(m => { const { start, end } = bounds(u.when!); return new Date(m.start) >= start && new Date(m.start) < end && daysOf(u.when!).some(day => isoDate(day) === isoDate(new Date(m.start))) }) : all
  const m = at ? candidates.find(m => +new Date(m.start) === +at) : candidates[0]
  if (!m && !all.length) return noMeeting(u, data, now)
  const chosen = m ?? all[0], r = prepFor(data, chosen.id, now)!, block = r.blocks.find(b => b.face && u.people.includes(b.face.id)) ?? r.blocks[0], start = new Date(chosen.start), name = block.face ? nameOf(data, block.face.id) : null
  const names = u.people.length ? name : listOf(chosen.attendeeIds.filter(id => data.people.some(p => p.id === id)).map(id => nameOf(data, id)))
  const words = names ? `You meet ${names}` : 'Your meeting is', kind = r.hour?.kind, f = formatOf(data.settings)
  const hour = kind === 'best' ? ', in your best hour' : kind === 'good' ? ', in a good hour' : kind === 'careful' ? ', in a slow hour for you' : ''
  const intro = `${words} ${dayWord(start, data, now)} at ${hourWord(start, data.settings)}${hour}.`
  const text = !m && u.when ? `I see no meeting ${at ? `${dayWord(at, data, now)} at ${f.time(at)}` : spanWords(u.when, data, now)}. The next one is ${dayWord(start, data, now)} at ${hourWord(start, data.settings)}.` : u.when || u.next ? `${intro} Start with ${block.openers[0]}` : `Start with ${block.openers[0]} Or try ${block.openers[1]}`
  const ids = chosen.attendeeIds.filter(id => data.people.some(p => p.id === id)), primary = block.face?.id ?? ids[0], nextMeeting = u.next && !u.when
  const questions: Question[] = [{ intent: 'open', people: primary ? [primary] : [] }, { intent: 'person', people: primary ? [primary] : [], situation: nextMeeting ? 'cares' : 'disagree' }, { intent: 'person', people: primary ? [primary] : [], situation: nextMeeting ? 'disagree' : 'bad-news' }]
  if (u.when && !at && candidates[1]) {
    const next = new Date(candidates[1].start)
    questions.unshift({ intent: 'prep', when: { ...daySpan(next), at: clockOf(next) } })
  }
  return { text, cards: [{ type: 'prep', meetingId: chosen.id }], replies: nextQuestions(questions, u, data, now), topic: { ...u, people: primary ? [primary] : [] } }
}
const open: Answer = (u, data, now) => {
  const today = isoDate(now), owners = [{ id: undefined, list: data.reminders }, ...data.people.map(p => ({ id: p.id, list: p.followUps }))]
  const includesToday = u.when && daysOf(u.when).some(day => isoDate(day) === today)
  const dueInSpan = (due?: string) => !!due && !!u.when && (includesToday && due < today || daysOf(u.when).some(day => isoDate(day) === due))
  const rows = owners.filter(p => !u.people.length || p.id && u.people.includes(p.id)).flatMap(p => p.list.filter(f => !f.doneAt && (!u.when || dueInSpan(f.due))).map(f => ({ ...f, personId: p.id }))).sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.createdAt.localeCompare(b.createdAt))
  const n = rows.length, late = rows.filter(f => f.due && f.due < today).length, id = u.people.length === 1 ? u.people[0] : undefined, name = id && nameOf(data, id), m = id ? planned(data, now, [id])[0] : undefined
  let text = !n ? `Nothing is open${name ? ` with ${name}` : ''}.` : n === 1 ? u.when ? `One thing is due ${spanWords(u.when, data, now)}${late ? ', and it is late' : ''}.` : m && isoDate(new Date(m.start)) === today ? `One thing. Do it before you see ${name} at ${hourWord(new Date(m.start), data.settings)} today.` : rows[0].due ? `One thing, due ${dayWord(parseIsoDate(rows[0].due), data, now)}.` : 'One thing, without a day.' : `${n > 10 ? `You have ${n}` : numberWord(n)} things${late ? ' are open' : ''}.${late ? ` ${numberWord(late)} ${late === 1 ? 'is' : 'are'} late.` : rows[0].due ? ` The first is due ${dayWord(parseIsoDate(rows[0].due), data, now)}.` : ' The first has no day.'}`
  if (u.when && (!n || includesToday && u.when.kind !== 'week')) {
    const due = n - late, when = spanWords(u.when, data, now)
    if (!n) {
      const anyOpen = owners.some(p => (!u.people.length || p.id && u.people.includes(p.id)) && p.list.some(f => !f.doneAt))
      text = anyOpen ? `Nothing is due ${when}.` : `Nothing is open${name ? ` with ${name}` : ''}.`
    } else if (late) {
      const dueText = due ? `${numberWord(due)} ${due === 1 ? 'thing is' : 'things are'} due` : 'Nothing is due'
      const lateText = due ? `${numberWord(late).toLowerCase()} ${late === 1 ? 'is' : 'are'} late` : `${numberWord(late).toLowerCase()} ${late === 1 ? 'thing is' : 'things are'} late`
      text = `${dueText} ${when}, ${due ? 'and' : 'but'} ${lateText}.`
    }
  }
  const questions: Question[] = !id ? [{ intent: 'agenda', when: daySpan(now) }, { intent: 'reach' }, { intent: 'agenda' }] : !n ? [{ intent: 'known', people: [id] }, { intent: 'best-time', people: [id] }, { intent: 'reach' }] : m && isoDate(new Date(m.start)) === today ? [{ intent: 'prep', when: { ...daySpan(now), at: clockOf(new Date(m.start)) } }, { intent: 'known', people: [id] }, { intent: 'person', people: [id], situation: 'disagree' }] : [{ intent: 'best-time', people: [id], ...(data.people.find(p => p.id === id)?.role === 'family' ? { purpose: 'together' as const, text: `call ${name}` } : {}) }, { intent: 'birthday', people: [id] }, { intent: 'known', people: [id] }]
  return { text, cards: agendaCards(rows.map(f => ({ kind: 'follow-up', id: f.id, date: f.due ?? today, ...(f.personId ? { personId: f.personId } : {}) }))), replies: nextQuestions(questions, u, data, now), topic: u }
}
const birthday: Answer = (u, data, now) => {
  const mine = u.what === 'mine', targets = mine ? [{ id: 'mine', name: 'You', birth: data.profile.birth } as Person] : u.people.length ? data.people.filter(p => u.people.includes(p.id)) : data.people
  const items = u.when ? agendaItems({ ...u, people: mine ? [] : u.people }, data, now).filter(i => i.kind === 'birthday') : []
  const found = u.when && !mine ? items.map(i => ({ p: data.people.find(p => p.id === i.id)!, day: parseIsoDate(i.date) })) : targets.flatMap(p => { const day = nextBirthdayDate(p, u.when ? parseIsoDate(u.when.from) : now); return day && (!u.when || isoDate(day) <= u.when.to) ? [{ p, day }] : [] }).sort((a, b) => +a.day - +b.day)
  const first = found[0], next = u.next || !u.people.length && !mine && !u.when, several = !!u.when && targets.length !== 1
  if (!first) {
    const p = targets.find(p => !p.birth?.date && !p.birth?.monthDay), past = u.when && u.when.to < isoDate(now), text = u.when ? `Nobody ${past ? 'had' : 'has'} a birthday ${spanWords(u.when, data, now)}.` : p ? `I do not know ${mine ? 'your' : possessive(nameOf(data, p.id))} birthday yet.` : 'Nobody has a birthday here yet.'
    return { text, cards: p && !mine ? [birthRow(p)] : p && mine ? [{ type: 'rows', items: [{ icon: 'sun', title: 'Add your birthday', to: { href: '#/welcome/1' } }] }] : [], replies: nextQuestions([{ intent: 'birthday', next: true }, { intent: 'reach' }, { intent: 'known' }], u, data, now), topic: u }
  }
  const { p, day } = first, name = mine ? 'You' : nameOf(data, p.id), age = p.birth?.date && (mine || framingFor(p.role) !== 'workplace') ? ageOn(p.birth.date, day) : null, distance = dateDistance(day, now)
  const past = isoDate(day) < isoDate(now), singlePast = past && found.length === 1
  const text = several && !singlePast ? `${found.length > 10 ? `There are ${found.length}` : numberWord(found.length)} ${found.length === 1 ? 'birthday' : 'birthdays'} ${spanWords(u.when!, data, now)}: ${birthdayList(found.slice(0, 3).map(({ p, day }) => `${nameOf(data, p.id)}, ${dayWord(day, data, now)}`))}.` : next ? `${name} is next, ${bareDay(day, data, now)}.${found[1] ? ` Then ${nameOf(data, found[1].p.id)}, ${dayWord(found[1].day, data, now)}.` : ''}` : `${age !== null ? `${name} ${past ? 'turned' : mine ? 'turn' : 'turns'} ${age}` : `${possessive(name)} birthday ${past ? 'was' : 'is'}`} ${past ? bareDay(day, data, now) : fullDate(day, data, now)}.${+day > +addDays(now, 2) ? ` ${distance}` : ''}`
  const near = +day < +addDays(now, 8), another = someoneToReach(data, now)?.id ?? data.people.find(p => p.id !== first.p.id)?.id
  const questions: Question[] = mine ? [{ intent: 'day', when: daySpan(day), again: true }, { intent: 'birthday', next: true }, { intent: 'year', when: yearSpan(now.getFullYear()) }] : next ? [{ intent: 'say', people: [p.id], message: 'birthday' }, ...(another ? [{ intent: 'birthday' as const, people: [another] }] : []), { intent: 'agenda', when: daySpan(day) }] : near ? [{ intent: 'say', people: [p.id], message: 'birthday' }, { intent: 'day', when: daySpan(day), ...(+day > +addDays(now, 2) ? { again: true as const } : {}) }, { intent: framingFor(p.role) === 'workplace' && planned(data, now, [p.id]).some(m => m.attendeeIds.length === 1) ? 'prep' : 'open', people: [p.id] }] : [{ intent: 'day', when: daySpan(day), again: true }, { intent: 'known', people: [p.id] }, { intent: 'birthday', next: true }]
  return { text, cards: mine ? [] : agendaCards((next ? found.slice(0, 3) : several ? found.slice(0, 8) : [first]).map(({ p, day }) => ({ kind: 'birthday', id: p.id, date: isoDate(day) }))), replies: nextQuestions(questions, u, data, now), topic: { ...u, when: daySpan(day), ...(next ? { people: [p.id] } : {}) } }
}
const reach: Answer = (u, data, now, zone) => {
  if (u.intent === 'why') return why(u, data, now, zone)
  if (!data.people.length) return { text: 'Nobody has been added yet. Add the people you want to keep in touch with.', cards: [addRow()], replies: nextQuestions([{ intent: 'day' }, { intent: 'best-time' }, { intent: 'help' }], u, data, now), topic: u }
  const other = u.intent === 'other', shown = u.shown ?? [], candidates = data.people.filter(p => !shown.includes(p.id) && (daysSinceContact(p, now) ?? -1) >= 14).sort((a, b) => (a.lastContact ?? '').localeCompare(b.lastContact ?? ''))
  const r = other ? candidates[0] && reachFor(data, candidates[0].id, now) : u.people[0] ? reachFor(data, u.people[0], now) : someoneToReach(data, now)
  if (!r) {
    const text = 'Nobody needs a message from you right now.'
    return { text, cards: [], replies: nextQuestions([{ intent: 'birthday', next: true }, ...data.people.filter(p => p.followUps.some(f => !f.doneAt)).slice(0, 1).map(p => ({ intent: 'open' as const, people: [p.id] })), { intent: 'agenda', when: daySpan(now) }], u, data, now), topic: { ...u, intent: 'reach', ...(shown.length ? { shown } : {}) } }
  }
  const name = nameOf(data, r.id), person = data.people.find(p => p.id === r.id)!, days = daysSinceContact(person, now)
  const contact = days === 0 ? `You talked with ${name} today, so there is no hurry.` : days === 1 ? `You talked with ${name} yesterday, so there is no hurry.` : ''
  const text = `${contact ? `${contact} ` : ''}${other ? `${name} is next. A short hello is enough there too.` : `Write to ${name}. A short hello is enough.`}`
  const more = candidates.some(p => p.id !== r.id), questions: Question[] = other ? [{ intent: 'known', people: [r.id] }, { intent: 'best-time', people: [r.id], text: `write to ${name}` }, { intent: more ? 'other' : 'birthday', ...(more ? { of: 'reach' as const } : { next: true as const }) }] : [{ intent: 'other', of: 'reach' }, { intent: 'known', people: [r.id] }, { intent: 'best-time', people: [r.id], text: `write to ${name}` }]
  return { text, cards: [{ type: 'someone', personId: r.id, text: r.line }], replies: nextQuestions(questions, u, data, now), topic: { ...u, intent: 'reach', people: [r.id], shown: [r.id, ...shown] } }
}
export const people: Answers<PeopleIntent> = { person, match, prep, open, birthday, reach }
