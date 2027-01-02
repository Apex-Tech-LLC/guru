// What GURU knows: about the user, about a person, what the user wrote, and who is family.
import { WRITE } from '../../content/say'
import { KNOWN } from '../../content/memory'
import { isoDate } from '../../engine/dates'
import { deviceWord } from '../../lib/device'
import { listOf, countItems, countsOf } from '../../screens/me/say'
import { record } from '../../reading/recap'
import { selfReading } from '../../reading/self'
import type { AppData, Note, Person } from '../../types'
import { numberWord } from '../phrase'
import type { Answer, Understood } from '../types'
import type { Question } from '../wording'
import { asked } from './asked'
import { cap, coldest, dateWord, either, follow, isWork, livePeople, nameOf, nextMeeting, openWith, reply, rowsCard } from './shared'
import { whoIsMeant } from './who'

const SHOWN = 8
const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

type Own = Note & { personId?: string }
const allNotes = (data: AppData): Own[] => [...data.notes, ...data.people.flatMap(p => p.notes.map(n => ({ ...n, personId: p.id })))]
const newest = (notes: Own[]): Own[] => [...notes].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
const notesCard = (notes: Own[]) => ({ type: 'notes' as const, items: newest(notes).slice(0, SHOWN).map(n => ({ id: n.id, ...(n.personId ? { personId: n.personId } : {}) })) })
const dayOf = (note: Own, data: AppData, now: Date): string => dateWord(isoDate(new Date(note.at)), data, now)

/** What to ask on from somebody: the next things that are about them. */
export function aboutPerson(p: Person, data: AppData, now: Date, family = false): Question[] {
  const people = [p.id], name = nameOf(data, p)
  if (isWork(p)) return [{ intent: 'open', people }, nextMeeting(data, now, p.id) ? { intent: 'prep', people } : { intent: 'person', people, situation: 'ask' }, { intent: 'person', people, situation: 'disagree' }]
  if (p.role === 'family') {
    const call: Question = { intent: 'best-time', people, purpose: 'together', text: `call ${name}` }
    return family ? [call, { intent: 'birthday', people }, { intent: 'open', people }] : [call, { intent: 'open', people }, { intent: 'birthday', people }]
  }
  return [{ intent: 'person', people, situation: 'ask' }, { intent: 'best-time', people }, { intent: 'open', people }]
}

/** The person that a question about the user's own record leads on with: the one that has been quiet longest, else the first who has a note. */
const somebody = (data: AppData, now: Date): Person | undefined => coldest(data, now)?.person ?? data.people.find(p => p.notes.length || p.manual.length)

function mine(u: Understood, data: AppData, now: Date) {
  const birth = data.profile.birth && !data.profile.sampleBirth ? data.profile.birth : undefined
  const counts = countItems({ ...countsOf(data), rated: 0 }).map(item => `${item.value} ${item.label}`)
  const parts = [...birth ? [KNOWN.birthday, ...birth.time ? [KNOWN.birthTime(birth.timeTier === 'estimated')] : []].map(x => `your ${x}`) : [], ...counts]
  if (!parts.length && data.notes.length) parts.push(KNOWN.notesOnly(data.notes.length))
  const away = !!data.settings.ai || !!data.settings.serverUrl, self = selfReading(data), rated = record(data, now)
  const rows = [
    ...self && birth ? [{ title: self.born, sub: KNOWN.born, to: { href: '#/me' } }] : [],
    ...rated.rated > 0 ? [{ title: KNOWN.rated(rated.rated), sub: rated.line, to: { href: '#/me' } }] : [],
    ...birth ? [] : [{ icon: 'sun', title: KNOWN.addBirthday, to: { href: '#/welcome/1' } }],
  ]
  const text = !parts.length ? KNOWN.nothing : [birth ? KNOWN.mine(listOf(parts)) : KNOWN.told(listOf(parts)), away ? '' : KNOWN.stays(deviceWord())].filter(Boolean).join(' ')
  const person = somebody(data, now)
  return reply(u, text, rows.length ? [rowsCard(...rows)] : [], follow(u, data, now, either(data, now, { intent: 'worked', topic: 'hours' }, { intent: 'day' }), person && { intent: 'known', people: [person.id] }, { intent: 'help', topic: 'privacy' }, { intent: 'help' }))
}

/** Somebody that nothing is written about yet: how to ask them, and who else to write to. */
const strangers = (p: Person): Question[] => [{ intent: 'person', people: [p.id], situation: 'ask' }, { intent: 'reach' }, { intent: 'birthday' }]

function about(u: Understood, people: Person[], data: AppData, now: Date) {
  const names = listOf(people.map(p => nameOf(data, p))), notes = people.flatMap(p => p.notes.map(n => ({ ...n, personId: p.id })))
  const lines = people.reduce((n, p) => n + p.manual.length, 0)
  const someone = people.filter(p => p.manual.length).map(p => ({ type: 'someone' as const, personId: p.id, text: p.manual[0] }))
  const count = numberWord(notes.length)
  const text = notes.length > SHOWN ? KNOWN.manyNotes(notes.length, names)
    : notes.length > 1 ? KNOWN.notes(cap(count), names, dayOf(newest(notes)[0], data, now))
    : notes.length === 1 ? KNOWN.oneNote(dayOf(notes[0], data, now))
    : lines ? KNOWN.lines(cap(numberWord(lines)), names) : KNOWN.none(names)
  const nothing = !notes.length && !lines, first = people[0]
  return reply(u, text, [...someone, ...notes.length ? [notesCard(notes)] : [], ...nothing ? [rowsCard({ icon: 'note', title: WRITE.addRow.note, to: { sheet: 'note', values: { with: first.id } } })] : []],
    follow(u, data, now, ...nothing ? strangers(first) : aboutPerson(first, data, now)))
}

function search(u: Understood, term: string, data: AppData, now: Date) {
  const found = allNotes(data).filter(n => fold(n.text).includes(fold(term))), n = found.length
  const text = n === 0 ? KNOWN.hasNone(term) : n === 1 ? KNOWN.hasOne(term) : n > 10 ? KNOWN.hasMany(n, term) : KNOWN.has(cap(numberWord(n)), term)
  const owner = data.people.find(p => p.id === newest(found)[0]?.personId), lost = somebody(data, now), open = openWith(data)
  const next: (Question | null)[] = n
    ? [owner ? { intent: 'known', people: [owner.id] } : { intent: 'known' }, owner ? { intent: 'best-time', people: [owner.id] } : { intent: 'reach' }, { intent: 'reach' }]
    : [lost ? { intent: 'known', people: [lost.id] } : null, open ? { intent: 'open', people: [open.id] } : null, { intent: 'known' }]
  return reply(u, text, n ? [notesCard(found)] : [], follow(u, data, now, ...next))
}

function family(u: Understood, data: AppData, now: Date) {
  const kin = data.people.filter(p => p.role === 'family')
  if (!kin.length) return reply(u, KNOWN.noFamily, [], follow(u, data, now, { intent: 'reach' }, { intent: 'help', topic: 'add-person' }, { intent: 'known' }))
  const names = listOf(kin.map(p => nameOf(data, p)))
  const cards = kin.slice(0, 3).map(p => ({ type: 'someone' as const, personId: p.id, ...p.manual.length ? { text: p.manual[0] } : {} }))
  return reply(u, KNOWN.family(cap(numberWord(kin.length)), names), cards, follow(u, data, now, ...kin.length === 1 ? aboutPerson(kin[0], data, now, true) : ([{ intent: 'reach' }, { intent: 'birthday' }] satisfies Question[])))
}

export const known: Answer = asked((u, data, now) => {
  const unsure = whoIsMeant(u, data, now)
  if (unsure) return unsure
  const people = livePeople(u, data)
  if (people.length) return about(u, people, data, now)
  const term = u.text?.trim() || u.unknown[0]
  if (term) return search(u, term, data, now)
  if (u.topic === 'family') return family(u, data, now)
  return mine(u, data, now)
})
