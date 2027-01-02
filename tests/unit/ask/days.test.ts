import { writeFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { answer } from '../../../src/ask/answer'
import { lastAnswer, topicOf } from '../../../src/ask/context'
import { checkReply, inLosAngeles, NOW, sam, talked } from './check'
import { addDays, isoDate, parseIsoDate } from '../../../src/engine/dates'
import { daySpan } from '../../../src/ask/answers/days'
import { questionFor } from '../../../src/ask/wording'
import type { Understood } from '../../../src/ask/types'
import { takenTimes } from '../../../src/reading/times'
import * as dayReadings from '../../../src/reading/day'
import { framingFor } from '../../../src/engine/framing'
import { nameOf } from '../../../src/ask/answers/who'
import { lines, meantOf, readTalks, worldOf } from './talks'

beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })
it('reads the complete days and people conversations from their meanings', () => {
  const differences: unknown[] = []
  for (const talk of readTalks().filter(t => ['days.txt', 'people.txt'].includes(t.file))) {
    const world = worldOf(talk.world); let data = world.data
    for (const turn of talk.turns) {
      const meant = meantOf(turn.meant, data), last = topicOf(lastAnswer(data))
      const u = last && ['why', 'other', 'save'].includes(meant.intent) ? { ...meant, offered: last.offered, shown: last.shown } : meant
      const reply = answer(u, data, world.now, world.zone), plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ')
      const actual = { text: plain(reply.text), cards: reply.cards.flatMap(lines).map(plain), replies: reply.replies.map(plain) }, expected = { text: turn.text, cards: turn.cards, replies: turn.replies }
      if (JSON.stringify(actual) !== JSON.stringify(expected)) differences.push({ at: `${talk.file}:${turn.line}`, question: turn.question, actual, expected })
      data = talked(data, turn.question, reply)
    }
  }
  if (process.env.ASK_REPORT) writeFileSync(process.env.ASK_REPORT, JSON.stringify(differences, null, 2))
  expect(differences).toEqual([])
}, 60000)

const purposes = ['ask', 'hard-talk', 'first-meeting', 'sign', 'launch', 'travel', 'together', 'start', 'finish'] as const
const worlds = ['sam', 'no-birthday', 'no-time', 'no-people', 'new', 'kim', 'two-minhs']
const clocks = ['2027-01-07T07:00', '2027-01-07T14:08', '2027-01-07T17:00', '2027-01-07T23:00', '2027-01-10T14:08', '2027-12-31T14:08', '2027-03-14T07:00', '2027-11-07T17:00']
const intents = ['day', 'best-time', 'good-time', 'agenda', 'free', 'year', 'life', 'when-is', 'person', 'match', 'prep', 'open', 'birthday', 'reach'] as const
for (const half of [0, 1]) it(`answers a spread of 750 questions without changing the user's records (${half + 1})`, () => {
  let elapsed = 0, years = 0, yearMs = 0
  for (let j = 0; j < 750; j++) {
    const i = half * 750 + j, world = worlds[i % worlds.length], { data } = worldOf(world), now = new Date(clocks[Math.floor(i / worlds.length) % clocks.length]), intent = intents[Math.floor(i / 56) % intents.length]
    const tomorrow = daySpan(addDays(now, 1)), mode = i % 8, people = [[], ['dana'], ['linh'], ['minh', 'linh'], [], ['deleted']][Math.floor(i / 9) % 6]
    const when = mode === 0 ? undefined : mode === 1 ? daySpan(now) : mode === 2 ? tomorrow : mode === 3 ? { ...tomorrow, at: '15:00' } : mode === 4 ? { ...tomorrow, part: 'morning' as const } : mode === 5 ? { kind: 'week' as const, from: isoDate(now), to: isoDate(addDays(now, 6)) } : mode === 6 ? { kind: 'month' as const, from: isoDate(now), to: isoDate(addDays(now, 29)) } : daySpan(addDays(now, -1))
    const u: Understood = { intent, people, unknown: i % 13 === 0 ? ['Tom'] : [], unsure: [], when, ...(['best-time', 'good-time'].includes(intent) ? { purpose: purposes[i % purposes.length] } : {}), ...(intent === 'year' ? { when: { kind: 'year' as const, from: `${now.getFullYear()}-01-01`, to: `${now.getFullYear()}-12-31` }, topic: ['work', 'love', 'money', 'health', 'home'][i % 5] } : {}), ...(intent === 'when-is' ? { topic: ['tet', 'full-moon', 'mid-autumn'][i % 3] } : {}) }
    const before = JSON.stringify(data), question = JSON.stringify(u), start = performance.now(), reply = answer(u, data, now), duration = performance.now() - start
    elapsed += duration; if (intent === 'year') { years++; yearMs += duration }
    expect(JSON.stringify(data), `${world}: ${question}`).toBe(before); expect(JSON.stringify(u)).toBe(question)
    try { checkReply(reply, data, now) } catch (error) { throw new Error(`${world} ${now.toISOString()} ${question}: ${reply.text}`, { cause: error }) }
    for (const card of reply.cards) if (card.type === 'dates') {
      if (card.title) expect(card.title).not.toMatch(/\d{1,2}:\d{2}|\d{4}-\d\d-\d\d|\d\s*[ap]m\b/i)
      if (u.purpose === 'hard-talk' && reply.topic.people.length === 1 && card.title) expect(card.title).toBe(`Talk with ${nameOf(data, reply.topic.people[0])}`)
      for (const pick of card.picks) if (pick.start && pick.end && !pick.meetingId) {
        expect(new Date(pick.end) > now, question).toBe(true)
        if (['best-time', 'good-time'].includes(intent)) {
          expect(new Date(pick.start) >= now, question).toBe(true)
          expect(takenTimes(data).some(b => new Date(pick.start!) < b.end && new Date(pick.end!) > b.start), `${question}: ${JSON.stringify(pick)}`).toBe(false)
          if (intent === 'best-time' && when && !/^(?:That time is over|No good hour is left|Your good hours|Nothing stands out)/.test(reply.text)) expect(pick.date >= when.from && pick.date <= when.to, question).toBe(true)
          if (u.purpose && ['ask', 'hard-talk', 'first-meeting', 'sign', 'launch'].includes(u.purpose) && !reply.topic.people.some(id => framingFor(data.people.find(p => p.id === id)?.role) !== 'workplace')) {
            expect(new Date(pick.start).getHours()).toBeGreaterThanOrEqual(8)
            expect(new Date(pick.end).getHours() + new Date(pick.end).getMinutes() / 60).toBeLessThanOrEqual(20)
          }
        }
      }
    }
  }
  expect(elapsed / 750).toBeLessThan(500)
  if (years) expect(yearMs / years).toBeLessThan(900)
  if (process.env.ASK_TIMINGS) writeFileSync(`${process.env.ASK_TIMINGS}-${half}.json`, JSON.stringify({ questions: 750, averageMs: elapsed / 750, years, yearAverageMs: yearMs / years }))
}, 60000)

it('compares Sunday with the open meeting draft', () => {
  const data = talked(sam(), 'Lunch with Linh on Saturday at noon', { text: 'A draft.', cards: [{ type: 'draft', state: 'open', draft: { kind: 'meeting', title: 'Lunch with Linh', start: '2027-01-09T12:00:00-08:00', minutes: 60, personIds: ['linh'], names: [] } }], replies: [], topic: { intent: 'meeting', people: ['linh'], unknown: [], unsure: [] } })
  const reply = answer({ intent: 'good-time', people: ['linh'], unknown: [], unsure: [], when: daySpan(parseIsoDate('2027-01-10')), text: 'Lunch with Linh' }, data, NOW)
  expect(reply.text.replace(/\u00a0/g, ' ')).toBe('Sunday is a steady day too. No hour stands out for both of you, but from 2:50 to 3:50 pm is the best of it.')
  checkReply(reply, data)
})

const empty = { people: [], unknown: [], unsure: [] }
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ')
it('answers an ended morning and a day with no good hour', () => {
  const data = sam()
  expect(plain(answer({ ...empty, intent: 'day', when: { ...daySpan(NOW), part: 'morning' } }, data, NOW).text)).toBe('This morning is over. Your best time today is from 3 to 4:20 pm, for asking for more time or money.')
  const february = parseIsoDate('2027-02-11'), reading = dayReadings.dayReading(data, february, NOW)
  const noHours = vi.spyOn(dayReadings, 'dayReading').mockReturnValue({ ...reading, windows: [] })
  expect(plain(answer({ ...empty, intent: 'day', when: daySpan(february) }, data, NOW).text)).toBe('Thursday, 11 February is a slow day. No hour stands out.')
  noHours.mockRestore()
  const days = answer({ ...empty, intent: 'day', when: { kind: 'days', from: '2027-01-11', to: '2027-01-16' } }, data, NOW)
  expect(days.text).toBe('Two strong days from 11 to 16 January: Monday and Wednesday.')
  expect(days.cards.some(c => c.type === 'rows')).toBe(false)
  const why = answer({ ...days.topic, intent: 'why', of: 'day' }, data, NOW)
  expect(why.text).toMatch(/^Monday is /)
})
it('finds tomorrow after today is finished and Saturday when tomorrow is taken', () => {
  const data = sam(), at = new Date(NOW); at.setHours(17, 0)
  expect(plain(answer({ ...empty, intent: 'best-time', purpose: 'hard-talk', when: daySpan(addDays(NOW, -1)) }, data, NOW).text)).toBe('That time is over. Your next good time for a hard talk is today from 3:30 to 4:20 pm.')
  expect(plain(answer({ ...empty, intent: 'best-time', purpose: 'sign', when: daySpan(NOW) }, data, at).text)).toBe('No good hour is left today. Your next good time to sign is tomorrow from 10:20 to 10:50 am.')
  data.meetings.push({ id: 'busy-day', title: 'Meeting', start: '2027-01-08T07:00:00-08:00', minutes: 15 * 60, attendeeIds: [] })
  expect(plain(answer({ ...empty, intent: 'best-time', purpose: 'sign', when: daySpan(addDays(NOW, 1)) }, data, NOW).text)).toBe('Your good hours tomorrow are taken. Your next good time to sign is on Saturday from 3:30 to 4:30 pm.')
})
it('limits a part of a day and gives the whole-day alternative when it is taken', () => {
  const data = sam(), u: Understood = { ...empty, intent: 'best-time', purpose: 'sign', when: { ...daySpan(addDays(NOW, 1)), part: 'morning' } }
  expect(plain(answer(u, data, NOW).text)).toBe('Your best time to sign tomorrow morning is from 10:20 to 10:50 am.')
  data.meetings.push({ id: 'busy-morning', title: 'Meeting', start: '2027-01-08T07:00:00-08:00', minutes: 5 * 60, attendeeIds: [] })
  expect(plain(answer(u, data, NOW).text)).toBe('Nothing stands out tomorrow morning. Your best time to sign tomorrow is from 3 to 4 pm.')
  expect(plain(answer({ ...u, intent: 'good-time' }, data, NOW).text)).toBe('Nothing stands out tomorrow morning. Your best time to sign tomorrow is from 3 to 4 pm.')
})
it('uses your hours with an unknown person and gives the row that adds them', () => {
  const data = sam(), reply = answer({ ...empty, intent: 'best-time', unknown: ['Tom'], purpose: 'ask', when: daySpan(addDays(NOW, 1)) }, data, NOW)
  expect(plain(reply.text)).toBe('Your best time to ask tomorrow is from 10:20 to 10:50 am. I used only your hours, because Tom is not in People yet.')
  expect(reply.cards[1]).toMatchObject({ type: 'rows', items: [{ title: 'Add Tom' }] })
  checkReply(reply, data)
})
it('offers no calendar action when every searched day is booked', () => {
  const data = sam(d => { d.meetings = Array.from({ length: 28 }, (_, i) => { const day = addDays(NOW, i); day.setHours(7, 0, 0, 0); return { id: `booked-${i}`, title: 'Meeting', start: day.toISOString(), minutes: 15 * 60, attendeeIds: [] } }) })
  const reply = answer({ ...empty, intent: 'best-time', purpose: 'sign', when: daySpan(addDays(NOW, 1)) }, data, NOW)
  expect(reply.cards).toEqual([])
  expect(reply.topic.offered).toBeUndefined()
  expect(reply.replies).not.toContain('Add it to my calendar')
  checkReply(reply, data)
})
it('ends a named day before going to the next free day, without losing the original request', () => {
  const data = sam(), u: Understood = { ...empty, intent: 'best-time', text: 'a run', when: daySpan(addDays(NOW, 1)) }, first = answer(u, data, NOW)
  const next = answer({ ...first.topic, intent: 'other', of: 'best-time' }, data, NOW)
  expect(plain(next.text)).toBe('Those were all the good ones tomorrow. Then Saturday, from 3:30 to 4:30 pm.')
  expect(next.topic.when).toEqual(u.when)
  expect(next.topic.offered!.length).toBe(4)
})
it('keeps another day inside the requested month and cuts a yes at the next meeting', () => {
  const data = sam(), u: Understood = { ...empty, intent: 'best-time', purpose: 'sign', unit: 'day', when: { kind: 'month', from: '2027-01-01', to: '2027-01-31' } }, first = answer(u, data, NOW)
  const next = answer({ ...first.topic, intent: 'other', of: 'best-time' }, data, NOW)
  expect(next.topic.offered![0].at.slice(0, 7)).toBe('2027-01')
  expect(first.topic.offered!.some(o => o.at === next.topic.offered![0].at)).toBe(false)
  data.meetings.push({ id: 'later', title: 'Meeting', start: '2027-01-08T15:45:00-08:00', minutes: 15, attendeeIds: [] })
  const yes = answer({ ...empty, intent: 'good-time', purpose: 'sign', when: { ...daySpan(addDays(NOW, 1)), at: '15:00' } }, data, NOW)
  expect(yes.text).toBe('Yes, that is a good hour for you.')
  expect(yes.topic.offered![0].minutes).toBe(45)
  checkReply(yes, data)
})
it('answers a whole free day and reports a past meeting in the past tense', () => {
  const data = sam(), tomorrow = daySpan(addDays(NOW, 1))
  expect(plain(answer({ ...empty, intent: 'free', when: tomorrow }, data, NOW).text)).toBe('You have one meeting, tomorrow from 4 to 4:45 pm. The rest is free.')
  const past = sam(d => { d.meetings = [{ id: 'past', title: 'Meeting', start: '2027-01-06T15:00:00-08:00', minutes: 30, attendeeIds: [] }]; d.people = []; d.dates = []; d.reminders = [] })
  expect(plain(answer({ ...empty, intent: 'free', when: daySpan(addDays(NOW, -1)) }, past, NOW).text)).toBe('One meeting. It was at 3 pm.')
  const later = new Date(NOW); later.setHours(17)
  expect(plain(answer({ ...empty, intent: 'free', when: { ...daySpan(NOW), at: '15:00', minutes: 30 } }, data, later).text)).toBe('One meeting. It was at 3 pm.')
})
it('counts every agenda entry while displaying eight, and excludes untimed entries from a part', () => {
  const data = sam(d => { d.people = []; d.dates = []; d.reminders = []; d.meetings = Array.from({ length: 9 }, (_, i) => ({ id: `m-${i}`, title: 'Meeting', start: `2027-01-09T${String(i + 9).padStart(2, '0')}:00:00-08:00`, minutes: 30, attendeeIds: [] })) })
  const reply = answer({ ...empty, intent: 'agenda', when: daySpan(parseIsoDate('2027-01-09')) }, data, NOW)
  expect(plain(reply.text)).toBe('Nine meetings. The first one is at 9 am. The first eight stand here.')
  expect(reply.cards[0]).toMatchObject({ type: 'agenda', items: Array.from({ length: 8 }, (_, i) => ({ id: `m-${i}` })) })
  const r = answer({ ...empty, intent: 'agenda', when: { ...daySpan(addDays(NOW, 1)), part: 'morning' } }, sam(), NOW)
  expect(r.cards).toEqual([])
})
it('opens the exact past day to rate it, and opens another year on its own page', () => {
  const data = sam(d => { d.pulses = [] }), day = daySpan(addDays(NOW, -1)), reply = answer({ ...empty, intent: 'day', when: day }, data, NOW)
  expect(reply.cards[1]).toMatchObject({ type: 'rows', items: [{ title: 'Did yesterday match?', to: { sheet: 'rate', id: day.from } }] })
  const future = answer({ ...empty, intent: 'year', when: { kind: 'year', from: '2028-01-01', to: '2028-12-31' } }, data, NOW)
  expect(future.cards[0]).toMatchObject({ type: 'rows', items: expect.arrayContaining([{ icon: 'plan', title: 'See the whole year', to: { href: '#/plan/year/2028' } }]) })
  const past = answer({ ...empty, intent: 'year', when: { kind: 'year', from: '2026-01-01', to: '2026-12-31' } }, data, NOW)
  expect(past.text).toBe('That year is over, and I only look ahead.')
})

it('prints sixty new questions to read across a table when requested', () => {
  if (!process.env.ASK_SIXTY) return
  const rows: unknown[] = []
  for (const world of ['sam', 'no-birthday', 'no-people', 'kim']) for (const hour of [7, 14, 23]) {
    const { data } = worldOf(world), now = new Date(NOW); now.setHours(hour)
    const person: Partial<Understood> = world === 'kim' ? { intent: 'person', people: ['kim'], situation: 'ask' } : world === 'no-birthday' ? { intent: 'match', people: ['linh'] } : world === 'no-people' ? { intent: 'reach' } : hour === 7 ? { intent: 'prep', when: { ...daySpan(now), at: '17:00' } } : hour === 14 ? { intent: 'person', people: ['dana'], situation: 'cares' } : { intent: 'open', people: ['mom'] }
    for (const u of [
      { intent: 'good-time', when: { ...daySpan(addDays(now, 1)), at: '03:00' }, purpose: hour === 7 ? 'sign' : hour === 14 ? 'hard-talk' : 'ask' },
      { intent: 'best-time', when: { ...daySpan(hour === 7 ? addDays(now, 1) : now), part: 'morning' }, purpose: hour === 23 ? 'launch' : 'sign' },
      { intent: 'agenda', when: hour === 23 ? { ...daySpan(now), part: 'evening' } : { kind: 'days', from: isoDate(now), to: isoDate(addDays(now, hour === 7 ? 10 : 3)) } },
      person, hour === 7 ? { intent: 'year', topic: 'work' } : hour === 14 ? { intent: 'when-is', topic: 'full-moon' } : { intent: 'birthday', what: 'mine' },
    ] as Partial<Understood>[]) {
      const meant = { people: [], unknown: [], unsure: [], ...u } as Understood, reply = answer(meant, data, now)
      const asked = questionFor(meant, sam(), now) ?? JSON.stringify(u)
      rows.push({ world, hour, question: questionFor(meant, data, now) ?? asked, answer: reply.text.replace(/\u00a0/g, ' ') })
      checkReply(reply, data, now)
    }
  }
  writeFileSync(process.env.ASK_SIXTY, JSON.stringify(rows, null, 2))
  expect(rows).toHaveLength(60)
})
