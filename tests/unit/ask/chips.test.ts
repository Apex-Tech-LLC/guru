// The first questions, the lines of the sheet "What else GURU can do" and the next questions under an answer: each one is understood as what it says.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { contextOf } from '../../../src/ask/context'
import { examplesFor, startersFor } from '../../../src/ask/starters'
import { WRITE_INTENTS, type Intent } from '../../../src/ask/types'
import { understand } from '../../../src/ask/understand'
import { questionFor } from '../../../src/ask/wording'
import { ask, plain } from './ask'
import { inLosAngeles } from './check'
import { worldOf } from './talks'

vi.mock('../../../src/lib/device', async original => ({ ...(await original<typeof import('../../../src/lib/device')>()), deviceWord: () => 'phone' }))
beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

const WORLDS = ['sam', 'no-birthday', 'no-time', 'no-people', 'new', 'kim', 'two-minhs', 'ai']
const NOT_UNDERSTOOD: Intent[] = ['lost', 'not-mine', 'upset', 'danger', 'health', 'chat']

/** What each small line under a starter means. */
const MEANING: Record<string, Intent[]> = {
  'Find a time': ['best-time'], 'See your day': ['day'], 'Get ready for a meeting': ['prep'], 'Look someone up': ['person'], 'Look them up': ['person'], 'See who they are': ['person'], 'See what is open': ['open'],
  'Keep in touch': ['reach'], 'Add someone': ['help'], 'Add a meeting': ['meeting'], 'Write something down': ['note', 'follow-up'],
}

describe('the first questions', () => {
  for (const world of WORLDS)
    it(`are four, of different kinds, each read as what it says (${world})`, () => {
      const { data, now } = worldOf(world)
      for (const about of [null, ...data.people.map(p => p.id)]) {
        const starters = startersFor(data, now, about), where = `${world} about ${about}`
        expect(starters, where).toHaveLength(4)
        expect(new Set(starters.map(s => s.icon)).size, `${where}: four kinds`).toBe(4)
        expect(new Set(starters.map(s => s.text)).size, where).toBe(4)
        for (const { text, sub } of starters) {
          const u = understand(text, contextOf(data, now, about))
          expect(MEANING[sub], `${where}: what "${sub}" means`).toContain(u.intent)
          expect([...u.unknown, ...u.unsure.map(x => x.name)], `${where}: names in "${text}" are clear`).toEqual([])
          if (about && u.intent !== 'help') expect(u.people, `${where}: "${text}" is about them`).toContain(about)
        }
      }
    })

  it('use only what the user can get an answer to', () => {
    const { data, now } = worldOf('new')
    expect(startersFor(data, now).map(s => s.text)).toEqual(['How is today?', 'Lunch tomorrow at noon', 'How do I add a person?', 'Remind me to call the bank tomorrow'])
  })

  it('carry no word of the user\'s own notes, goals or meetings', () => {
    const { data, now } = worldOf('sam')
    const own = [...data.people.flatMap(p => [...p.notes, ...p.followUps].map(x => x.text)), ...data.goals.map(g => g.title), ...data.meetings.map(m => m.title)]
    for (const about of [null, ...data.people.map(p => p.id)])
      for (const { text } of startersFor(data, now, about)) for (const words of own) expect(text).not.toContain(words)
  })
})

describe('the sheet "What else GURU can do"', () => {
  for (const world of WORLDS)
    it(`holds lines that are read as what they say (${world})`, () => {
      const { data, now } = worldOf(world)
      const groups = examplesFor(data, now)
      expect(groups.length, 'groups').toBeGreaterThanOrEqual(4)
      for (const group of groups) {
        expect(group.lines.length, group.title).toBeGreaterThan(0)
        for (const line of group.lines) {
          const u = understand(line, contextOf(data, now))
          expect(NOT_UNDERSTOOD, `${world}: "${line}" is understood`).not.toContain(u.intent)
          expect([...u.unknown, ...u.unsure.map(x => x.name)], `${world}: names in "${line}" are clear`).toEqual([])
          // A question has one wording: what was understood is asked the same way again. Lines to write down have none.
          const again = questionFor(u, data, now)
          if (again !== null && !(WRITE_INTENTS as readonly string[]).includes(u.intent)) expect(again, `${world}: "${line}" has one wording`).toBe(line)
        }
      }
    })

  it('leaves out the lunar lines without the lunar calendar, and what needs a birthday or a person', () => {
    const lunarOff = worldOf('sam'), on = worldOf('sam')
    lunarOff.data.settings.lunar = false
    on.data.settings.lunar = true
    const lines = (w: typeof on) => examplesFor(w.data, w.now).flatMap(g => g.lines)
    expect(lines(lunarOff).some(l => /lunar|Tết/.test(l))).toBe(false)
    expect(examplesFor(lunarOff.data, lunarOff.now).find(g => g.title === 'Calendar')!.lines).toContain('When is the next full moon?')
    expect(lines(on)).toEqual(expect.arrayContaining(['When is Tết?', 'What is 10/3 lunar this year?']))
    const none = worldOf('new')
    expect(examplesFor(none.data, none.now).flatMap(g => g.lines).some(l => /best hour|birthday is next|Priya|Dana/.test(l))).toBe(false)
  })

  it('carry no word of the user\'s own notes, goals or meetings', () => {
    const { data, now } = worldOf('sam')
    const own = [...data.people.flatMap(p => [...p.notes, ...p.followUps].map(x => x.text)), ...data.goals.map(g => g.title), ...data.meetings.map(m => m.title)]
    for (const line of examplesFor(data, now).flatMap(g => g.lines)) for (const words of own) expect(line).not.toContain(words)
  })
})

describe('the next questions', () => {
  // Every next question of every answer to a first question and a line of the sheet, in every world, is read as what it says:
  // `checkReply` (inside `ask`) holds that it is understood with clear names, and here it also has the one wording that it was offered with.
  /** Lines that understanding reads as another meaning than the one that GURU offered them for. This list only ever gets shorter. */
  const LEARNING = new Set<string>([])
  const GOES_ON = /that day|for that|better\?$|^(?:Another|Who else)/
  for (const world of WORLDS)
    it(`stand in one wording (${world})`, () => {
      const { data, now, zone } = worldOf(world)
      const lines = [...startersFor(data, now).map(s => s.text), ...examplesFor(data, now).flatMap(g => g.lines), 'What do you know about me?', 'What can you do', 'hello', 'Has my timing worked?']
      for (const line of new Set(lines)) {
        const { reply, data: after } = ask(line, data, { now, zone, sentences: 6 })
        for (const next of reply.replies) {
          if (LEARNING.has(next)) continue
          const u = understand(next, contextOf(after, now))
          // Only the questions that go on with the answer before have a second usual wording.
          if (!GOES_ON.test(next)) {
            const usual = questionFor(u, after, now)
            // `again` is a wording choice, not a field of Understood. Both forms stand in wording.ts.
            const alternate = u.intent === 'prep' || u.intent === 'why' && u.of === 'best-time'
              ? questionFor({ ...u, again: true }, after, now) : usual
            expect([usual, alternate], `${world}: "${next}" after "${line}"`).toContain(next)
          }
        }
      }
    })
})

describe('the first questions, without a boss and at the end of the day', () => {
  const at = (clock: string) => new Date(clock)
  const without = (roles: string[]) => { const w = worldOf('sam'); for (const p of w.data.people) if (roles.includes(p.role)) p.role = 'coworker'; return w }

  it('ask about family or a friend when nobody is a boss, a client or an investor', () => {
    const { data, now } = without(['boss', 'client', 'investor'])
    const starters = startersFor(data, now)
    expect(starters[0]).toMatchObject({ text: 'When should I call Mom?', sub: 'Find a time' })
    const u = understand(starters[0].text, contextOf(data, now))
    expect(u.intent).toBe('best-time')
    expect(u.people).toEqual(['mom'])
  })

  it('never put one person into two of the four, but the one of the first two', () => {
    for (const world of WORLDS) {
      const { data, now } = worldOf(world)
      const who = (text: string) => understand(text, contextOf(data, now)).people
      const [time, ready, people] = startersFor(data, now).map(s => who(s.text))
      for (const id of people) {
        expect(time, `${world}: the person of the third is not in the first`).not.toContain(id)
        expect(ready, `${world}: the person of the third is not in the second`).not.toContain(id)
      }
    }
    const { data, now } = without(['boss', 'client', 'investor'])
    const [time, ready, people] = startersFor(data, now).map(s => understand(s.text, contextOf(data, now)).people)
    expect(people.length).toBe(1)
    for (const id of people) expect([...time, ...ready]).not.toContain(id)
  })

  it('name the meeting, not its hour, when it is on another day', () => {
    const sunday = worldOf('sam')
    const next = (clock: string) => startersFor(sunday.data, at(clock)).map(s => plain(s.text)).find(t => /ready/.test(t))
    expect(next('2027-01-07T14:08:00-08:00')).toBe('Get me ready for my 3 pm')
    expect(next('2027-01-09T08:00:00-08:00')).toBe('Get me ready for my meeting with Alex')
    expect(next('2027-01-07T16:30:00-08:00')).toBe('Get me ready for my meeting with Minh')
  })

  it('ask about tomorrow once no good hour is left today, and not before', () => {
    const { data } = worldOf('sam')
    const first = (clock: string) => startersFor(data, at(clock))[0].text
    expect(first('2027-01-07T14:08:00-08:00')).toBe('When should I ask Dana for more budget?')
    expect(first('2027-01-07T16:30:00-08:00')).toBe('When should I ask Minh for more budget tomorrow?')
    expect(first('2027-01-07T23:40:00-08:00')).toBe('When should I ask Minh for more budget tomorrow?')
    expect(first('2027-01-09T08:00:00-08:00')).toBe('When should I ask Alex for more budget?')
  })

  it('ask about tomorrow, everywhere, when the waking hours are over', () => {
    const { data, zone } = worldOf('sam'), now = at('2027-01-07T23:40:00-08:00')
    for (const line of ['hello', 'What can you do', 'im so tired', 'I am so angry', 'Note: buy stamps', 'Will I win the lottery?', 'What do you know about me?', 'hmm', 'Who can see what I write?']) {
      const { reply } = ask(line, data, { now, zone, sentences: 6 })
      for (const next of reply.replies) expect(next, `after "${line}"`).not.toMatch(/\btoday\b/)
    }
    expect(startersFor(data, now).some(s => /\btoday\b/.test(s.text))).toBe(false)
    expect(examplesFor(data, now).flatMap(g => g.lines).some(l => /\btoday\b/.test(l))).toBe(false)
  })

  it('still ask about today while the waking hours last', () => {
    const { data, zone } = worldOf('sam'), now = at('2027-01-07T21:30:00-08:00')
    expect(ask('What can you do', data, { now, zone }).reply.replies).toEqual(expect.arrayContaining(['What is planned today?']))
  })
})

describe('the next questions under a meeting that was written down', () => {
  const lines = ['Coffee with Priya tomorrow', 'Lunch with Linh on Saturday', 'Call with Alex today at 3 pm', 'Call with Alex yesterday at 3 pm', 'Meeting with Priya tomorrow at 3 pm', 'Meeting with Tom tomorrow at 3 pm', 'Call with Alex tomorrow at 11 pm', 'Schedule a call with Alex', 'Dinner with Mom at 7 pm', 'Standup tomorrow']

  it.each(lines)('%s: up to three, none twice, each understood as the question it is', line => {
    const { data, now, zone } = worldOf('sam')
    const { reply, data: after } = ask(line, data, { now, zone, sentences: 4 })
    const chips = reply.replies.map(plain)
    expect(chips.length).toBeGreaterThan(0)
    expect(chips.length).toBeLessThanOrEqual(3)
    expect(new Set(chips).size).toBe(chips.length)
    for (const chip of chips) {
      const u = understand(chip, contextOf(after, now))
      expect(u.intent, `"${chip}" after "${line}"`).not.toBe('lost')
    }
  })

  it('an hour that is taken leads to the hour that is free, and a time that is over leads to tomorrow', () => {
    const { data, now, zone } = worldOf('sam')
    expect(plain(ask('Call with Alex today at 3 pm', data, { now, zone, sentences: 4 }).reply.replies[0])).toBe('Make it 3:30 pm')
    expect(ask('Call with Alex yesterday at 3 pm', data, { now, zone, sentences: 4 }).reply.replies[0]).toBe('Make it tomorrow')
  })

  it('"Make it 3 pm" under a chosen hour is a change of that meeting', () => {
    const { data, now, zone } = worldOf('sam')
    const { reply, data: after } = ask('Coffee with Priya tomorrow', data, { now, zone })
    const next = ask(reply.replies[0], after, { now, zone, sentences: 4 })
    expect(next.u.intent).toBe('change')
    expect(next.reply.cards.find(c => c.type === 'draft')).toMatchObject({ draft: { kind: 'meeting', title: 'Coffee with Priya' } })
  })
})
