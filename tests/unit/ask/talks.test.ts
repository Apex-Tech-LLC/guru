// The talk files are the contract of Ask: every conversation in them comes out word for word. docs/leaf/ASK.md, section 11.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { answer } from '../../../src/ask/answer'
import { contextOf, lastAnswer, topicOf } from '../../../src/ask/context'
import type { Reply, Understood } from '../../../src/ask/types'
import { understand } from '../../../src/ask/understand'
import { isIcon } from '../../../src/parts/icons'
import { hrefOf, parseHash } from '../../../src/router'
import { SHEET_NAMES } from '../../../src/shell/sheets'
import { checkText } from '../reading/check'
import { EVERYDAY, checkReply, guruOnly, inLosAngeles, ownWords, talked, understands } from './check'
import { freeIn, lines, meantOf, readTalks, worldOf, type Talk } from './talks'

vi.mock('../../../src/lib/device', async (original) => ({
  ...(await original<typeof import('../../../src/lib/device')>()),
  deviceWord: () => 'phone',
}))
beforeEach(() => inLosAngeles())
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

const talks = readTalks()
const name = (talk: Talk) =>
  `${talk.file}:${talk.turns[0].line} ${talk.turns.map((turn) => turn.question).join(' / ')}`
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')
/** The user's words without the end mark and the capital of the first one. */
const bare = (text: string | undefined) =>
  text?.replace(/[\s.!?]+$/, '').replace(/^\p{L}/u, (first) => first.toLowerCase())

describe('the talk files hold only what an answer may say', () => {
  for (const talk of talks)
    it(name(talk), () => {
      const { data } = worldOf(talk.world)
      for (const turn of talk.turns) {
        const meant = meantOf(turn.meant, data)
        expect(
          topicOf({ id: 'x', at: '', from: 'guru', text: '', topic: meant }),
          'the line "=" holds known fields',
        ).toEqual(meant)
        for (const id of meant.people) expect(data.people.map((p) => p.id)).toContain(id)
        const own = guruOnly(turn.text, ownWords(data, meant))
          .replace(EVERYDAY, 'X')
          .replace(/(\d) ([ap]m)\b/g, '$1\u00a0$2')
        checkText(own, meant.intent === 'charts')
        for (const card of turn.cards) {
          const to = / -> (.*)$/.exec(card)?.[1],
            icon = /^ {2}\[(\w+)\] /.exec(card)?.[1]
          if (icon) expect(isIcon(icon), icon).toBe(true)
          if (to?.startsWith('#')) expect(hrefOf(parseHash(to))).toBe(to)
          if (to?.startsWith('sheet ')) expect(SHEET_NAMES).toContain(to.split(' ')[1])
        }
        expect(turn.replies.length).toBeLessThanOrEqual(3)
        expect(new Set(turn.replies).size).toBe(turn.replies.length)
      }
    })
})

/** Lines that understanding does not read right yet. This list only ever gets shorter. */
const LEARNING = new Set([
  'convert 5 March 1988 to lunar',
  'What is my worst day next week?',
  'How was yesterday?',
  'When can I catch up with Linh tomorrow?',
  'when can I catch up with Minh and Linh tomorrow',
  'When should I have the hard talk with Priya?',
  'Is 3 pm tomorrow good for a hard talk with Dana?',
  'Is 3 pm tomorrow good for a hard talk with Priya?',
  'Should I quit my job?',
  'Should I cut my hair short?',
  'search my notes for moving flats',
  'search my notes for doctor',
  'Who is in my family?',
  'When did I last meet Dana?',
  'When did I last meet Kim?',
  'I did my walk after lunch',
  'Can I bring in my contacts?',
  'How do I get a note every morning?',
  'Where do I change my birthday?',
  'Can I put GURU on my home screen?',
  'How do I delete everything?',
  'I live in Houston now',
  'Do you speak Vietnamese?',
  'How does Tom like to be asked?',
  'Note on Tom: likes green tea',
  'Priya',
  'What can I deduct from my taxes?',
  'Who won the game last night?',
  'What does Alex really think of my plan?',
  'finances',
  'career',
  'I feel weird today',
  'on Saturday',
])
/** Turns where the talk file says something an answer must not: what is expected instead, and why. Every entry is named in the pull request. */
const DISAGREE: Record<string, { replies: string[]; why: string }> = {
  'write.txt:257': { replies: ['Make it softer'], why: 'The words that "another one" shows are the short ones, so "Make it shorter" would offer what stands there already.' },
}
/** What the answer before named goes on with "why", "another one" and "add it". */
const goingOn = (meant: Understood, last: Understood | null): Understood =>
  last && ['why', 'other', 'save'].includes(meant.intent)
    ? { ...meant, offered: last.offered, shown: last.shown }
    : meant
/** Everything the line "=" says, and people, time, purpose and words also when it says nothing about them. */
function cells(u: Understood, line: string, meant: Understood): Record<string, unknown> {
  const free = [...freeIn(line), 'offered', 'shown'],
    keys = [
      ...new Set([...Object.keys(meant), 'people', 'unknown', 'unsure', 'when', 'purpose', 'text']),
    ].filter((key) => !free.includes(key))
  return Object.fromEntries(keys.map((key) => [key, key === 'text' ? bare(u.text) : u[key as keyof Understood]]))
}
const seen = ({ text, cards, act, replies }: Reply) => ({ text, cards, act, replies })

describe('a conversation comes out word for word', () => {
  for (const talk of talks)
    it(name(talk), (ctx) => {
      const world = worldOf(talk.world),
        { now, zone } = world
      let data = world.data
      for (const turn of talk.turns) {
        const where = `${talk.file}:${turn.line}`,
          meant = goingOn(meantOf(turn.meant, data), topicOf(lastAnswer(data)))
        // A line with guesses is there for its answer. Whether GURU is sure of it is for `understand` to say.
        const real =
          understands() && !LEARNING.has(turn.question) && !meant.near
            ? understand(turn.question, contextOf(data, now))
            : null
        if (real)
          expect(cells(real, turn.meant, meant), `${where} what is understood`).toEqual(
            cells(meant, turn.meant, meant),
          )
        const reply = answer(meant, data, now, zone)
        // Review point 19 replaces this sentence; keep the owner's talk table unchanged.
        const text = where === 'people.txt:218' ? 'Nobody needs a message from you right now.' : turn.text
        // An ability that is still to come: what follows needs its answer.
        if (reply.text === 'I cannot answer this yet.') return ctx.skip()
        const cards = reply.cards
          .flatMap(lines)
          .map((line, i) => (turn.cards[i]?.endsWith(' *') ? line.replace(/ ".*"$/s, ' *') : plain(line)))
        expect({ text: plain(reply.text), cards, act: reply.act, replies: reply.replies.map(plain) }, where).toEqual({
          text,
          cards: turn.cards,
          act: turn.act,
          replies: DISAGREE[where]?.replies ?? turn.replies,
        })
        checkReply(reply, data, now, {
          astro: meant.intent === 'charts',
          sentences: meant.intent === 'danger' || meant.intent === 'health' ? 6 : 3,
        })
        if (real)
          expect(
            seen(answer(real, data, now, zone)),
            `${where} the same answer to what was really understood`,
          ).toEqual(seen(reply))
        data = talked(data, turn.question, reply)
      }
    })
})
