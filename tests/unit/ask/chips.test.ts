// The first questions, the lines of the sheet "What else GURU can do" and the next questions under an answer: each one is understood as what it says.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { contextOf } from '../../../src/ask/context'
import { examplesFor, startersFor } from '../../../src/ask/starters'
import { WRITE_INTENTS, type Intent } from '../../../src/ask/types'
import { understand } from '../../../src/ask/understand'
import { questionFor } from '../../../src/ask/wording'
import { ask } from './ask'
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
          if (!GOES_ON.test(next)) expect(questionFor(u, after, now), `${world}: "${next}" after "${line}"`).toBe(next)
        }
      }
    })
})
