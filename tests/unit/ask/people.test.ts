import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { answer } from '../../../src/ask/answer'
import { daySpan } from '../../../src/ask/answers/days'
import { dateDistance } from '../../../src/ask/answers/year'
import { missingPerson } from '../../../src/ask/answers/best'
import { addDays, isoDate, parseIsoDate } from '../../../src/engine/dates'
import type { Understood } from '../../../src/ask/types'
import { checkReply, inLosAngeles, NOW, sam } from './check'

beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })
const q = (intent: Understood['intent'], fields: Partial<Understood> = {}): Understood => ({ intent, people: [], unknown: [], unsure: [], ...fields })
const plain = (text: string) => text.replace(/\u00a0/g, ' ')
describe('people answers keep the person and the actual record together', () => {
  it('answers the first person and offers the others by their clear names', () => {
    const data = sam(), reply = answer(q('person', { people: ['dana', 'linh'], situation: 'ask' }), data, NOW)
    expect(reply.cards[0]).toMatchObject({ type: 'someone', personId: 'dana' })
    expect(reply.replies[0]).toBe('How does Linh like to be asked?')
    checkReply(reply, data)
  })
  it('uses a certain month-day and asks for the year at a cusp', () => {
    const data = sam(d => { d.people.find(p => p.id === 'minh')!.birth = { monthDay: '03-20' } })
    const reply = answer(q('person', { people: ['minh'], situation: 'ask' }), data, NOW)
    expect(reply.text).toBe("I do not know Minh's birth year yet. Add it, and I can tell you more.")
    expect(reply.cards[0]).toMatchObject({ type: 'rows', items: [{ to: { id: 'minh', values: { field: 'year' } } }] })
    checkReply(reply, data)
  })
  it('requires your birthday before a comparison', () => {
    const data = sam(d => { delete d.profile.birth })
    const reply = answer(q('match', { people: ['linh'] }), data, NOW)
    expect(reply.text).toBe('I can compare you only when I know your birthday.')
    checkReply(reply, data)
  })
  it('keeps a named attendee in a meeting with more than one person', () => {
    const data = sam(), reply = answer(q('prep', { people: ['priya'], next: true }), data, NOW)
    expect(reply.topic.people).toEqual(['priya'])
    expect(reply.text).toContain('You meet Priya tomorrow')
    expect(reply.cards).toEqual([{ type: 'prep', meetingId: 'm2' }])
    checkReply(reply, data)
  })
  it('names the real next meeting when an asked hour has none', () => {
    const data = sam(), reply = answer(q('prep', { when: { ...daySpan(NOW), at: '17:00' } }), data, NOW)
    expect(plain(reply.text)).toBe('I see no meeting today at 5 pm. The next one is today at 3.')
    expect(reply.cards).toEqual([{ type: 'prep', meetingId: 'm1' }])
    checkReply(reply, data)
    const noDay = answer(q('prep', { when: { kind: 'day', from: '2027-01-09', to: '2027-01-09' } }), data, NOW)
    expect(plain(noDay.text)).toBe('I see no meeting on Saturday. The next one is today at 3.')
  })
  it('carries the person into the add-meeting row when none is planned', () => {
    const data = sam(), reply = answer(q('prep', { people: ['linh'] }), data, NOW)
    expect(reply.text).toBe('No meeting with Linh is planned. I only know the meetings that stand here.')
    expect(reply.cards[0]).toMatchObject({ type: 'rows', items: [{ to: { sheet: 'meeting', values: { with: 'linh' } } }] })
    checkReply(reply, data)
  })
  it('includes your own reminder without assigning it a day', () => {
    const data = sam(d => { d.people.forEach(p => { p.followUps = [] }); d.reminders = [{ id: 'own', text: 'Buy paper', createdAt: NOW.toISOString() }] }), reply = answer(q('open'), data, NOW)
    expect(reply.text).toBe('One thing, without a day.')
    expect(reply.cards[0]).toMatchObject({ type: 'agenda', items: [{ id: 'own' }] })
    checkReply(reply, data)
  })
  it('names birthdays in a month and never gives an age for work', () => {
    const month = answer(q('birthday', { when: { kind: 'month', from: '2027-01-01', to: '2027-01-31' } }), sam(), NOW)
    expect(month.text).toBe('Two birthdays this month: Dana, tomorrow, and Minh, on Wednesday.')
    const data = sam(d => { d.people.find(p => p.id === 'dana')!.birth!.date = '1985-01-07' }), reply = answer(q('birthday', { people: ['dana'] }), data, NOW)
    expect(reply.text).toBe("Dana's birthday is today.")
    expect(reply.topic.when).toEqual(daySpan(NOW))
    expect(reply.text).not.toContain('turns')
    checkReply(reply, data)
    const none = answer(q('birthday', { when: { kind: 'month', from: '2027-02-01', to: '2027-02-28' } }), data, NOW)
    expect(none.text).toBe('Nobody has a birthday in February.')
  })
  it('keeps a person named in reach and explains only the tendency in a doubt', () => {
    const data = sam(), reply = answer(q('reach', { people: ['alex'] }), data, NOW)
    expect(reply.text).toBe('Write to Alex. A short hello is enough.')
    expect(reply.topic.people).toEqual(['alex'])
    const doubt = answer(q('why', { of: 'person', people: ['linh'], doubt: true }), data, NOW)
    expect(doubt.text).toBe('No, I only see a tendency. What you know about Linh counts more.')
    checkReply(doubt, data)
  })
  it('removes a deleted person before asking who is meant', () => {
    const data = sam(), reply = answer(q('person', { people: ['deleted'], situation: 'ask' }), data, NOW)
    expect(reply.text).toBe('That person is not in People any more.')
    expect(reply.topic.people).toEqual([])
    checkReply(reply, data)
  })
  it('explains the missing birth year even when an existing meeting comes first', () => {
    const data = sam(d => { d.meetings.find(m => m.id === 'm1')!.attendeeIds = ['minh'] }), reply = answer(q('best-time', { people: ['minh'], purpose: 'ask' }), data, NOW)
    expect(plain(reply.text)).toBe("You meet Minh today at 3, and that is your best hour. Ask then. I used only your hours, because Minh's birth year is missing.")
    expect(reply.cards[1]).toMatchObject({ type: 'rows', items: [{ title: 'Add the birth year' }] })
    checkReply(reply, data)
  })
  it('keeps a hard talk out of the calendar title for several or unknown people', () => {
    const data = sam()
    for (const fields of [{ people: ['dana', 'linh'] }, { unknown: ['Tom'] }]) {
      const reply = answer(q('best-time', { ...fields, purpose: 'hard-talk', text: 'a hard talk', when: { kind: 'day', from: '2027-01-08', to: '2027-01-08' } }), data, NOW)
      expect(reply.cards[0]).toMatchObject({ type: 'dates', title: fields.people ? 'Talk with Dana and Linh' : 'Talk with Tom' })
      checkReply(reply, data)
    }
  })
  it('explains an ordinary shared fallback from its own hour', () => {
    const data = sam(), first = answer(q('best-time', { people: ['linh'], purpose: 'together', when: { kind: 'day', from: '2027-01-08', to: '2027-01-08' } }), data, NOW)
    const reply = answer({ ...first.topic, intent: 'why', of: 'best-time' }, data, NOW)
    expect(reply.text).toMatch(/^It is an ordinary hour, but the best one for both of you that day\./)
    checkReply(reply, data)
  })
  it('keeps an empty reach result storable and never invents a recent contact', () => {
    const data = sam(d => { d.people.forEach(p => { p.lastContact = NOW.toISOString() }) }), reply = answer(q('reach'), data, NOW)
    expect(reply.text).toBe('Nobody needs a message from you right now.')
    checkReply(reply, data)
    data.people.forEach(p => { delete p.lastContact })
    const unknown = answer(q('reach'), data, NOW)
    expect(unknown.text).toBe('Nobody needs a message from you right now.')
    checkReply(unknown, data)
  })
})

it('includes overdue work first when the asked range contains today (7)', () => {
  const data = sam(d => { d.reminders = []; d.people.forEach(p => { p.followUps = [] }) })
  data.reminders.push({ id: 'late-1', text: 'Send it', due: '2027-01-05', createdAt: '2027-01-01' })
  let reply = answer(q('open', { when: daySpan(NOW) }), data, NOW)
  expect(reply.text).toBe('Nothing is due today, but one thing is late.')
  data.reminders.push({ id: 'late-2', text: 'Check it', due: '2027-01-06', createdAt: '2027-01-02' }, { id: 'due', text: 'Do it', due: isoDate(NOW), createdAt: '2027-01-03' })
  reply = answer(q('open', { when: daySpan(NOW) }), data, NOW)
  expect(reply.text).toBe('One thing is due today, and two are late.')
  expect(reply.cards[0]).toMatchObject({ type: 'agenda', items: [{ id: 'late-1' }, { id: 'late-2' }, { id: 'due' }] })
  const future = answer(q('open', { when: daySpan(addDays(NOW, 1)) }), data, NOW)
  expect(future.text).toBe('Nothing is due tomorrow.')
  data.reminders = []
  expect(answer(q('open', { when: daySpan(NOW) }), data, NOW).text).toBe('Nothing is open.')
})
it('describes current meetings and the next later meeting truthfully (2)', () => {
  const now = new Date('2027-01-07T15:10:00-08:00'), data = sam()
  const u = q('agenda', { people: ['dana'], next: true })
  expect(plain(answer(u, data, now).text)).toBe('You are with Dana until 3:30. No other meeting with Dana is planned.')
  data.meetings.push({ id: 'next-dana', title: 'Review', start: '2027-01-11T10:00:00-08:00', minutes: 30, attendeeIds: ['dana'] })
  const next = answer(u, data, now)
  expect(plain(next.text)).toBe('You are with Dana until 3:30. Your next meeting with Dana is on Monday at 10 am.')
  expect(next.cards[0]).toMatchObject({ type: 'agenda', items: [{ id: 'm1' }, { id: 'next-dana' }] })
  data.meetings.find(m => m.id === 'm1')!.cancelled = true
  expect(plain(answer(u, data, now).text)).toBe('Your next meeting with Dana is on Monday at 10 am.')
})
it('uses past birthday and contact wording for yesterday, today and earlier days (13)', () => {
  const now = new Date('2027-05-03T14:08:00-07:00'), data = sam(d => { d.people = d.people.filter(p => p.id === 'mom'); d.people[0].birth = { date: '1962-05-02' } })
  const u = q('birthday', { when: daySpan(addDays(now, -1)) })
  expect(answer(u, data, now).text).toBe('Mom turned 65 yesterday.')
  data.people[0].role = 'coworker'; data.people[0].name = 'Alex'
  expect(answer(u, data, now).text).toBe("Alex's birthday was yesterday.")
  const none = answer(q('birthday', { when: daySpan(addDays(now, -2)) }), data, now)
  expect(none.text).toBe('Nobody had a birthday on 1 May.')
  expect(none.cards).toEqual([])
  for (const [offset, text] of [[-1, 'That was yesterday.'], [-2, 'That was 2 days ago.'], [0, 'That is today.']] as const) expect(dateDistance(addDays(NOW, offset), NOW)).toBe(text)
  const samData = sam()
  for (const [id, offset, suffix] of [['dana', 0, 'today.'], ['minh', -1, 'yesterday.'], ['alex', -3, '3 days since you talked with Alex.']] as const) {
    samData.people.find(p => p.id === id)!.lastContact = addDays(NOW, offset).toISOString()
    const why = answer(q('why', { of: 'reach', people: [id] }), samData, NOW)
    expect(why.text).toContain(suffix)
  }
  const reach = answer(q('reach', { people: ['dana'] }), samData, NOW)
  expect(reach.text).toBe('You talked with Dana today, so there is no hurry. Write to Dana. A short hello is enough.')
  checkReply(reach, samData)
})
it('names all attendees of an unnamed prep and only the person when one is named (18)', () => {
  const data = sam(), when = daySpan(addDays(NOW, 1))
  const unnamed = answer(q('prep', { when }), data, NOW)
  expect(plain(unnamed.text)).toMatch(/^You meet Minh and Priya tomorrow at 4, in a good hour\./)
  for (const id of ['minh', 'priya']) {
    const named = answer(q('prep', { when, people: [id] }), data, NOW)
    expect(plain(named.text)).toMatch(new RegExp(`^You meet ${id === 'minh' ? 'Minh' : 'Priya'} tomorrow at 4,`))
  }
})
it('says nobody needs a message when contact dates give no suggestion (19)', () => {
  for (const contact of [NOW.toISOString(), addDays(NOW, -3).toISOString(), undefined]) {
    const data = sam(d => { d.people.forEach(p => { p.lastContact = contact }) })
    const reply = answer(q('reach'), data, NOW)
    expect(reply.text).toBe('Nobody needs a message from you right now.')
    checkReply(reply, data)
  }
})
it('uses the shared possessive rule in missing-birthday and why answers (22)', () => {
  const data = sam(d => { const p = d.people.find(p => p.id === 'minh')!; p.name = 'James'; delete p.birth })
  const u = q('best-time', { people: ['minh'] })
  expect(missingPerson(u, data).text).toBe("I used only your hours, because James' birthday is missing.")
  const why = answer(q('why', { of: 'person', people: ['minh'] }), data, NOW)
  expect(why.text).toBe("I read it from James' birthday. What you wrote about James counts more.")
})
it('includes a first-day morning meeting and excludes the morning after every named span (2)', () => {
  const spans = [
    daySpan(parseIsoDate('2027-01-11')),
    { kind: 'days' as const, from: '2027-01-11', to: '2027-01-13' },
    { kind: 'week' as const, from: '2027-01-11', to: '2027-01-17' },
    { kind: 'weekend' as const, from: '2027-01-09', to: '2027-01-10' },
    { kind: 'month' as const, from: '2027-02-01', to: '2027-02-28' },
    { kind: 'year' as const, from: '2028-01-01', to: '2028-12-31' },
  ]
  for (const span of spans) for (const intent of ['best-time', 'good-time', 'agenda', 'prep', 'free'] as const) {
    const start = parseIsoDate(span.from); start.setHours(9)
    const outside = addDays(parseIsoDate(span.to), 1); outside.setHours(9)
    const data = sam(d => { d.meetings = [
      { id: 'inside', title: 'Inside', start: start.toISOString(), minutes: 30, attendeeIds: ['dana'] },
      { id: 'outside', title: 'Outside', start: outside.toISOString(), minutes: 30, attendeeIds: ['dana'] },
    ] })
    const reply = answer(q(intent, { when: span, people: ['dana'], purpose: 'ask' }), data, NOW)
    if (intent === 'good-time' && span.from !== span.to) continue
    expect(reply.cards.some(c => c.type === 'prep' && c.meetingId === 'inside' || c.type === 'dates' && c.picks.some(p => p.meetingId === 'inside') || c.type === 'agenda' && c.items.some(i => i.id === 'inside')), `${intent} ${span.kind}: ${reply.text}`).toBe(true)
    expect(JSON.stringify(reply.cards)).not.toContain('outside')
  }
  for (const span of spans.filter(span => span.kind !== 'year')) {
    const first = parseIsoDate(span.from), after = addDays(parseIsoDate(span.to), 1)
    const data = sam(d => { d.dates = [
      { id: 'first', title: 'First anniversary', month: first.getMonth() + 1, day: first.getDate(), calendar: 'solar', createdAt: NOW.toISOString() },
      { id: 'after', title: 'After anniversary', month: after.getMonth() + 1, day: after.getDate(), calendar: 'solar', createdAt: NOW.toISOString() },
    ] })
    const reply = answer(q('when-is', { when: span, text: 'anniversary' }), data, NOW)
    expect(reply.cards[0]).toMatchObject({ type: 'agenda', items: [{ id: 'first', date: span.from }] })
    expect(JSON.stringify(reply.cards)).not.toContain('after')
  }
})
