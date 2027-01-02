import { writeFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { answer } from '../../../src/ask/answer'
import { lastAnswer, topicOf } from '../../../src/ask/context'
import { checkReply, inLosAngeles, NOW, sam, talked } from './check'
import { addDays, isoDate, parseIsoDate } from '../../../src/engine/dates'
import { bareDay, daysOf, daySpan } from '../../../src/ask/answers/days'
import { ANSWERS } from '../../../src/ask/answer'
import { ABILITIES, WRITE_INTENTS, MEMORY_INTENTS, TALK_INTENTS } from '../../../src/ask/types'
import { titleFor } from '../../../src/ask/answers/best'
import { questionFor } from '../../../src/ask/wording'
import type { Understood } from '../../../src/ask/types'
import { takenTimes } from '../../../src/reading/times'
import * as dayReadings from '../../../src/reading/day'
import { framingFor } from '../../../src/engine/framing'
import { nameOf } from '../../../src/ask/answers/who'
import { ownHours } from '../../../src/ask/answers/shared'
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
      // Calendar saves belong to the parallel meeting package; verify them as soon as that ability is present.
      if (meant.intent === 'save' && reply.text === 'I cannot answer this yet.') break
      const actual = { text: plain(reply.text), cards: reply.cards.flatMap(lines).map(plain), replies: reply.replies.map(plain) }, expected = { text: turn.text, cards: turn.cards, replies: turn.replies }
      if (JSON.stringify(actual) !== JSON.stringify(expected)) differences.push({ at: `${talk.file}:${turn.line}`, question: turn.question, actual, expected })
      data = talked(data, turn.question, reply)
    }
  }
  if (process.env.ASK_REPORT) writeFileSync(process.env.ASK_REPORT, JSON.stringify(differences, null, 2))
  expect(differences).toEqual([])
}, 60000)

const purposes = ['ask', 'hard-talk', 'first-meeting', 'sign', 'launch', 'travel', 'together', 'start', 'finish'] as const
const worlds = ['sam', 'no-birthday', 'no-time', 'no-people', 'new', 'kim', 'two-minhs', 'full']
const clocks = ['2027-01-07T07:00', '2027-01-07T14:08', '2027-01-07T15:10', '2027-01-07T17:30', '2027-01-07T21:20', '2027-01-07T23:40', '2027-01-10T14:08', '2027-12-31T14:08', '2027-03-14T07:00', '2027-11-07T17:00']
const intents = ['day', 'best-time', 'good-time', 'agenda', 'free', 'year', 'life', 'when-is', 'person', 'match', 'prep', 'open', 'birthday', 'reach'] as const
for (const half of [0, 1]) it(`answers a spread of 750 questions without changing the user's records (${half + 1})`, () => {
  let elapsed = 0, years = 0, yearMs = 0
  const snapshots: unknown[] = []
  for (let j = 0; j < 750; j++) {
    const i = half * 750 + j, world = worlds[i % worlds.length], data = world === 'full' ? fullDay() : worldOf(world).data, now = new Date(clocks[Math.floor(i / worlds.length) % clocks.length]), intent = intents[Math.floor(i / 56) % intents.length]
    const tomorrow = daySpan(addDays(now, 1)), mode = Math.floor(i / worlds.length) % 8, people = [[], ['dana'], ['linh'], ['minh', 'linh'], [], ['deleted']][Math.floor(i / 9) % 6]
    const when = mode === 0 ? undefined : mode === 1 ? daySpan(now) : mode === 2 ? tomorrow : mode === 3 ? { ...tomorrow, at: '15:00' } : mode === 4 ? { ...tomorrow, part: 'morning' as const } : mode === 5 ? { kind: 'week' as const, from: isoDate(now), to: isoDate(addDays(now, 6)) } : mode === 6 ? { kind: 'month' as const, from: isoDate(now), to: isoDate(addDays(now, 29)) } : daySpan(addDays(now, -1))
    const u: Understood = { intent, people, unknown: i % 13 === 0 ? ['Tom'] : [], unsure: [], when, ...(['best-time', 'good-time'].includes(intent) ? { purpose: purposes[i % purposes.length] } : {}), ...(intent === 'year' ? { when: { kind: 'year' as const, from: `${now.getFullYear()}-01-01`, to: `${now.getFullYear()}-12-31` }, topic: ['work', 'love', 'money', 'health', 'home'][i % 5] } : {}), ...(intent === 'when-is' ? { topic: ['tet', 'full-moon', 'mid-autumn'][i % 3] } : {}) }
    if (['best-time', 'good-time'].includes(intent)) u.text = ['breakfast', 'lunch', 'dinner', 'drinks', 'standup', 'brunch'][i % 6]
    const before = JSON.stringify(data), question = JSON.stringify(u), start = performance.now(), reply = answer(u, data, now), duration = performance.now() - start
    elapsed += duration; if (intent === 'year') { years++; yearMs += duration }
    if (process.env.ASK_SNAPSHOTS) snapshots.push({ world, now: now.toISOString(), u, reply })
    expect(JSON.stringify(data), `${world}: ${question}`).toBe(before); expect(JSON.stringify(u)).toBe(question)
    try { checkReply(reply, data, now) } catch (error) { throw new Error(`${world} ${now.toISOString()} ${question}: ${reply.text}`, { cause: error }) }
    if (!reply.cards.some(c => c.type === 'dates') && !reply.topic.offered?.length) expect(reply.replies.join('|'), question).not.toMatch(/Add it to my calendar|Another time|Another day/)
    for (const card of reply.cards) if (card.type === 'dates') {
      if (card.title) expect(card.title).not.toMatch(/\d{1,2}:\d{2}|\d{4}-\d\d-\d\d|\d\s*[ap]m\b/i)
      if (u.purpose === 'hard-talk' && reply.topic.people.length === 1 && card.title) expect(card.title).toBe(`Talk with ${nameOf(data, reply.topic.people[0])}`)
      for (const pick of card.picks) if (pick.start && pick.end && !pick.meetingId) {
        expect(new Date(pick.end) > now, question).toBe(true)
        if (['best-time', 'good-time'].includes(intent)) {
          expect(new Date(pick.start) >= now, question).toBe(true)
          expect(takenTimes(data).some(b => new Date(pick.start!) < b.end && new Date(pick.end!) > b.start), `${question}: ${JSON.stringify(pick)}`).toBe(false)
          if (intent === 'best-time' && when && !/^(?:That time is over|No good hour is left|Your good hours|Nothing stands out|No day|.* is a .* day|.*workdays|.*may be off)/.test(reply.text)) expect(pick.date >= when.from && pick.date <= when.to, question).toBe(true)
          const activity = ownHours(u, data)
          if (activity && !when?.at && (intent === 'best-time' || !!when)) {
            expect(new Date(pick.start).getHours() + new Date(pick.start).getMinutes() / 60).toBeGreaterThanOrEqual(activity[0])
            expect(new Date(pick.end).getHours() + new Date(pick.end).getMinutes() / 60).toBeLessThanOrEqual(activity[1])
          }
          if (!activity && u.purpose && ['ask', 'hard-talk', 'first-meeting', 'sign', 'launch'].includes(u.purpose) && !reply.topic.people.some(id => framingFor(data.people.find(p => p.id === id)?.role) !== 'workplace')) {
            expect(new Date(pick.start).getHours()).toBeGreaterThanOrEqual(8)
            expect(new Date(pick.end).getHours() + new Date(pick.end).getMinutes() / 60).toBeLessThanOrEqual(20)
          }
        }
      }
      const first = card.picks[0], askedDay = u.when?.from ?? isoDate(now)
      if (first?.start && first.date !== askedDay && /\d(?::\d\d)?(?:\u00a0| )[ap]m/.test(reply.text)) {
        const words = formatDay(new Date(first.start), data, now)
        expect(plain(reply.text).toLowerCase(), `${question}: ${reply.text}`).toContain(plain(words).toLowerCase())
      }
    }
  }
  expect(elapsed / 750).toBeLessThan(60)
  if (years) expect(yearMs / years).toBeLessThan(900)
  if (process.env.ASK_TIMINGS) writeFileSync(`${process.env.ASK_TIMINGS}-${half}.json`, JSON.stringify({ questions: 750, averageMs: elapsed / 750, years, yearAverageMs: yearMs / years }))
  if (process.env.ASK_SNAPSHOTS) writeFileSync(`${process.env.ASK_SNAPSHOTS}-${half}.json`, JSON.stringify(snapshots))
}, 60000)

it('compares Sunday with the open meeting draft', () => {
  const data = talked(sam(), 'Lunch with Linh on Saturday at noon', { text: 'A draft.', cards: [{ type: 'draft', state: 'open', draft: { kind: 'meeting', title: 'Lunch with Linh', start: '2027-01-09T12:00:00-08:00', minutes: 60, personIds: ['linh'], names: [] } }], replies: [], topic: { intent: 'meeting', people: ['linh'], unknown: [], unsure: [] } })
  const reply = answer({ intent: 'good-time', people: ['linh'], unknown: [], unsure: [], when: daySpan(parseIsoDate('2027-01-10')), text: 'Lunch with Linh' }, data, NOW)
  expect(reply.text.replace(/\u00a0/g, ' ')).toBe('Sunday is a steady day too. No hour stands out for both of you, but from 1 to 2 pm is the best of it.')
  checkReply(reply, data)
})

const empty = { people: [], unknown: [], unsure: [] }
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ')
const formatDay = (day: Date, data: ReturnType<typeof sam>, now: Date) => bareDay(day, data, now)
const q = (intent: Understood['intent'], fields: Partial<Understood> = {}): Understood => ({ ...empty, intent, ...fields })
const at = (hour: number, minute = 0, date = '2027-01-07') => new Date(`${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00-08:00`)
const fullDay = () => sam(d => { d.meetings.push({ id: 'full', title: 'Workshop', start: '2027-01-08T08:00:00-08:00', minutes: 720, attendeeIds: [] }) })
it('judges the requested day and names the first later good time when its hours are unavailable (1)', () => {
  const cases: [Understood, ReturnType<typeof sam>, Date, string][] = [
    [q('good-time', { when: daySpan(addDays(NOW, 1)), purpose: 'sign' }), fullDay(), NOW, 'Tomorrow is a steady day, and your good hours are taken. Your next good time to sign is on Saturday from 3:30 to 4:30 pm.'],
    [q('good-time', { when: daySpan(addDays(NOW, 1)), people: ['priya'], purpose: 'hard-talk' }), fullDay(), NOW, 'Tomorrow is a steady day, and your good hours are taken. Your next good time for a hard talk with Priya is on Monday from 9 to 10 am. It is good for both of you.'],
    [q('good-time', { when: daySpan(NOW), purpose: 'sign' }), sam(), at(17, 30), 'Today is a strong day, but its good hours are over. Your next good time to sign is tomorrow from 10:20 to 10:50 am.'],
    [q('good-time', { when: daySpan(parseIsoDate('2027-01-10')), purpose: 'sign' }), sam(), at(10, 0, '2027-01-11'), 'It was a steady day. Your best time was from 2 to 4 pm.'],
    [q('good-time', { when: daySpan(NOW), purpose: 'sign' }), sam(), at(10, 0, '2027-01-11'), 'Yes. Thursday, 7 January was a strong day, and your best time was from 3 to 4:20 pm.'],
  ]
  for (const [u, data, now, text] of cases) {
    const reply = answer(u, data, now)
    expect(plain(reply.text), JSON.stringify(u)).toBe(text)
    if (u.when!.to < isoDate(now)) { expect(reply.cards).toEqual([]); expect(reply.replies.join(' ')).toContain('today') }
    checkReply(reply, data, now)
  }
})
it('uses a solo meeting in both timing intents, including a meeting already running (2)', () => {
  for (const intent of ['best-time', 'good-time'] as const) {
    for (const when of [daySpan(NOW), { ...daySpan(NOW), at: '15:00' }, { ...daySpan(NOW), part: 'afternoon' as const }]) {
      const reply = answer(q(intent, { when, people: ['dana'], purpose: 'ask' }), sam(), NOW)
      expect(plain(reply.text)).toBe('You meet Dana today at 3, and that is your best hour. Ask then.')
      expect(reply.cards[0]).toMatchObject({ type: 'dates', picks: [{ meetingId: 'm1' }] })
    }
    const monday = answer(q(intent, { when: daySpan(parseIsoDate('2027-01-11')), people: ['alex'], purpose: 'hard-talk' }), sam(), NOW)
    expect(plain(monday.text)).toBe('You meet Alex on Monday at 10:30, and that is a good hour for you. Say it then.')
    for (const [purpose, use] of [['ask', 'Ask now.'], ['hard-talk', 'Say it now.'], ['sign', 'Sign now.']] as const) {
      const running = answer(q(intent, { people: ['dana'], purpose }), sam(), at(15, 10))
      expect(plain(running.text)).toMatch(new RegExp(`^You are with Dana until 3:30, and that is your best hour\\. ${use.replace('.', '\\.')} If today is not right, Tuesday is good too\\.$`))
      checkReply(running, sam(), at(15, 10), { astro: purpose === 'sign' })
    }
  }
  const earlier = answer(q('best-time', { people: ['alex'], purpose: 'hard-talk' }), sam(), NOW)
  expect(earlier.text).toContain('If you do not want to wait, tomorrow is good too.')
})
it('keeps an alternative on another day explicit when the asked hour is busy (3)', () => {
  const cases: [Understood, ReturnType<typeof sam>, string][] = [
    [q('good-time', { people: ['priya'], when: { ...daySpan(addDays(NOW, 1)), at: '16:00' }, purpose: 'ask' }), sam(), 'That is a good hour for you, but you have a meeting then. Monday from 9 to 10 am is good for both of you.'],
    [q('good-time', { when: { ...daySpan(addDays(NOW, 1)), at: '10:30' }, purpose: 'sign' }), fullDay(), 'That is a good hour for you, but you have a meeting then. Your next good time to sign is on Saturday from 3:30 to 4:30 pm.'],
  ]
  for (const [u, data, text] of cases) { const reply = answer(u, data, NOW); expect(plain(reply.text)).toBe(text); checkReply(reply, data) }
  const own = answer(q('good-time', { when: { ...daySpan(addDays(NOW, 1)), at: '16:00' }, purpose: 'sign' }), sam(), NOW)
  expect(plain(own.text)).toContain('From 3 to 4 pm you are free')
})
it('calls an ordinary shared fallback the best of the day in both intents (4)', () => {
  for (const [person, date] of [['mom', '2027-01-10'], ['priya', '2027-01-08'], ['linh', '2027-01-08']]) {
    const fields = { people: [person], when: daySpan(parseIsoDate(date)), purpose: 'together' as const }
    const best = answer(q('best-time', fields), sam(), NOW), good = answer(q('good-time', fields), sam(), NOW)
    expect(plain(good.text)).toBe(plain(best.text))
    expect(good.text).toMatch(/^No hour .* stands out for both of you, but /)
  }
})
it('judges the start within waking hours and offers the next time after a late question (5)', () => {
  const data = sam()
  const evening = answer(q('good-time', { when: { ...daySpan(NOW), at: '21:15' }, text: 'start the book' }), data, NOW)
  expect(plain(evening.text)).toBe('It is an ordinary hour. Your best time today is from 3:30 to 4:20 pm.')
  for (const [hour, minute, text] of [
    [21, 20, 'It is an ordinary hour. Your next good time is tomorrow from 10:20 to 10:50 am.'],
    [22, 0, 'I only look at the hours you are up, from 7 am to 10 pm. Your next good time is tomorrow from 10:20 to 10:50 am.'],
    [22, 30, 'I only look at the hours you are up, from 7 am to 10 pm. Your next good time is tomorrow from 10:20 to 10:50 am.'],
  ] as const) {
    const reply = answer(q('good-time', { text: 'write the plan' }), data, at(hour, minute))
    expect(plain(reply.text)).toBe(text); checkReply(reply, data, at(hour, minute))
  }
})
it('reports elapsed meetings in the past and only the remaining meetings as busy (6)', () => {
  const data = sam(), now = at(17, 30)
  expect(plain(answer(q('agenda', { when: daySpan(now) }), data, now).text)).toBe('One meeting and one reminder. The meeting was at 3 pm.')
  const free = answer(q('free', { when: daySpan(now) }), data, now)
  expect(free.text).toBe('Yes, the rest of today is free. I only know the meetings that stand here.')
  expect(free.cards).toEqual([])
  data.meetings.push({ id: 'early', title: 'Early', start: at(9).toISOString(), minutes: 30, attendeeIds: [] }, { id: 'late', title: 'Late', start: at(19).toISOString(), minutes: 90, attendeeIds: [] })
  expect(plain(answer(q('agenda', { when: daySpan(now) }), data, now).text)).toBe('Three meetings and one reminder. The next one is at 7 pm.')
  const busy = answer(q('free', { when: daySpan(now) }), data, now)
  expect(plain(busy.text)).toBe('You have one meeting left today, from 7 to 8:30 pm. The rest is free.')
  expect(busy.cards[0]).toMatchObject({ type: 'agenda', items: [{ id: 'late' }] })
  expect(answer(q('day', { when: daySpan(NOW), topic: 'do' }), sam(), at(21, 20)).text).toBe('Start with the awkward part. No good hour is left today.')
})
it('reserves next good for the first chronological pick while preserving card order (8)', () => {
  for (const minute of [31, 40, 45]) {
    const reply = answer(q('best-time', { people: ['dana'], purpose: 'ask' }), sam(), at(15, minute))
    expect(plain(reply.text)).toBe('Your best time to ask Dana is on Tuesday from 2:50 to 3:50 pm. It is good for both of you.')
    const picks = reply.cards.flatMap(c => c.type === 'dates' ? c.picks : [])
    expect(picks[0].date).toBe('2027-01-12')
    expect(picks.slice(1).some(p => p.date < picks[0].date)).toBe(true)
  }
})
it('searches the whole requested span for the lowest day fit or slowest hour (9)', () => {
  const when = { kind: 'week' as const, from: '2027-01-10', to: '2027-01-16' }
  const day = answer(q('best-time', { when, pick: 'worst', unit: 'day', purpose: 'sign' }), sam(), NOW)
  expect(plain(day.text)).toBe('Friday, 15 January is your slowest day to sign next week. Monday is the best one.')
  expect(day.cards[0]).toMatchObject({ type: 'dates', picks: [{ date: '2027-01-11' }] })
  const hour = answer(q('best-time', { when, pick: 'worst' }), sam(), NOW)
  expect(plain(hour.text)).toBe('Your slowest hour next week is on Friday, 15 January, from 11:20 am to 12:10 pm. Tidy one thing while you wait.')
  const next = answer(q('best-time', { pick: 'worst' }), sam(), NOW)
  expect(plain(next.text)).toBe('No slow hour is left today. Your slowest hour tomorrow is from 5:20 to 6 pm.')
  expect(answer(q('day', { pick: 'worst', when: { kind: 'month', from: '2027-03-01', to: '2027-03-31' } }), sam(), NOW).text).toMatch(/^Wednesday, 24 March is the quietest day in March\./)
  expect(answer(q('day', { pick: 'worst', when: { kind: 'days', from: '2027-01-07', to: '2027-01-16' } }), sam(), NOW).text).toMatch(/^Friday, 15 January is the quietest day from 7 to 16 January\./)
})
it('answers do and skip over a span with the selected day and its own advice (10)', () => {
  const data = sam(), week = { kind: 'week' as const, from: '2027-01-10', to: '2027-01-16' }, weekend = { kind: 'weekend' as const, from: '2027-01-09', to: '2027-01-10' }
  for (const [topic, when, text, date] of [
    ['do', week, 'Monday is your best day next week. Offer to teach what you know. Your best time is from 2:50 to 3:40 pm.', '2027-01-11'],
    ['do', weekend, 'Sunday is your best day this weekend. Move at a pace that feels comfortable. Your best time is from 2 to 4 pm.', '2027-01-10'],
    ['skip', week, 'Friday, 15 January is the quietest day of next week. Skip keeping a rule nobody can explain.', '2027-01-15'],
  ] as const) {
    const reply = answer(q('day', { topic, when }), data, NOW)
    expect(plain(reply.text)).toBe(text); expect(reply.cards[0]).toMatchObject({ type: 'day', date }); checkReply(reply, data)
  }
  delete data.profile.birth
  expect(answer(q('day', { topic: 'skip', when: daySpan(NOW) }), data, NOW).text).toBe('Skip another course before finishing the first. Add your birthday, and I can tell you which days and hours are yours.')
  expect(answer(q('day', { topic: 'do', when: daySpan(NOW) }), data, NOW).text).toBe('Show the work before it is perfect. Add your birthday, and I can tell you which days and hours are yours.')
})
it('keeps every long weekend search on Saturday and Sunday (11)', () => {
  for (const when of [
    { kind: 'weekend' as const, from: '2027-01-01', to: '2027-01-31' },
    { kind: 'weekend' as const, from: '2027-02-01', to: '2027-02-28' },
    { kind: 'weekend' as const, from: '2027-03-07', to: '2027-03-21' },
  ]) {
    expect(daysOf(when).every(d => [0, 6].includes(d.getDay()))).toBe(true)
    for (const intent of ['day', 'best-time', 'good-time', 'agenda', 'birthday'] as const) {
      const reply = answer(q(intent, { when, purpose: intent === 'best-time' ? 'travel' : undefined }), sam(), NOW)
      for (const c of reply.cards) {
        const dates = c.type === 'dates' ? c.picks.map(p => p.date) : c.type === 'day' ? [c.date] : c.type === 'agenda' ? c.items.map(i => i.date) : []
        for (const date of dates) expect([0, 6]).toContain(parseIsoDate(date).getDay())
      }
    }
  }
})
it('drops stale person references without answering a different question and preserves writing (12,23)', () => {
  const data = sam()
  for (const intent of ABILITIES.filter(intent => !WRITE_INTENTS.includes(intent as never))) {
    const reply = answer(q(intent, { people: ['deleted'] }), data, NOW)
    expect(reply.text, intent).toBe('That person is not in People any more.')
    expect(reply.replies).toHaveLength(3); expect(reply.topic.people).toEqual([])
  }
  for (const intent of [...WRITE_INTENTS, ...MEMORY_INTENTS, ...TALK_INTENTS]) {
    const u = q('why', { of: intent, people: ['dana'], text: 'Keep every typed word' }), reply = { text: 'Explained.', cards: [], replies: [], topic: u }
    const spy = vi.spyOn(ANSWERS, intent).mockReturnValue(reply)
    expect(answer(u, data, NOW)).toBe(reply)
    expect(spy).toHaveBeenCalledWith(u, data, NOW, expect.any(String)); spy.mockRestore()
  }
})
it('keeps weekend alternatives and lunar searches on the requested weekend days (11)', () => {
  for (const [from, to] of [['2027-01-01', '2027-01-31'], ['2027-02-01', '2027-02-28'], ['2027-03-01', '2027-03-31']]) {
    const data = sam(), when = { kind: 'weekend' as const, from, to }
    const first = answer(q('best-time', { when, unit: 'day', purpose: 'travel' }), data, NOW)
    const next = answer({ ...first.topic, intent: 'other', of: 'best-time' }, data, NOW)
    for (const card of next.cards) if (card.type === 'dates') for (const pick of card.picks) expect([0, 6]).toContain(parseIsoDate(pick.date).getDay())
    const moon = answer(q('when-is', { when, topic: 'full-moon' }), data, NOW)
    for (const card of moon.cards) if (card.type === 'moon-date') expect([0, 6]).toContain(parseIsoDate(card.date).getDay())
    if (from === '2027-01-01') expect(moon.text).toBe('No full moon falls in that time.')
    checkReply(next, data); checkReply(moon, data)
  }
})
it('does not offer saving or alternatives when no time is named or offered (14)', () => {
  const data = fullDay()
  data.meetings = Array.from({ length: 40 }, (_, i) => ({ id: `all-${i}`, title: 'Busy', start: new Date(2027, 0, 7 + i).toISOString(), minutes: 1440, attendeeIds: [] }))
  for (const fields of [{}, { people: ['dana'] }, { people: ['linh'] }]) for (const intent of ['best-time', 'good-time'] as const) {
    const reply = answer(q(intent, { ...fields, purpose: 'sign', when: daySpan(addDays(NOW, 1)) }), data, NOW)
    expect(reply.cards.some(c => c.type === 'dates')).toBe(false)
    expect(reply.replies).not.toEqual(expect.arrayContaining([expect.stringMatching(/Add it to my calendar|Another time|Another day/)]))
  }
})
it('counts long ranges in a sentence that starts with the number of strong days (15)', () => {
  const data = sam()
  for (const [from, to, text] of [
    ['2027-01-07', '2027-01-27', 'Five strong days are left from 7 to 27 January. The strongest is Sunday, 17 January.'],
    ['2027-02-01', '2027-02-20', 'Ten strong days from 1 to 20 February. The strongest is Sunday, 7 February.'],
  ]) expect(answer(q('day', { when: { kind: 'days', from, to } }), data, NOW).text).toBe(text)
  const february = answer(q('day', { when: { kind: 'days', from: '2027-02-15', to: '2027-03-03' } }), data, NOW)
  expect(february.text).not.toMatch(/^From|has \d|^\d/)
})
it('offers year questions for the calendar year that starts a custom range (16)', () => {
  for (const [from, to] of [['2027-01-07', '2027-07-07'], ['2028-02-10', '2028-08-10'], ['2027-12-01', '2028-03-01']]) {
    const reply = answer(q('year', { topic: 'work', when: { kind: 'days', from, to } }), sam(), NOW)
    expect(reply.replies.length).toBeGreaterThan(0)
    expect(reply.replies.join(' ')).toMatch(new RegExp(from.slice(0, 4) === '2027' ? 'this year|2027|life' : '2028'))
  }
})
it('names a holiday year once and does not repeat today or tomorrow (17)', () => {
  const data = sam(), future = answer(q('when-is', { topic: 'tet', when: { kind: 'year', from: '2028-01-01', to: '2028-12-31' } }), data, NOW)
  expect(future.text.match(/2028/g)).toHaveLength(1)
  for (const [now, text] of [[at(14, 8, '2027-02-05'), 'Tết is tomorrow, 6 February.'], [at(14, 8, '2027-02-06'), 'Tết is today.']] as const) {
    const reply = answer(q('when-is', { topic: 'tet' }), data, now)
    expect(reply.text).toBe(text)
  }
})
it('links both overflowing agendas and free-time cards to the requested day (20)', () => {
  const data = sam(d => { d.meetings = Array.from({ length: 10 }, (_, i) => ({ id: `over-${i}`, title: 'Meeting', start: at(8 + i, 0, '2027-01-08').toISOString(), minutes: 30, attendeeIds: [] })) })
  for (const intent of ['agenda', 'free'] as const) {
    const reply = answer(q(intent, { when: daySpan(addDays(NOW, 1)) }), data, NOW)
    expect(reply.text).toContain('The first eight stand here.')
    expect(reply.cards[1]).toMatchObject({ type: 'rows', items: [{ title: 'See the whole day', to: { href: '#/today/2027-01-08' } }] })
    checkReply(reply, data)
  }
})
it('orders dates before timed entries, then untimed reminders by age (21)', () => {
  const data = sam(d => {
    d.people = []; d.dates = [{ id: 'date', title: 'Anniversary', calendar: 'solar', month: 1, day: 8, createdAt: NOW.toISOString() }];
    d.meetings = [{ id: 'utc', title: 'Imported', start: '2027-01-08T18:00:00Z', minutes: 30, attendeeIds: [] }, { id: 'local', title: 'Local', start: '2027-01-08T11:00:00-08:00', minutes: 30, attendeeIds: [] }]
    d.reminders = [
      { id: 'timed', text: 'Timed', due: '2027-01-08', at: '10:30', createdAt: '2027-01-01' },
      { id: 'new', text: 'New', due: '2027-01-08', createdAt: '2027-01-02' },
      { id: 'old', text: 'Old', due: '2027-01-08', createdAt: '2027-01-01' },
    ]
  })
  const reply = answer(q('agenda', { when: daySpan(addDays(NOW, 1)) }), data, NOW)
  expect(reply.cards[0]).toMatchObject({ type: 'agenda', items: ['date', 'utc', 'timed', 'local', 'old', 'new'].map(id => ({ id })) })
})
it('uses a useful sign title while preserving longer activity names (22)', () => {
  expect(titleFor(q('best-time', { purpose: 'sign', text: 'Sign' }), sam())).toBe('Sign something')
  expect(titleFor(q('best-time', { purpose: 'sign', text: 'sign' }), sam())).toBe('Sign something')
  expect(titleFor(q('best-time', { purpose: 'sign', text: 'sign the agreement' }), sam())).toBe('Sign the agreement')
})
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
