import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { offerHours, ownHours } from '../../../src/ask/answers/shared'
import type { Understood } from '../../../src/ask/types'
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
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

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

describe('hours and days as the user asks about them', () => {
  const cases: [string, Partial<Understood>, string][] = [
    ['strongest tomorrow (2)', { intent: 'good-time', people: ['dana'], purpose: 'ask', when: day('2027-01-08') },
      'It is a steady day. From 3 to 4 pm is good for both of you.'],
    ['strongest Wednesday (2,15)', { intent: 'good-time', people: ['dana'], purpose: 'ask', when: day('2027-01-13') },
      'Yes. Wednesday is a strong day, and from 3:10 to 4:10 pm is good for both of you.'],
    ['afternoon (2)', { people: ['dana'], purpose: 'ask', when: { ...day('2027-01-08'), part: 'afternoon' } },
      'Your best time to ask Dana tomorrow afternoon is from 3 to 4 pm. It is good for both of you.'],
    ['an earlier hidden day (3)', { people: ['linh'], purpose: 'together' },
      'Your best time with Linh is on Tuesday from 8 to 9 pm. It is good for both of you.'],
    ['ordinary weekend names its day (5)', { people: ['mom'], purpose: 'together', when: { kind: 'weekend', from: '2027-01-09', to: '2027-01-10' } },
      'No hour this weekend stands out for both of you, but Sunday from 1:30 to 2:30 pm is the best of it.'],
    ['activity days rank available hours first (9)', { text: 'dinner', purpose: 'together', when: { kind: 'week', from: '2027-01-10', to: '2027-01-16' } },
      'Your best time for it is on Wednesday from 6:20 to 7:10 pm.'],
    ['no lunch time on the weekend (9)', { text: 'lunch', purpose: 'together', when: { kind: 'weekend', from: '2027-01-09', to: '2027-01-10' } },
      'No day this weekend stands out. Your next good time for it is on Wednesday from 12:50 to 2 pm.'],
    ['ordinary Saturday lunch (10)', { intent: 'good-time', text: 'lunch', when: day('2027-01-09') },
      'No hour stands out for it on Saturday, but from 1:10 to 2 pm is the best of it.'],
    ['whole Monday lunch (10)', { intent: 'good-time', text: 'lunch', when: day('2027-01-11') },
      'No hour stands out for it on Monday. Any time from 11:30 am to 2 pm is fine.'],
    ['several work people (13)', { intent: 'good-time', people: ['dana', 'priya'], when: day('2027-01-10'), purpose: 'together' },
      'Sunday is not one of your workdays. Your next good time is on Monday from 2:50 to 3:40 pm. I can only match one person at a time, so these are your own good hours.'],
    ['missing birth year at work (13)', { intent: 'good-time', people: ['minh'], when: day('2027-01-10'), purpose: 'ask' },
      "Sunday is not one of your workdays. Your next good time to ask Minh is on Monday from 2:50 to 3:40 pm. I used only your hours, because Minh's birth year is missing."],
    ['a slow day with a shared hour (16)', { intent: 'good-time', people: ['mom'], purpose: 'together', text: 'a walk with Mom', when: day('2027-01-16') },
      'It is a slow day, but from 3:10 to 4:10 pm is good for both of you.'],
    ['a better day may be earlier (17)', { intent: 'good-time', purpose: 'sign', when: day('2027-01-23') },
      'It is a slow day. Sunday, 17 January is better to sign.'],
    ['a better shared day may be earlier (17)', { intent: 'good-time', people: ['priya'], purpose: 'ask', when: day('2027-01-15') },
      'It is a slow day. Monday is better to ask Priya.'],
    ['time together leaves better unqualified (17)', { intent: 'good-time', people: ['mom'], purpose: 'together', when: day('2027-01-22') },
      'It is a slow day. Sunday, 17 January is better.'],
    ['a week with one person (19)', { intent: 'good-time', people: ['priya'], purpose: 'hard-talk', when: { kind: 'week', from: '2027-01-10', to: '2027-01-16' } },
      'Your best time for a hard talk with Priya is on Monday from 9 to 10 am. It is good for both of you.'],
    ['a slow hour cannot match (20,23)', { intent: 'good-time', people: ['dana'], purpose: 'ask', when: day('2027-01-08', '11:00') },
      'That hour is slow for you. From 3 to 4 pm is good for both of you.'],
    ['a busy hour uses the same day (22)', { intent: 'good-time', people: ['dana'], purpose: 'ask', when: day('2027-01-08', '16:30') },
      'That is a good hour for you, but you have a meeting then. From 3 to 4 pm is good for both of you.'],
    ['a slow noon uses the same morning (22)', { intent: 'good-time', people: ['mom'], purpose: 'together', when: day('2027-01-09', '12:00') },
      'That hour is slow for you. From 9:40 to 10:40 am is good for both of you.'],
    ['a later slow hour stays on its day (22)', { intent: 'good-time', people: ['priya'], purpose: 'ask', when: day('2027-02-03', '11:00') },
      'That hour is slow for you. From 1:30 to 2:30 pm is good for both of you.'],
  ]
  for (const [name, fields, expected] of cases) it(name, () => {
    const data = sam()
    if (name === 'ordinary weekend names its day (5)') data.meetings.push({ id: 'away', title: 'Away', start: '2027-01-09T07:00:00-08:00', minutes: 900, attendeeIds: [] })
    const reply = answer(question(fields), data, NOW)
    expect(plain(reply.text)).toBe(expected)
    checkReply(reply, data)
  })
  it('keeps named evening hours and labels a shared yes as good (8,21)', () => {
    for (const [person, date] of [['dana', '2027-01-11'], ['mom', '2027-01-11']]) {
      const data = sam(), u = question({ intent: 'good-time', people: [person], text: 'dinner', when: day(date, '19:00') })
      const reply = answer(u, data, NOW)
      expect(reply.text).toBe('Yes, that is a good hour for both of you.')
      expect(picksOf(reply)[0]).toMatchObject({ kind: 'good', text: 'Good for both of you' })
    }
  })
  it('judges a shared yes over the free part that will stand in its card (1,21)', () => {
    for (const minute of [40, 45]) {
      const data = sam(d => { d.meetings.push({ id: 'next', title: 'Next', start: `2027-01-08T15:${minute}:00-08:00`, minutes: 15, attendeeIds: [] }) })
      const reply = answer(question({ intent: 'good-time', people: ['dana'], when: day('2027-01-08', '15:00'), purpose: 'ask' }), data, NOW)
      expect(reply.text).toBe('Yes, that is a good hour for both of you.')
      expect(reply.topic.offered?.[0].minutes).toBe(minute)
      expect(picksOf(reply)[0].kind).toBe('good')
    }
  })
  it('uses for it only for activities with hours, and keeps ordinary shared explanations true (11, why)', () => {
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
  it('retains missing-person explanations without calling a named activity for it (11)', () => {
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
  it('uses the person slow-hour sentence even when matching is unavailable (23)', () => {
    for (const fields of [{ people: ['minh'] }, { people: ['minh', 'linh'] }, { unknown: ['Tom'] }]) {
      const reply = answer(question({ ...fields, intent: 'good-time', when: day('2027-01-08', '11:00') }), sam(), NOW)
      expect(reply.text).toMatch(/^That hour is slow for you\./)
      expect(reply.text).not.toContain('expect delays')
    }
  })
  it('distinguishes taken good hours from a day with no good activity hour (18)', () => {
    for (const [date, prefix] of [['2027-01-08', 'Tomorrow is a steady day, and your good hours are taken.'],
      ['2027-01-10', 'Sunday is a steady day, but no hour stands out.']]) {
      const data = sam(d => { d.meetings.push({ id: 'lunch', title: 'Lunch', start: `${date}T11:30:00-08:00`, minutes: 150, attendeeIds: [] }) })
      const reply = answer(question({ intent: 'good-time', text: 'lunch', when: day(date) }), data, NOW)
      expect(plain(reply.text)).toBe(`${prefix} Your next good time for it is on Wednesday from 12:50 to 2 pm.`)
    }
  })
  it('does not call a clock mismatch or an empty activity window taken (18)', () => {
    for (const tz of ['Asia/Tokyo', 'Europe/London']) {
      const data = sam(d => { d.settings.workHours = [9, 10]; d.people.find(p => p.id === 'dana')!.lives = { name: tz, lat: 35, lon: 139, tz } })
      for (const intent of ['best-time', 'good-time'] as const) {
        const reply = answer(question({ intent, people: ['dana'], when: day('2027-01-08') }), data, NOW)
        expect(reply.text).not.toContain('taken')
      }
    }
  })
  it('keeps an asked hour alone when there is no shared alternative (22)', () => {
    for (const time of ['13:20', '15:00']) {
      const data = sam(d => {
        for (let n = 9; n <= 18; n++) d.meetings.push({ id: `away-${n}`, title: 'Away', start: new Date(2027, 0, n).toISOString(), minutes: 1440, attendeeIds: [] })
      })
      const reply = answer(question({ intent: 'good-time', people: ['priya'], when: day('2027-01-08', time) }), data, NOW)
      expect(reply.text).toBe('It is a good hour for you.')
      expect(picksOf(reply)).toHaveLength(1)
      expect(new Date(picksOf(reply)[0].start!).getDate()).toBe(8)
    }
  })
  it('answers several slow days with the shared hour they still hold (16,19)', () => {
    for (const intent of ['best-time', 'good-time'] as const) {
      const reply = answer(question({ intent, people: ['mom'], purpose: 'together',
        when: { kind: 'days', from: '2027-01-15', to: '2027-01-16' } }), sam(), NOW)
      expect(reply.text).toMatch(/^Your best time with Mom is /)
      expect(reply.text).toContain('It is good for both of you.')
      expect(picksOf(reply)[0]).toMatchObject({ date: '2027-01-16', kind: 'good', text: 'Good for both of you' })
    }
  })
  it('keeps an elapsed shared hour’s true next time and the workday explanation on Saturday (4,13,24)', () => {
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
  it('uses default workdays only with work people and says who may be off (14)', () => {
    for (const people of [['dana'], ['dana', 'priya'], ['minh']]) for (const intent of ['best-time', 'good-time'] as const) {
      const data = sam(d => { d.settings.workdays = [] })
      const reply = answer(question({ intent, people, when: day('2027-01-10'), purpose: 'ask' }), data, NOW)
      expect(reply.text).toMatch(new RegExp(`^${people.length > 1 ? 'They' : people[0] === 'minh' ? 'Minh' : 'Dana'} may be off on Sunday\\.`))
      expect(picksOf(reply)[0].date).toBe('2027-01-11')
    }
  })
  it('keeps twelve successive alternatives distinct or ends truthfully (25–27)', () => {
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

it('keeps activities in their hours through four follow-up choices', () => {
  let count = 0, total = 0
  const spans: Understood['when'][] = [day('2027-01-08'), day('2027-01-10'),
    { kind: 'weekend', from: '2027-01-09', to: '2027-01-10' }, { kind: 'month', from: '2027-01-01', to: '2027-01-31' }]
  for (const text of ['breakfast', 'lunch', 'dinner', 'drinks', 'standup', 'brunch']) {
    for (const people of [[], ['linh'], ['dana'], ['dana', 'priya']]) for (const when of spans) {
      for (const intent of ['best-time', 'good-time'] as const) for (const label of ['Another time', 'Another day']) {
        let u = question({ intent, people, when, text }), data = sam()
        const seen = new Set<string>()
        for (let n = 0; n <= 4; n++) {
          const start = performance.now(), reply = answer(u, data, NOW), duration = performance.now() - start
          total += duration; count++
          expect(duration, `${JSON.stringify(u)}: ${reply.text}`).toBeLessThan(250)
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
  }
  expect(total / count).toBeLessThan(60)
}, 120000)
