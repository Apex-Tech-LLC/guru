import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { offerHours, ownHours } from '../../../src/ask/answers/shared'
import type { Understood } from '../../../src/ask/types'
import type { AppData, ChatPick } from '../../../src/types'
import { checkReply, inLosAngeles, NOW, sam, talked } from './check'
import { chooseDays, dailyBest, ordinaryTime, goodForBoth, type Match } from '../../../src/ask/answers/choices'
import { answer } from '../../../src/ask/answer'
import { daySpan } from '../../../src/ask/answers/days'
import { isoDate, parseIsoDate } from '../../../src/engine/dates'
import { exactShared } from '../../../src/ask/answers/good'
import { hourOf } from '../../../src/reading/times'
import { contextOf } from '../../../src/ask/context'
import { understand } from '../../../src/ask/understand'

beforeEach(() => inLosAngeles())
// The pause lets the worker hear Vitest again: a minute of tests without one counts as a lost worker.
afterEach(async () => { vi.restoreAllMocks(); vi.unstubAllEnvs(); await new Promise(resolve => setImmediate(resolve)) })

describe('the hours in which GURU recommends a time', () => {
  const data = sam(), person = (id: string) => data.people.find(p => p.id === id)
  const asked = (u: Partial<Understood>): Understood => ({ intent: 'best-time', people: [], unknown: [], unsure: [], ...u })
  it('are those of what takes place, whoever comes', () => {
    for (const id of ['linh', 'dana', undefined]) expect(offerHours(asked({ purpose: 'together', text: 'lunch' }), data, id ? person(id) : undefined)).toEqual([11.5, 14])
    expect(ownHours(asked({ text: 'drinks with Linh' }), data)).toEqual([18, 22])
  })
  it('are else those of the purpose or the person', () => {
    expect(ownHours(asked({ purpose: 'sign', text: 'sign the lease' }), data)).toBeNull()
    expect(offerHours(asked({ purpose: 'sign', text: 'sign the lease' }), data)).toEqual([8, 20])
    expect(offerHours(asked({ purpose: 'ask', text: 'ask Dana for more budget' }), data, person('dana'))).toEqual([9, 17])
    expect(offerHours(asked({ purpose: 'together' }), data, person('linh'))).toBeUndefined()
    expect(offerHours(asked({ text: 'a run' }), data)).toBeUndefined()
  })
  it('keeps an activity in the part of the day that was asked about', () => {
    expect(offerHours(asked({ text: 'lunch', when: { kind: 'day', from: '2027-01-11', to: '2027-01-11', part: 'afternoon' } }), data)).toEqual([12, 14])
    expect(offerHours(asked({ text: 'standup', when: { kind: 'day', from: '2027-01-11', to: '2027-01-11', part: 'afternoon' } }), data)).toEqual([12, 12])
  })
})

const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ')
const question = (fields: Partial<Understood>): Understood => ({ intent: 'best-time', people: [], unknown: [], unsure: [], ...fields })
const day = (date: string, at?: string) => ({ ...daySpan(parseIsoDate(date)), ...(at ? { at } : {}) })
const picksOf = (r: ReturnType<typeof answer>) => r.cards.flatMap(c => c.type === 'dates' ? c.picks : [])
const clock = (p: ChatPick) => {
  const at = new Date(p.start!)
  return `${p.date.slice(5)} ${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
}

describe('hours and days as the user asks about them', () => {
  const cases: [string, Partial<Understood>, string][] = [
    ['strongest tomorrow', { intent: 'good-time', people: ['dana'], purpose: 'ask', when: day('2027-01-08') },
      'It is a steady day. From 3 to 4 pm is good for both of you.'],
    ['strongest Wednesday', { intent: 'good-time', people: ['dana'], purpose: 'ask', when: day('2027-01-13') },
      'Yes. Wednesday is a strong day, and from 3:10 to 4:10 pm is good for both of you.'],
    ['afternoon', { people: ['dana'], purpose: 'ask', when: { ...day('2027-01-08'), part: 'afternoon' } },
      'Your best time to ask Dana tomorrow afternoon is from 3 to 4 pm. It is good for both of you.'],
    ['an earlier hidden day', { people: ['linh'], purpose: 'together' },
      'Your best time with Linh is on Tuesday from 8 to 9 pm. It is good for both of you.'],
    ['ordinary weekend names its day', { people: ['mom'], purpose: 'together', when: { kind: 'weekend', from: '2027-01-09', to: '2027-01-10' } },
      'No hour this weekend stands out for both of you, but Sunday from 1:30 to 2:30 pm is the best of it.'],
    ['activity days rank available hours first', { text: 'dinner', purpose: 'together', when: { kind: 'week', from: '2027-01-10', to: '2027-01-16' } },
      'Your best time for it is on Wednesday from 6:20 to 7:10 pm.'],
    ['no lunch time on the weekend', { text: 'lunch', purpose: 'together', when: { kind: 'weekend', from: '2027-01-09', to: '2027-01-10' } },
      'No day this weekend stands out. Your next good time for it is on Wednesday from 12:50 to 2 pm.'],
    ['ordinary Saturday lunch', { intent: 'good-time', text: 'lunch', when: day('2027-01-09') },
      'No hour stands out for it on Saturday, but from 1:10 to 2 pm is the best of it.'],
    ['whole Monday lunch', { intent: 'good-time', text: 'lunch', when: day('2027-01-11') },
      'No hour stands out for it on Monday. Any time from 11:30 am to 2 pm is fine.'],
    ['several work people', { intent: 'good-time', people: ['dana', 'priya'], when: day('2027-01-10'), purpose: 'together' },
      'Sunday is not one of your workdays. Your next good time is on Monday from 2:50 to 3:40 pm. I can only match one person at a time, so these are your own good hours.'],
    ['missing birth year at work', { intent: 'good-time', people: ['minh'], when: day('2027-01-10'), purpose: 'ask' },
      "Sunday is not one of your workdays. Your next good time to ask Minh is on Monday from 2:50 to 3:40 pm. I used only your hours, because Minh's birth year is missing."],
    ['a slow day with a shared hour', { intent: 'good-time', people: ['mom'], purpose: 'together', text: 'a walk with Mom', when: day('2027-01-16') },
      'It is a slow day, but from 3:10 to 4:10 pm is good for both of you.'],
    ['a better day may be earlier', { intent: 'good-time', purpose: 'sign', when: day('2027-01-23') },
      'It is a slow day. Sunday, 17 January is better to sign.'],
    ['a better shared day may be earlier', { intent: 'good-time', people: ['priya'], purpose: 'ask', when: day('2027-01-15') },
      'It is a slow day. Monday is better to ask Priya.'],
    ['time together leaves better unqualified', { intent: 'good-time', people: ['mom'], purpose: 'together', when: day('2027-01-22') },
      'It is a slow day. Sunday, 17 January is better.'],
    ['a week with one person', { intent: 'good-time', people: ['priya'], purpose: 'hard-talk', when: { kind: 'week', from: '2027-01-10', to: '2027-01-16' } },
      'Your best time for a hard talk with Priya is on Monday from 9 to 10 am. It is good for both of you.'],
    ['a slow hour cannot match', { intent: 'good-time', people: ['dana'], purpose: 'ask', when: day('2027-01-08', '11:00') },
      'That hour is slow for you. From 3 to 4 pm is good for both of you.'],
    ['a busy hour uses the same day', { intent: 'good-time', people: ['dana'], purpose: 'ask', when: day('2027-01-08', '16:30') },
      'That is a good hour for you, but you have a meeting then. From 3 to 4 pm is good for both of you.'],
    ['a slow noon uses the same morning', { intent: 'good-time', people: ['mom'], purpose: 'together', when: day('2027-01-09', '12:00') },
      'That hour is slow for you. From 9:40 to 10:40 am is good for both of you.'],
    ['a later slow hour stays on its day', { intent: 'good-time', people: ['priya'], purpose: 'ask', when: day('2027-02-03', '11:00') },
      'That hour is slow for you. From 1:30 to 2:30 pm is good for both of you.'],
  ]
  for (const [name, fields, expected] of cases) it(name, () => {
    const data = sam()
    if (name === 'ordinary weekend names its day') data.meetings.push({ id: 'away', title: 'Away', start: '2027-01-09T07:00:00-08:00', minutes: 900, attendeeIds: [] })
    const reply = answer(question(fields), data, NOW)
    expect(plain(reply.text)).toBe(expected)
    checkReply(reply, data)
  })
  it('keeps named evening hours and labels a shared yes as good', () => {
    for (const [person, date] of [['dana', '2027-01-11'], ['mom', '2027-01-11']]) {
      const data = sam(), u = question({ intent: 'good-time', people: [person], text: 'dinner', when: day(date, '19:00') })
      const reply = answer(u, data, NOW)
      expect(reply.text).toBe('Yes, that is a good hour for both of you.')
      expect(picksOf(reply)[0]).toMatchObject({ kind: 'good', text: 'Good for both of you' })
    }
  })
  it('judges a shared yes over the free part that will stand in its card', () => {
    for (const minute of [40, 45]) {
      const data = sam(d => { d.meetings.push({ id: 'next', title: 'Next', start: `2027-01-08T15:${minute}:00-08:00`, minutes: 15, attendeeIds: [] }) })
      const reply = answer(question({ intent: 'good-time', people: ['dana'], when: day('2027-01-08', '15:00'), purpose: 'ask' }), data, NOW)
      expect(reply.text).toBe('Yes, that is a good hour for both of you.')
      expect(reply.topic.offered?.[0].minutes).toBe(minute)
      expect(picksOf(reply)[0].kind).toBe('good')
    }
  })
  it('uses for it only for activities with hours, and keeps ordinary shared explanations true', () => {
    for (const text of ['coffee', 'a walk', 'a call', 'a run']) {
      const u = question({ text, when: day('2027-01-08'), purpose: 'together' }), reply = answer(u, sam(), NOW)
      expect(reply.text).not.toContain('for it')
    }
    for (const people of [[], ['linh']]) {
      const data = sam(), reply = answer(question({ text: 'lunch', people, when: day('2027-01-09') }), data, NOW)
      const why = answer({ ...reply.topic, intent: 'why', of: 'best-time' }, data, NOW)
      expect(why.text).toMatch(new RegExp(people.length ? '^It is an ordinary hour, but the best one for both of you that day\\.' : '^It is an ordinary hour\\.'))
    }
  })
  it('retains missing-person explanations without calling a named activity for it', () => {
    for (const fields of [{ people: ['minh'] }, { unknown: ['Tom'] }]) for (const intent of ['best-time', 'good-time'] as const) {
      const reply = answer(question({ ...fields, intent, text: 'lunch', when: day('2027-01-11') }), sam(), NOW)
      expect(reply.text).not.toContain('for it')
      expect(reply.text).toContain('I used only your hours')
      expect(reply.cards.some(c => c.type === 'rows')).toBe(true)
    }
    const good = answer(question({ intent: 'good-time', people: ['minh'], text: 'lunch', when: day('2027-01-08') }), sam(), NOW)
    expect(good.text).not.toContain('for it')
    expect(good.text).toContain('I used only your hours')
  })
  it('uses the person slow-hour sentence even when matching is unavailable', () => {
    for (const fields of [{ people: ['minh'] }, { people: ['minh', 'linh'] }, { unknown: ['Tom'] }]) {
      const reply = answer(question({ ...fields, intent: 'good-time', when: day('2027-01-08', '11:00') }), sam(), NOW)
      expect(reply.text).toMatch(/^That hour is slow for you\./)
      expect(reply.text).not.toContain('expect delays')
    }
  })
  it('distinguishes taken good hours from a day with no good activity hour', () => {
    for (const [date, prefix] of [['2027-01-08', 'Tomorrow is a steady day, and your good hours are taken.'],
      ['2027-01-10', 'Sunday is a steady day, but no hour stands out.']]) {
      const data = sam(d => { d.meetings.push({ id: 'lunch', title: 'Lunch', start: `${date}T11:30:00-08:00`, minutes: 150, attendeeIds: [] }) })
      const reply = answer(question({ intent: 'good-time', text: 'lunch', when: day(date) }), data, NOW)
      expect(plain(reply.text)).toBe(`${prefix} Your next good time for it is on Wednesday from 12:50 to 2 pm.`)
    }
  })
  it('does not call a clock mismatch or an empty activity window taken', () => {
    for (const tz of ['Asia/Tokyo', 'Europe/London']) {
      const data = sam(d => { d.settings.workHours = [9, 10]; d.people.find(p => p.id === 'dana')!.lives = { name: tz, lat: 35, lon: 139, tz } })
      for (const intent of ['best-time', 'good-time'] as const) {
        const reply = answer(question({ intent, people: ['dana'], when: day('2027-01-08') }), data, NOW)
        expect(reply.text).not.toContain('taken')
      }
    }
  })
  it('keeps an asked hour alone when there is no shared alternative', () => {
    for (const time of ['13:20', '15:00']) {
      const data = sam(d => {
        for (let n = 9; n <= 22; n++) d.meetings.push({ id: `away-${n}`, title: 'Away', start: new Date(2027, 0, n).toISOString(), minutes: 1440, attendeeIds: [] })
      })
      const reply = answer(question({ intent: 'good-time', people: ['priya'], when: day('2027-01-08', time) }), data, NOW)
      expect(reply.text).toBe('It is a good hour for you.')
      expect(picksOf(reply)).toHaveLength(1)
      expect(new Date(picksOf(reply)[0].start!).getDate()).toBe(8)
    }
  })
  it('answers several slow days with the shared hour they still hold', () => {
    for (const intent of ['best-time', 'good-time'] as const) {
      const reply = answer(question({ intent, people: ['mom'], purpose: 'together',
        when: { kind: 'days', from: '2027-01-15', to: '2027-01-16' } }), sam(), NOW)
      expect(reply.text).toMatch(/^Your best time with Mom is /)
      expect(reply.text).toContain('It is good for both of you.')
      expect(picksOf(reply)[0]).toMatchObject({ date: '2027-01-16', kind: 'good', text: 'Good for both of you' })
    }
  })
  it('keeps an elapsed shared hour’s true next time and the workday explanation on Saturday', () => {
    for (const intent of ['best-time', 'good-time'] as const) {
      const now = new Date('2027-01-09T14:08:00-08:00'), data = sam()
      const reply = answer(question({ intent, people: ['dana'], purpose: 'ask', when: day('2027-01-09') }), data, now)
      expect(plain(reply.text)).toBe('Today is not one of your workdays. Your next good time to ask Dana is on Monday from 2:40 to 3:40 pm. It is good for both of you.')
    }
    for (const person of ['dana', 'mom']) {
      const reply = answer(question({ intent: 'good-time', people: [person], when: day('2027-01-07', '09:00') }), sam(), NOW)
      expect(reply.text).toMatch(/^That time is over\. Your next good time/)
      expect(picksOf(reply)[0].text).toBe('Good for both of you')
    }
  })
  it('uses default workdays only with work people and says who may be off', () => {
    for (const people of [['dana'], ['dana', 'priya'], ['minh']]) for (const intent of ['best-time', 'good-time'] as const) {
      const data = sam(d => { d.settings.workdays = [] })
      const reply = answer(question({ intent, people, when: day('2027-01-10'), purpose: 'ask' }), data, NOW)
      expect(reply.text).toMatch(new RegExp(`^${people.length > 1 ? 'They' : people[0] === 'minh' ? 'Minh' : 'Dana'} may be off on Sunday\\.`))
      expect(picksOf(reply)[0].date).toBe('2027-01-11')
    }
  })
  it('keeps twelve successive alternatives distinct or ends truthfully', () => {
    const fields: Partial<Understood>[] = [
      { people: ['dana'], when: day('2027-01-12'), purpose: 'ask' },
      { people: ['mom'], when: { kind: 'weekend', from: '2027-01-09', to: '2027-01-10' } },
      { text: 'lunch', when: day('2027-01-09'), intent: 'good-time' },
      { purpose: 'sign', when: day('2027-01-16'), intent: 'good-time' },
      { people: ['dana'], purpose: 'ask', when: day('2027-01-15'), intent: 'good-time' },
      { people: ['dana'], when: { kind: 'month', from: '2027-01-01', to: '2027-01-31' } },
    ]
    for (const fieldsOf of fields) for (const label of ['Another time', 'Another day']) {
      let data = sam(), reply = answer(question(fieldsOf), data, NOW)
      const seen = new Set(reply.topic.offered?.map(o => label === 'Another day' ? isoDate(new Date(o.at)) : o.at))
      for (let n = 0; n < 12; n++) {
        const previous = picksOf(reply)[0], original = fieldsOf.when
        data = talked(data, n ? label : 'When?', reply)
        const u = understand(label, contextOf(data, NOW, 'America/Los_Angeles'))
        if (label === 'Another day') expect(u.unit).toBe('day')
        reply = answer(u, data, NOW)
        if (previous && original && (previous.date < original.from || previous.date > original.to)) {
          expect(reply.text).not.toMatch(/only good one|all the good ones/)
        }
        const first = picksOf(reply)[0]
        if (!first) { expect(reply.text).toBe('No other good time stands out.'); break }
        const key = label === 'Another day' ? first.date : first.start!
        expect(seen.has(key), `${JSON.stringify(fieldsOf)} ${label} ${reply.text}`).toBe(false)
        seen.add(key)
        if (fieldsOf.people?.length === 1) {
          expect(exactShared(u, data, NOW, new Date(first.start!), (Date.parse(first.end!) - Date.parse(first.start!)) / 60000), JSON.stringify({ u, first })).toBe(true)
          expect(hourOf(data, new Date(first.start!), 60, NOW).kind).not.toBe('careful')
        }
        expect(first.date).not.toBe(fieldsOf.intent === 'good-time' && !reply.text.includes('but from') ? fieldsOf.when?.from : '')
      }
    }
  }, 60000)
})

describe('what an answer says when the time asked about has nothing, is over or is running', () => {
  const days = (from: string, to: string, kind: 'days' | 'week' | 'weekend' | 'month' = 'days') => ({ kind, from, to })
  const part = (date: string, part: NonNullable<Understood['when']>['part']) => ({ ...day(date), part })
  const dana = { people: ['dana'], purpose: 'ask' as const }, linh = { people: ['linh'], purpose: 'together' as const }, sign = { purpose: 'sign' as const }
  const MINH = " I used only your hours, because Minh's birth year is missing.", BOTH = ' It is good for both of you.'
  const cases: [string, string, Partial<Understood>, string, string][] = [
    // the whole next day is searched, also when the day asked about begins later
    ['a free day far ahead', '01-07T14:08', { ...dana, when: day('2027-01-17') },
      `Sunday, 17 January is not one of your workdays. Your next good time to ask Dana is on Monday, 18 January, from 9 to 10 am.${BOTH}`, '01-18 09:00'],
    ['that free day judged', '01-07T14:08', { ...dana, intent: 'good-time', when: day('2027-01-17') },
      `Sunday, 17 January is not one of your workdays. Your next good time to ask Dana is on Monday, 18 January, from 9 to 10 am.${BOTH}`, '01-18 09:00'],
    // a part of a day without a time: first that day, then the next good one
    ['an afternoon without a time for two', '01-07T14:08', { ...linh, when: part('2027-01-08', 'afternoon') },
      `Nothing stands out tomorrow afternoon. Your next good time with Linh is on Monday from 6 to 7 pm.${BOTH}`, '01-11 18:00'],
    ['a morning with a time for two in the evening', '01-07T14:08', { ...linh, when: part('2027-01-11', 'morning') },
      `Nothing stands out on Monday morning. Your best time with Linh on Monday is from 6 to 7 pm.${BOTH}`, '01-11 18:00'],
    ['an evening after work', '01-07T14:08', { ...dana, when: part('2027-01-11', 'evening') },
      `Nothing stands out on Monday evening. Your best time to ask Dana on Monday is from 2:40 to 3:40 pm.${BOTH}`, '01-11 14:40'],
    ['lunch in the evening', '01-07T14:08', { text: 'lunch', when: part('2027-01-11', 'evening') },
      'Nothing stands out on Monday evening. Your next good time for it is on Wednesday from 12:50 to 2 pm.', '01-13 12:50'],
    ['lunch in the morning', '01-07T14:08', { text: 'lunch', when: part('2027-01-08', 'morning') },
      'Nothing stands out tomorrow morning. Your best time for it tomorrow is from 1:10 to 2 pm.', '01-08 13:10'],
    ['lunch with a client on a free day', '01-07T14:08', { people: ['minh'], text: 'lunch', when: part('2027-01-09', 'morning') },
      `Saturday is not one of your workdays. Your next good time is on Wednesday from 12:50 to 2 pm.${MINH}`, '01-13 12:50'],
    // only slow days have a time
    ['a week whose only dinner hour lies on a slow day', '01-07T14:08', { people: ['minh'], text: 'dinner', when: days('2027-01-17', '2027-01-23') },
      `No day from 17 to 23 January stands out. Friday, 22 January is the best of it.${MINH}`, '01-22 20:00'],
    ['the same alone', '01-07T14:08', { text: 'dinner', when: days('2027-01-20', '2027-01-23') },
      'No day from 20 to 23 January stands out for it. Friday, 22 January is the best of it.', '01-22 20:00'],
    ['no dinner hour at all', '01-07T14:08', { text: 'dinner', when: days('2027-01-15', '2027-01-16') },
      'No day from 15 to 16 January stands out. Your next good time for it is on Friday, 22 January, from 8 to 9 pm.', '01-22 20:00'],
    // a time that runs begins now
    ['a good time that runs', '01-07T15:35', {}, 'Your next good time is now, until 4:20 pm.', '01-07 15:35'],
    ['an hour that is over', '01-07T15:35', { ...sign, intent: 'good-time', when: day('2027-01-07', '11:00') },
      'That time is over. Your next good time to sign is now, until 4:20 pm.', '01-07 15:35'],
    ['an ordinary hour later today', '01-07T15:35', { ...sign, intent: 'good-time', when: day('2027-01-07', '17:00') },
      'It is an ordinary hour. Your best time today is now, until 4:20 pm.', '01-07 15:35'],
    ['a strong day with its time running', '01-11T15:00', { ...dana, intent: 'good-time', when: day('2027-01-11') },
      'Yes. Today is a strong day, and from now until 4 pm is good for both of you.', '01-11 15:00'],
    ['a time for two that runs', '01-17T14:00', { ...linh, text: 'call Linh' },
      `Your next good time with Linh is now, until 3 pm.${BOTH}`, '01-17 14:00'],
    ['a day with its number', '01-10T14:30', { ...linh, text: 'call Linh' },
      `Your best time with Linh is on Sunday, 17 January, from 1:40 to 2:40 pm.${BOTH}`, '01-17 13:40'],
    // the workdays of the time asked about are over
    ['a week without a workday left', '01-09T14:08', { ...dana, when: days('2027-01-03', '2027-01-09', 'week') },
      `No workday is left this week. Your next good time to ask Dana is on Monday from 2:40 to 3:40 pm.${BOTH}`, '01-11 14:40'],
    ['a week without a workday left for a client', '01-09T14:08', { people: ['minh'], purpose: 'ask', when: days('2027-01-03', '2027-01-09', 'week') },
      `No workday is left this week. Your next good time to ask Minh is on Monday from 2:50 to 3:40 pm.${MINH}`, '01-11 14:50'],
    ['a weekend has none to begin with', '01-09T14:08', { ...dana, intent: 'good-time', when: days('2027-01-09', '2027-01-10', 'weekend') },
      `You have no workdays this weekend. Your next good time to ask Dana is on Monday from 2:40 to 3:40 pm.${BOTH}`, '01-11 14:40'],
    ['a month without a workday left', '01-30T10:00', { ...dana, when: days('2027-01-01', '2027-01-31', 'month') },
      `No workday is left this month. Your next good time to ask Dana is on Wednesday from 1:20 to 2:20 pm.${BOTH}`, '02-03 13:20'],
  ]
  for (const [name, at, fields, expected, pick] of cases) it(name, () => {
    const now = new Date(`2027-${at}:00-08:00`), data = sam(), reply = answer(question(fields), data, now)
    expect(plain(reply.text)).toBe(expected)
    expect(clock(picksOf(reply)[0])).toBe(pick)
    checkReply(reply, data, now)
  })
  it('says the same about a week that is over to somebody without fixed workdays', () => {
    const now = new Date('2027-01-09T14:08:00-08:00'), data = sam(d => { d.settings.workdays = [] })
    const reply = answer(question({ ...dana, when: days('2027-01-03', '2027-01-09', 'week') }), data, now)
    expect(plain(reply.text)).toBe(`No workday is left this week. Your next good time to ask Dana is on Monday from 2:40 to 3:40 pm.${BOTH}`)
  })
})

describe('a planned meeting as the moment', () => {
  it('is no lunch when it is not at lunch time', () => {
    for (const [people, text, start] of [['dana', 'lunch', '01-08 13:00'], ['dana', 'dinner', '01-12 18:20'], ['alex', 'lunch', '01-08 13:00']] as const) {
      const data = sam(), reply = answer(question({ people: [people], text }), data, NOW), at = new Date(picksOf(reply)[0].start!)
      expect(reply.text).not.toContain('You meet')
      expect(reply.text).toContain('It is good for both of you.')
      expect(`${isoDate(at).slice(5)} ${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`).toBe(start)
      checkReply(reply, data)
    }
  })
  it('is a lunch at lunch time, and for anything without hours of its own', () => {
    const lunch = sam(d => { d.meetings.push({ id: 'lunch', title: 'Lunch', start: '2027-01-08T13:00:00-08:00', minutes: 60, attendeeIds: ['linh'] }) })
    expect(answer(question({ people: ['linh'], text: 'lunch' }), lunch, NOW).text).toMatch(/^You meet Linh tomorrow at 1,/)
    expect(answer(question({ people: ['linh'], text: 'dinner' }), lunch, NOW).text).not.toContain('You meet')
    for (const text of ['coffee', undefined]) expect(answer(question({ people: ['alex'], text }), sam(), NOW).text).toMatch(/^You meet Alex on Monday at 10:30,/)
  })

  const meet = (id: string, start: string, other = '') => sam(d => {
    d.meetings = d.meetings.filter(m => m.id !== other)
    d.meetings.push({ id: 'x1', title: 'Talk', start: new Date(`2027-${start}:00-08:00`).toISOString(), minutes: 30, attendeeIds: [id] })
  })
  const LEAD = 'You meet Dana on Tuesday at 11:30, but that hour is slow for you.'
  const weak: [string, AppData, Partial<Understood>, string, string, string?][] = [
    ['a slow hour, the same day asked', meet('dana', '01-12T11:30'), { intent: 'good-time', people: ['dana'], when: day('2027-01-12') },
      `${LEAD} From 2:50 to 3:50 pm is better.`, '01-12 14:50'],
    ['a slow hour that is asked about', meet('dana', '01-12T11:30'), { intent: 'good-time', people: ['dana'], when: day('2027-01-12', '11:30') },
      `${LEAD} From 2:50 to 3:50 pm is better.`, '01-12 14:50'],
    ['a slow hour in the part of the day', meet('dana', '01-12T11:30'), { people: ['dana'], when: { ...day('2027-01-12'), part: 'morning' } },
      `${LEAD} From 9:40 to 10:40 am is better.`, '01-12 09:40'],
    ['an ordinary hour', meet('dana', '01-11T12:30'), { intent: 'good-time', people: ['dana'], when: day('2027-01-11') },
      'You meet Dana on Monday at 12:30. Your better time is from 2:40 to 3:40 pm.', '01-11 14:40'],
    ['a day without a better one', meet('dana', '01-15T11:30'), { intent: 'good-time', people: ['dana'], when: day('2027-01-15') },
      'You meet Dana on Friday, 15 January at 11:30, but that hour is slow for you. Monday, 18 January is better.', '01-18 09:00'],
    ['a better one before it', meet('dana', '01-15T11:30', 'm1'), { people: ['dana'] },
      'You meet Dana on Friday, 15 January at 11:30, but that hour is slow for you. Today is better.', '01-07 15:10'],
    ['the hours of the user alone', meet('minh', '01-12T11:30'), { intent: 'good-time', people: ['minh'], when: day('2027-01-12') },
      "You meet Minh on Tuesday at 11:30, but that hour is slow for you. From 2:40 to 4 pm is better. I used only your hours, because Minh's birth year is missing.", '01-12 14:40'],
    ['no ordinary time as the better one', meet('alex', '02-03T10:00'), { people: ['alex'], when: { kind: 'week', from: '2027-01-31', to: '2027-02-06' } },
      'You meet Alex on Wednesday at 10. Your better time is on Monday, 8 February, from 11:10 am to 12:10 pm.', '02-08 11:10', '01-31T09:00'],
  ]
  for (const [name, data, fields, expected, second, at] of weak) it(`names the better time: ${name}`, () => {
    const now = at ? new Date(`2027-${at}:00-08:00`) : NOW, reply = answer(question({ purpose: 'ask', ...fields }), data, now)
    expect(plain(reply.text)).toBe(expected)
    expect(clock(picksOf(reply)[1])).toBe(second)
    expect(reply.replies[0]).toBe('Add it to my calendar')
    checkReply(reply, data, now)
  })
  it('says so when no better time is left', () => {
    const data = meet('dana', '01-15T11:30')
    for (let i = 8; i <= 30; i++) if (i !== 15) {
      data.meetings.push({ id: `b${i}`, title: 'Offsite', start: new Date(2027, 0, i, 6).toISOString(), minutes: 960, attendeeIds: [] })
    }
    const reply = answer(question({ intent: 'good-time', people: ['dana'], purpose: 'ask', when: day('2027-01-15') }), data, NOW)
    expect(plain(reply.text)).toBe('You meet Dana on Friday, 15 January at 11:30, but that hour is slow for you. No better time stands out.')
    expect(picksOf(reply)).toHaveLength(1)
    expect(reply.replies).not.toContain('Add it to my calendar')
  })
})

describe('somebody GURU does not know', () => {
  const OWN = ' I can only match one person at a time, so these are your own good hours.'
  const cases: [string, Partial<Understood>, string, string][] = [
    ['beside somebody known, although a meeting stands there', { people: ['dana'], unknown: ['Tom'] },
      `Your next good time is today from 3:30 to 4:20 pm.${OWN}`, 'Talk with Dana and Tom'],
    ['at an hour', { intent: 'good-time', people: ['dana'], unknown: ['Tom'], when: day('2027-01-08', '15:00') },
      `Yes, that is a good hour for you.${OWN}`, 'Talk with Dana and Tom'],
    ['on a day off', { intent: 'good-time', people: ['dana'], unknown: ['Tom'], when: day('2027-01-10') },
      `Sunday is not one of your workdays. Your next good time is on Monday from 2:50 to 3:40 pm.${OWN}`, 'Talk with Dana and Tom'],
    ['for a hard talk', { people: ['priya'], unknown: ['Tom'], purpose: 'hard-talk' },
      `Your next good time for a hard talk is today from 3:30 to 4:20 pm.${OWN}`, 'Talk with Priya and Tom'],
    ['twice', { unknown: ['Tom', 'Ann'] }, `Your next good time is today from 3:30 to 4:20 pm.${OWN}`, 'Time with Tom and Ann'],
    ['alone', { unknown: ['Tom'] },
      'Your next good time is today from 3:30 to 4:20 pm. I used only your hours, because Tom is not in People yet.', 'Time with Tom']
  ]
  for (const [name, fields, expected, title] of cases) it(`counts as one more person: ${name}`, () => {
    const data = sam(), reply = answer(question({ purpose: 'together', ...fields }), data, NOW), card = reply.cards.find(c => c.type === 'dates')
    expect(plain(reply.text)).toBe(expected)
    expect(card).toMatchObject({ title })
    expect(card).not.toHaveProperty('personId')
    checkReply(reply, data)
  })
  it('joins the title of several people', () => {
    for (const [people, title] of [[['dana', 'priya', 'alex'], 'Talk with Dana, Priya and Alex'], [['linh', 'mom'], 'Time with Linh and Mom']] as const) {
      const card = answer(question({ people: [...people], purpose: 'together' }), sam(), NOW).cards.find(c => c.type === 'dates')
      expect(card).toMatchObject({ title })
    }
  })
})

describe('a second week, and a part of a day', () => {
  it('prefers a good time of the second week to an ordinary one of the first', () => {
    const now = new Date('2027-01-31T09:00:00-08:00'), data = sam(), ask = { people: ['alex'], purpose: 'ask' as const }
    const reply = answer(question(ask), data, now)
    expect(plain(reply.text)).toBe('Your next good time to ask Alex is on Monday, 8 February, from 11:10 am to 12:10 pm. It is good for both of you.')
    expect(plain(answer(question({ ...ask, intent: 'good-time', when: day('2027-01-31', '15:00') }), data, now).text))
      .toBe('It is an ordinary hour. Monday, 8 February, from 11:10 am to 12:10 pm is good for both of you.')
  })
  it('goes on inside the part that was asked about, then through the day, then to the days after it', () => {
    const chains: [Partial<Understood>, [string, string][]][] = [
      [{ people: ['dana'], purpose: 'ask', when: { ...day('2027-01-08'), part: 'morning' } }, [
        ['Another time', 'Then tomorrow, from 9:10 to 10:10 am. It is good for both of you.'],
        ['Another time', 'Those were all the good ones tomorrow morning. Then tomorrow, from 3 to 4 pm. It is good for both of you.'],
        ['Another time', 'Then tomorrow, from 1:10 to 2:10 pm. It is good for both of you.']]],
      [{ people: ['dana'], purpose: 'ask', when: { ...day('2027-01-08'), part: 'morning' } }, [
        ['Another day', 'Then Monday, from 2:40 to 3:40 pm. It is good for both of you.']]],
      [{ text: 'write the offer', purpose: 'finish', when: { ...day('2027-01-07'), part: 'evening' } }, [
        ['Another time', 'Then tomorrow, from 10:20 to 10:50 am.']]]
    ]
    for (const [fields, steps] of chains) {
      let data = sam(), reply = answer(question(fields), data, NOW)
      for (const [label, expected] of steps) {
        data = talked(data, label, reply)
        reply = answer(understand(label, contextOf(data, NOW, 'America/Los_Angeles')), data, NOW)
        expect(plain(reply.text), label).toBe(expected)
        checkReply(reply, data)
      }
    }
  })
})

describe('choosing from the complete free search', () => {
  const window = (day: number, hour: number, level: number, fields: Partial<Match> = {}): Match => {
    const start = new Date(2027, 0, day, hour)
    return { start, end: new Date(+start + 3600000), level, mine: 60, theirs: 60, slow: false, touchesSlow: false, ...fields }
  }
  it('removes slow hours and weak halves before a neighbouring time can hide the good one', () => {
    for (const fields of [{ slow: true }, { mine: 49 }, { theirs: 49 }]) {
      const bad = window(8, 11, 95, fields), good = window(8, 15, 61)
      expect(goodForBoth(bad)).toBe(false)
      expect(dailyBest([bad, good])).toEqual([good])
    }
  })
  it('uses the strongest hour of each day, reserving the allowance for comparing different days', () => {
    for (const day of [8, 13]) {
      const earlier = window(day, 10, 65), strongest = window(day, 15, 69), next = window(day + 1, 14, 72)
      expect(dailyBest([earlier, strongest, next])).toEqual([next, strongest])
      expect(chooseDays([earlier, strongest, next])[0]).toBe(strongest)
    }
  })
  it('distinguishes the best day from the first day and retains the two strongest other days', () => {
    for (const offset of [0, 7]) {
      const days = [window(8 + offset, 9, 52), window(9 + offset, 10, 71), window(10 + offset, 11, 65), window(11 + offset, 12, 62)]
      expect(chooseDays(days).map(w => w.start.getDate())).toEqual([9, 10, 11].map(d => d + offset))
      expect(chooseDays(days, true)[0]).toBe(days[0])
    }
  })
  it('prefers a full ordinary hour clear of slow stretches, then 50, 40 and 30 minutes', () => {
    for (const minutes of [50, 40, 30]) {
      const touching = window(9, 10, 90, { touchesSlow: true }), shorter = window(9, 13, 55)
      shorter.end = new Date(+shorter.start + minutes * 60000)
      expect(ordinaryTime([touching, shorter])).toBe(shorter)
      const full = window(9, 15, 51)
      expect(ordinaryTime([touching, shorter, full])).toBe(full)
      expect(ordinaryTime([touching])).toBe(touching)
    }
  })
})

// One test for each activity: a single test that runs for more than a minute stops its worker.
describe('an activity stays in its hours through four follow-up choices', () => {
  const spans: Understood['when'][] = [day('2027-01-08'), day('2027-01-10'),
    { kind: 'weekend', from: '2027-01-09', to: '2027-01-10' }, { kind: 'month', from: '2027-01-01', to: '2027-01-31' }]
  for (const text of ['breakfast', 'lunch', 'dinner', 'drinks', 'standup', 'brunch']) it(text, () => {
    let count = 0, total = 0
    for (const people of [[], ['linh'], ['dana'], ['dana', 'priya']]) for (const when of spans) {
      // Over several days both are the same question.
      const intents = when!.kind === 'day' ? ['best-time', 'good-time'] as const : ['best-time'] as const
      for (const intent of intents) for (const label of ['Another time', 'Another day']) {
        let u = question({ intent, people, when, text }), data = sam()
        const seen = new Set<string>()
        for (let n = 0; n <= 4; n++) {
          const start = performance.now(), reply = answer(u, data, NOW), duration = performance.now() - start
          total += duration; count++
          // Ten times what it may take: a busy machine is no fault of the code.
          expect(duration, `${JSON.stringify(u)}: ${reply.text}`).toBeLessThan(2500)
          const picks = picksOf(reply), hours = ownHours(u, data)!
          for (const pick of picks) if (pick.start && pick.end && !pick.meetingId) {
            const a = new Date(pick.start), b = new Date(pick.end)
            expect(a.getHours() + a.getMinutes() / 60, JSON.stringify({ u, pick })).toBeGreaterThanOrEqual(hours[0])
            expect(b.getHours() + b.getMinutes() / 60, JSON.stringify({ u, pick })).toBeLessThanOrEqual(hours[1])
            if (pick.text === 'Good for both of you') {
              expect(exactShared(u, data, NOW, a, (+b - +a) / 60000), JSON.stringify({ u, pick })).toBe(true)
              expect(hourOf(data, a, (+b - +a) / 60000, NOW).kind).not.toBe('careful')
            }
            if (/^(?:It is a slow day|.* is a slow day)/.test(reply.text) && !reply.text.includes('but from')) {
              expect(pick.date).not.toBe(u.when?.from)
            }
          }
          if (n && picks[0]) {
            const key = label === 'Another day' ? picks[0].date : picks[0].start!
            expect(seen.has(key), `${JSON.stringify(u)}: ${reply.text}`).toBe(false)
          }
          for (const p of picks) seen.add(label === 'Another day' ? p.date : p.start!)
          if (!picks.length) break
          data = talked(data, n ? label : text, reply)
          u = understand(label, contextOf(data, NOW, 'America/Los_Angeles'))
        }
      }
    }
    expect(total / count).toBeLessThan(600)
  }, 60000)
})
