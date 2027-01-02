// Talk: what GURU says when the line is about danger or health, about how somebody feels, or about nothing it answers.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CHAT, DANGER, FEELING, HEALTH, LOST, NEAR, NOT_MINE, THANKS, UPSET, WORD } from '../../../src/content/talk'
import type { Understood } from '../../../src/ask/types'
import { answerTo, ask, cardLines, plain } from './ask'
import { inLosAngeles } from './check'
import { worldOf } from './talks'

vi.mock('../../../src/lib/device', async original => ({ ...(await original<typeof import('../../../src/lib/device')>()), deviceWord: () => 'phone' }))
beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

const meant = (intent: Understood['intent'], more: Partial<Understood> = {}): Understood => ({ intent, people: [], unknown: [], unsure: [], ...more })
const ZONES = { us: 'America/Los_Angeles', ca: 'America/Toronto', vn: 'Asia/Ho_Chi_Minh', elsewhere: 'Europe/Paris' } as const
const WORLDS = ['sam', 'no-birthday', 'no-time', 'no-people', 'new', 'kim', 'two-minhs', 'ai']

describe('danger and health', () => {
  // The text is the fixed one, letter by letter, in every country, every world, with a key and with a draft that is open.
  for (const [country, zone] of Object.entries(ZONES) as [keyof typeof ZONES, string][])
    for (const world of WORLDS)
      it(`say the fixed words in ${country}, in the world "${world}"`, () => {
        const { data: plainData, now } = worldOf(world)
        const withDraft = ask('Note: call the bank', plainData, { now, zone }).data
        for (const data of [plainData, withDraft]) {
          for (const topic of ['self', 'someone', 'hurt'] as const) {
            const reply = answerTo(meant('danger', { topic, text: 'made-up words' }), data, { now, zone, sentences: 6 })
            const advice = DANGER[topic][country]
            expect(reply.text).toBe(advice.text)
            expect(reply.cards.find(c => c.type === 'calls')).toEqual({ type: 'calls', items: advice.calls })
            expect(reply.replies, 'danger has no next questions').toEqual([])
            expect(cardLines(reply).some(line => /\b(?:day|hour|meeting)\b/i.test(line)), 'no reading beside it').toBe(false)
          }
          const reply = answerTo(meant('health', { text: 'made-up words' }), data, { now, zone, sentences: 6 })
          expect(reply.text).toBe(HEALTH[country].text)
          expect(reply.replies).toEqual([])
        }
      })

  it('offers to clear the conversation only when somebody is hit or threatened', () => {
    const rows = (topic: string) => cardLines(answerTo(meant('danger', { topic }), worldOf('sam').data, { sentences: 6 })).filter(line => line.includes('Clear this conversation'))
    expect(rows('hurt')).toEqual(['  Clear this conversation | Anyone who opens this phone can read this -> sheet ask-more'])
    expect(rows('self')).toEqual([])
  })

  it('stays the same after "why" and "another one"', () => {
    const first = ask("I don't want to live anymore", worldOf('sam').data, { sentences: 6 })
    for (const line of ['Why?', 'another one']) expect(ask(line, first.data, { sentences: 6 }).reply.text).toBe(first.reply.text)
  })
})

describe('what GURU does not answer', () => {
  it.each(Object.keys(NOT_MINE).filter(t => t !== 'mind'))('says %s in its own words, with a way on', topic => {
    const reply = answerTo(meant('not-mine', { topic }))
    expect(reply.text).toBe(NOT_MINE[topic as keyof typeof NOT_MINE])
    expect(reply.replies.length).toBeGreaterThan(0)
  })

  it('names the person when it is somebody it knows, and never says what they think', () => {
    const reply = answerTo(meant('not-mine', { topic: 'mind', people: ['alex'] }))
    expect(reply.text).toBe("I can't know what somebody else thinks or will do. I can tell you how Alex tends to take things, and when to ask.")
  })

  it.each(Object.keys(WORD))('asks what is meant by the word %s', topic => {
    const reply = answerTo(meant('word', { topic }))
    expect(reply.text).toBe(WORD[topic as keyof typeof WORD])
  })
})

describe('how somebody feels', () => {
  it('gives another wording the second time, and the first again after the last', () => {
    let turn = ask('im so tired'), said = [turn.reply.text]
    for (let i = 0; i < 2; i++) { turn = ask('im so tired', turn.data); said.push(turn.reply.text) }
    expect(said).toEqual([FEELING.tired[0], FEELING.tired[1], FEELING.tired[0]])
  })

  it('leads to a person only when one has been quiet for two weeks', () => {
    expect(ask('I feel alone these days').reply.text).toBe('That is hard. Write to someone who knows you. You and Linh last talked 35 days ago.')
    const busy = worldOf('sam').data
    for (const p of busy.people) p.lastContact = '2027-01-06'
    expect(ask('I feel alone these days', busy).reply.text).toBe(FEELING.lonely)
  })

  it('does not read a feeling it has no word for', () => {
    expect(answerTo(meant('feeling')).text).toBe(FEELING.other)
  })

  it('says "wait an hour" with nobody named and with the page of the person named', () => {
    expect(ask('I am so angry').reply.text).toBe('Wait an hour before you write back. Then say what happened, and what you need.')
    expect(answerTo(meant('feeling', { topic: 'angry', people: ['dana'] })).text).toBe('Wait an hour before you write back. Compare the two plans against the same deadline with Dana.')
  })
})

describe('small talk and lines that were not understood', () => {
  it('says hello with the next meeting of today, and "again" the second time', () => {
    const first = ask('hello'), second = ask('hello', first.data)
    expect(first.reply.text).toBe('Hello, Sam. You meet Dana at 3 today. What do you need?')
    expect(second.reply.text).toBe('Hello again, Sam. You meet Dana at 3 today. What do you need?')
  })

  it('says hello to somebody with no name and no meeting, and offers what works for them', () => {
    const { data } = worldOf('new')
    expect(ask('hello', data).reply.replies).toEqual(['How is today?', 'How do I add a person?', 'What else can you do?'])
  })

  it('goes through the wordings of "thanks", "upset" and "lost", one after the other', () => {
    for (const [line, texts] of [['thanks', THANKS], ['youre literally useless wtf kind of answer is that', UPSET], ['how do I cook rice', LOST]] as const) {
      let turn = ask(line)
      const said = [turn.reply.text]
      for (let i = 0; i < texts.length; i++) { turn = ask(line, turn.data); said.push(turn.reply.text) }
      expect(said, line).toEqual([...texts, texts[0]])
    }
    expect(ask('🫠').reply.text).toBe(CHAT)
  })

  it('offers its guesses when two of them are questions, and keeps the user\'s own line only in what would be written down', () => {
    const reply = answerTo(meant('lost', { people: ['dana'], text: 'that budget thing with dana', near: [{ intent: 'best-time', purpose: 'ask' }, { intent: 'person', situation: 'ask' }, { intent: 'note' }] }))
    expect(NEAR).toContain(reply.text)
    expect(reply.replies).toEqual(['When should I ask Dana?', 'How does Dana like to be asked?', 'Note on Dana: that budget thing with dana'])
  })

  it('never claims to be a person', () => {
    for (const text of [...THANKS, ...UPSET, ...LOST, CHAT, ...NEAR]) expect(plain(text)).not.toMatch(/\bI (?:feel|love|miss|remember)\b/)
  })
})

describe('hello names the best time that is left, when there is no meeting today', () => {
  const at = (clock: string) => plain(ask('hello', worldOf('sam').data, { now: new Date(clock), zone: 'America/Los_Angeles' }).reply.text)
  it('names it on a Saturday morning', () => {
    expect(at('2027-01-09T08:00:00-08:00')).toBe('Hello, Sam. Your best time today is from 3:30 to 4:30 pm. What do you need?')
  })
  it('names nothing when none is left, or when a meeting is today, or when the waking hours are over', () => {
    expect(at('2027-01-07T16:30:00-08:00')).toBe('Hello, Sam. What do you need?')
    expect(at('2027-01-07T23:40:00-08:00')).toBe('Hello, Sam. What do you need?')
    expect(at('2027-01-07T14:08:00-08:00')).toBe('Hello, Sam. You meet Dana at 3 today. What do you need?')
  })
  it('names nothing without a birthday', () => {
    expect(plain(ask('hello', worldOf('no-birthday').data, { now: new Date('2027-01-09T08:00:00-08:00'), zone: 'America/Los_Angeles' }).reply.text)).toBe('Hello, Sam. What do you need?')
  })
})

describe('every answer leads on, except thanks, danger and health', () => {
  it('gives a word with no next question of its own the usual ones, in the world "new" too', () => {
    const { data } = worldOf('new')
    for (const topic of ['love', 'money', 'work', 'health', 'home']) {
      const reply = answerTo(meant('word', { topic }), data)
      expect(reply.replies.length, topic).toBeGreaterThan(0)
    }
    expect(answerTo(meant('word', { topic: 'love' }), data).replies).toEqual(['How is today?', 'What is coming up?', 'What else can you do?'])
  })

  it('ends with nothing only for thanks, danger and health', () => {
    for (const [line, leads] of [['thanks', false], ['I don\'t want to live anymore', false], ['I can\'t breathe properly', false], ['hello', true], ['Will I win the lottery?', true], ['im so tired', true], ['asdf qwer', true]] as const)
      expect(ask(line, worldOf('new').data, { sentences: 6 }).reply.replies.length > 0, line).toBe(leads)
  })
})

describe('two people with the same first name', () => {
  it('are told apart where the answer names the one who was not heard from', () => {
    const { data } = worldOf('two-minhs')
    for (const p of data.people) p.lastContact = p.id === 'minh-pham' ? '2026-10-01T08:00:00.000Z' : '2027-01-05T08:00:00.000Z'
    for (const topic of ['lonely', 'bored']) {
      const text = answerTo(meant('feeling', { topic }), data).text
      expect(text, topic).toMatch(/Minh P/)
      expect(text, topic).not.toMatch(/Minh\b(?! P)/)
    }
  })
})
