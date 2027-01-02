// A table of typed meetings: which hour GURU chooses, what it says about an hour, what it offers beside it and where "Another time" leads.
// Every value is what GURU answers when it is asked for a good time with the same people. docs/leaf/ASK.md, section 6, "Writing down".
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { answer } from '../../../src/ask/answer'
import { contextOf, readLine } from '../../../src/ask/context'
import type { Reply } from '../../../src/ask/types'
import { understand } from '../../../src/ask/understand'
import { hhmm, isoDate } from '../../../src/engine/dates'
import { NOW, ZONE, inLosAngeles, sam, talked } from './check'
import { meantOf } from './talks'

beforeEach(() => inLosAngeles())
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

const [head, ...table] = readFileSync('tests/unit/ask/meetings.tsv', 'utf8').trim().split(/\r?\n/).map((row) => row.split('\t'))
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')
const stamp = (at: Date) => `${isoDate(at)} ${hhmm(at)}`

/** What GURU says about the hour. An hour that it chose and that is only ordinary gets no word: "-". */
const KINDS: [string, RegExp][] = [
  ['both', /That is a good hour for both of you\./],
  ['best', /That is your best (?:hour|time)/],
  ['good', /That is a good hour for you\./],
  ['even', /It is an ordinary hour/],
  ['slow', /That hour is slow for you/],
  ['taken', /You already have a meeting then/],
  ['over', /That time is over/],
  ['outside', /I only look at the hours you are up/],
]
const kindOf = (text: string) => KINDS.find(([, words]) => words.test(text))?.[0] ?? '-'
/** The better time that the answer names: good for both, good for the user, or only easier. */
const BETTER: [string, RegExp][] = [
  ['both', /From ([^.]+?) is good for both of you\./],
  ['yours', /Your best time (?:for it )?[^.]*?is from ([^.]+?)\./],
  ['yours', /From ([^.]+?) you are free, and/],
  ['easier', /It is easier from ([^.]+?)\./],
  ['easier', /From ([^.]+?) you are free\./],
]
function betterOf(text: string): string {
  for (const [kind, words] of BETTER) {
    const range = words.exec(text)?.[1]
    if (range) return `${kind} ${range}`
  }
  return '-'
}
function meetingOf(reply: Reply) {
  const card = reply.cards.find((one) => one.type === 'draft')
  if (card?.type !== 'draft' || card.draft.kind !== 'meeting') throw Error(`No draft of a meeting: ${reply.text}`)
  return card.draft
}
/** `steps` times "Another time", each asked after the answer before. */
function onward(line: string, first: Reply, steps: number): string {
  let data = talked(sam(), line, first)
  const found: string[] = []
  for (let i = 0; i < steps; i++) {
    const reply = answer(understand('Another time', contextOf(data, NOW)), data, NOW, ZONE)
    found.push(`${stamp(new Date(meetingOf(reply).start))} ${kindOf(plain(reply.text))}`)
    data = talked(data, 'Another time', reply)
  }
  return found.join(' | ') || '-'
}

describe('a typed meeting', () => {
  for (const row of table) {
    const [line, people, , , , , , , , then] = row
    it(line, () => {
      const data = sam(), ids = people.split(',').filter((who) => who !== '-' && !who.startsWith('?')), names = people.split(',').filter((who) => who.startsWith('?')).map((who) => who.slice(1))
      const meant = meantOf(['meeting', ...(ids.length ? [`people=${ids}`] : []), ...(names.length ? [`unknown=${names}`] : [])].join(' ') + ` text="${line}"`, data)
      const reply = answer(meant, data, NOW, ZONE), draft = meetingOf(reply), text = plain(reply.text), chips = reply.replies.map(plain)
      const better = betterOf(text), hour = chips.findIndex((chip) => /^Make it \d/.test(chip) && !/(?:hours?|minutes)$/.test(chip))
      const got = [
        line, [...draft.personIds, ...draft.names.map((name) => `?${name}`)].join(',') || '-', draft.title, stamp(new Date(draft.start)), String(draft.minutes),
        /^You gave no (?:day|hour)[^.]*\./.exec(text)?.[0] ?? '-', kindOf(text), better, chips[hour] ?? '-',
        onward(line, reply, then === '-' ? 0 : then.split(' | ').length),
      ]
      expect(Object.fromEntries(head.map((name, n) => [name, got[n]]))).toEqual(Object.fromEntries(head.map((name, n) => [name, row[n]])))
      if (better !== '-') expect(hour, 'the better time is the first next question').toBe(0)
      // The sheet "Add a meeting" reads the same line.
      const read = readLine(line, data, NOW)
      expect([stamp(read.start), read.minutes, [...read.attendeeIds].sort(), read.unknown]).toEqual([row[3], Number(row[4]), ids.sort(), names])
    })
  }
})
