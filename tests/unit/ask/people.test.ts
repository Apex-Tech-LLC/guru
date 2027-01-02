import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { answer } from '../../../src/ask/answer'
import { daySpan } from '../../../src/ask/answers/days'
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
    expect(reply.text).toBe('Who do you mean?')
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
    expect(reply.text).toBe('You talked with everybody else in the last two weeks.')
    checkReply(reply, data)
    data.people.forEach(p => { delete p.lastContact })
    const unknown = answer(q('reach'), data, NOW)
    expect(unknown.text).toBe('I have no person to suggest from the contact dates here.')
    checkReply(unknown, data)
  })
})
