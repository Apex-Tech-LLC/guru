// Every next question has one wording (src/ask/wording.ts), and `understand` reads it back as the same meaning.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { whoIsMeant } from '../../../src/ask/answers/who'
import { contextOf, topicOf } from '../../../src/ask/context'
import type { Span, Understood } from '../../../src/ask/types'
import { understand } from '../../../src/ask/understand'
import { guessedQuestions, nextQuestions, purposeWords, questionFor, type Question } from '../../../src/ask/wording'
import type { AppData } from '../../../src/types'
import { NOW, checkReply, inLosAngeles, sam, talked } from './check'
import { rows, type Row } from './rows'
import { meantOf, readTalks, worldOf } from './talks'

beforeEach(() => inLosAngeles())
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

const ids = (row: Row) => row.people.split(',').filter((id) => /^[a-z]/.test(id))
/** The weeks of the tables run from Monday, the ones of the app from Sunday here. */
const WEEKS: Record<string, string> = {
  '2027-01-04..2027-01-10': '2027-01-03..2027-01-09',
  '2027-01-11..2027-01-17': '2027-01-10..2027-01-16',
}
function spanOf(cell: string): Span | undefined {
  const [, from, to = from, at, part] =
    /^(\d{4}-\d\d-\d\d)(?:\.\.(\d{4}-\d\d-\d\d))?(?:T(\d\d:\d\d))?(?: (\w+))?$/.exec(WEEKS[cell] ?? cell) ?? []
  if (!from) return undefined
  const kind =
    from === to
      ? 'day'
      : cell in WEEKS
        ? 'week'
        : to.endsWith('12-31') && from.endsWith('01-01')
          ? 'year'
          : from.endsWith('-01')
            ? 'month'
            : 'weekend'
  return { kind, from, to, ...(at ? { at } : {}), ...(part ? { part: part as Span['part'] } : {}) }
}
/** The cells of a row as a meaning. Words in brackets stand for a free cell. */
function meaning(row: Row): Question {
  const more = Object.fromEntries(
    row.more === '-' ? [] : row.more.split(';').map((pair) => pair.trim().split('=') as [string, string]),
  )
  const one = (cell: string) => (cell === '-' || cell === '*' ? undefined : cell.split(' || ')[0])
  return {
    intent: row.intent as Question['intent'],
    people: ids(row),
    when: spanOf(row.when),
    purpose: one(row.purpose) as Understood['purpose'],
    text: one(row.text),
    ...more,
    ...(more.minutes ? { minutes: Number(more.minutes) } : {}),
    ...(more.next ? { next: true as const } : {}),
  } as Question
}

/** Times hold no-break spaces. */
const plain = (words: string | null) => words?.replace(/\u00a0/g, ' ') ?? null

describe('one wording for each next question', () => {
  // The last nine rows are the first questions of the screen and of the sheet "What else GURU can do", which are written by hand.
  const chips = rows('ask-chips').slice(0, -9)
  for (const row of chips)
    it(`${row.question} [${row.after}]`, () => {
      const data = sam(),
        q = meaning(row)
      // What the table leaves open: these two are about what an answer recommends for one person.
      if (row.question === 'When should I write to Linh?') q.text = 'write to Linh'
      if (row.question === 'When should I talk to Dana?') delete q.purpose
      if (q.people?.length && q.purpose === 'together' && q.intent === 'good-time') delete q.text
      expect([plain(questionFor(q, data, NOW)), plain(questionFor({ ...q, again: true }, data, NOW))]).toContain(row.question)
    })

  it('makes every next question of the talk files', () => {
    const errors: string[] = []
    for (const talk of readTalks()) {
      const world = worldOf(talk.world)
      let data: AppData = world.data
      for (const turn of talk.turns) {
        data = talked(data, turn.question, {
          text: turn.text,
          cards: [],
          replies: turn.replies,
          topic: meantOf(turn.meant, data),
        })
        for (const chip of turn.replies) {
          // After "Which one do you mean?" and "Who do you mean?" the names stand alone.
          if (data.people.some((p) => p.name === chip || p.name.split(' ')[0] === chip)) continue
          const u = understand(chip, contextOf(data, world.now)),
            words = (q: Question) => plain(questionFor(q, data, world.now)),
            // "Make it tomorrow" is read with the hour of the draft, which the chip does not name.
            dayOnly = { ...u, when: u.when && { ...u.when, at: undefined } }
          if (words(u) !== chip && words({ ...u, again: true }) !== chip && !(u.intent === 'change' && words(dayOnly) === chip))
            errors.push(`${talk.file}:${turn.line} "${chip}" -> ${u.intent}: "${words(u)}", "${words({ ...u, again: true })}"`)
        }
      }
    }
    expect([...new Set(errors)], errors.join('\n')).toEqual([])
  })
})

const day = (from: string, more: Partial<Span> = {}): Span => ({ kind: 'day', from, to: from, ...more })
const asked = (more: Partial<Understood> & { intent: Understood['intent'] }): Understood => ({
  people: [],
  unknown: [],
  unsure: [],
  ...more,
})

describe('questions that stand alone', () => {
  const cases: [string | null, Question][] = [
    ['How was yesterday?', { intent: 'day', when: day('2027-01-06') }],
    ['Is 4 pm tomorrow a good time?', { intent: 'day', when: day('2027-01-08', { at: '16:00' }) }],
    ['How is the morning of 17 January?', { intent: 'day', when: day('2027-01-17', { part: 'morning' }) }],
    ['What is my worst day next week?', { intent: 'day', pick: 'worst', when: { kind: 'week', from: '2027-01-10', to: '2027-01-16' } }],
    ['When is a good time to sign?', { intent: 'best-time', purpose: 'sign' }],
    ['When is a good time for a long walk tomorrow?', { intent: 'best-time', text: 'a long walk', when: day('2027-01-08') }],
    ['When should I bring the papers?', { intent: 'best-time', text: 'bring the papers' }],
    ['When should I have the hard talk with Priya on Monday?', { intent: 'best-time', purpose: 'hard-talk', people: ['priya'], when: day('2027-01-11') }],
    ['Which day in February is best to see Linh?', { intent: 'best-time', unit: 'day', purpose: 'together', people: ['linh'], when: { kind: 'month', from: '2027-02-01', to: '2027-02-28' } }],
    ['When is my worst hour tomorrow?', { intent: 'best-time', pick: 'worst', when: day('2027-01-08') }],
    ['Is 4 pm on Monday a good time to sign?', { intent: 'good-time', purpose: 'sign', when: day('2027-01-11', { at: '16:00' }) }],
    ['Is Sunday a good day to talk to Dana?', { intent: 'good-time', people: ['dana'], when: day('2027-01-10') }],
    ['Which day next week is best to launch?', { intent: 'good-time', purpose: 'launch', when: { kind: 'week', from: '2027-01-10', to: '2027-01-16' } }],
    ['How is Sunday?', { intent: 'good-time', when: day('2027-01-10') }],
    ['What did I have yesterday?', { intent: 'agenda', when: day('2027-01-06') }],
    ['What do I have this week?', { intent: 'agenda', when: { kind: 'week', from: '2027-01-03', to: '2027-01-09' } }],
    ['What is 2028 about?', { intent: 'year', when: { kind: 'year', from: '2028-01-01', to: '2028-12-31' } }],
    ['What is 5 March 1988 in the lunar calendar?', { intent: 'when-is', when: day('1988-03-05') }],
    ['Get me ready for my 4 pm tomorrow', { intent: 'prep', when: day('2027-01-08', { at: '16:00' }) }],
    ['How do Minh and Priya get on?', { intent: 'match', people: ['minh', 'priya'] }],
    ['How was last week?', { intent: 'back', when: { kind: 'week', from: '2026-12-27', to: '2027-01-02' } }],
    ['Say that I will be late', { intent: 'say', message: 'late' }],
    ['How do I delete everything?', { intent: 'help', topic: 'delete' }],
    ['Make it 3:30 pm', { intent: 'change', of: 'meeting', when: day('2027-01-08', { at: '15:30' }) }],
    ['Make it tomorrow', { intent: 'change', of: 'meeting', when: day('2027-01-08') }],
    ['Make it Monday', { intent: 'change', of: 'meeting', when: day('2027-01-11') }],
    // Not offered: what is over, what has no short words, and what GURU does not answer.
    [null, { intent: 'free', when: day('2027-01-06') }],
    [null, { intent: 'day', when: { kind: 'days', from: '2027-01-11', to: '2027-01-17' } }],
    [null, { intent: 'person' }],
    [null, { intent: 'year', topic: 'choice' }],
    [null, { intent: 'known', text: 'the long story about the keys and the neighbour upstairs' }],
    [null, { intent: 'danger', topic: 'self' }],
    [null, { intent: 'not-mine', topic: 'law' }],
  ]
  for (const [words, q] of cases)
    it(words ?? `nothing for ${q.intent}`, () => {
      expect(plain(questionFor(q, sam(), NOW))).toBe(words)
    })

  it('offers only what this user can get an answer to', () => {
    const words = (q: Question, change: (data: AppData) => void) => plain(questionFor(q, sam(change), NOW))
    const unborn = (data: AppData) => void delete data.profile.birth,
      alone = (data: AppData) => void (data.people = []),
      western = (data: AppData) => void (data.settings.lunar = false)
    const week = { kind: 'week', from: '2027-01-10', to: '2027-01-16' } as const
    for (const q of [
      { intent: 'best-time', people: ['dana'] },
      { intent: 'good-time', purpose: 'sign', when: day('2027-01-11') },
      { intent: 'day', when: day('2027-01-08', { at: '16:00' }) },
      { intent: 'day', pick: 'worst', when: week },
      { intent: 'match', people: ['dana'] },
      { intent: 'birthday', what: 'mine' },
      { intent: 'year' },
      { intent: 'life' },
      { intent: 'worked' },
      { intent: 'charts' },
    ] satisfies Question[]) {
      expect(words(q, () => {}), q.intent).not.toBeNull()
      expect(words(q, unborn), q.intent).toBeNull()
    }
    expect(words({ intent: 'day' }, unborn)).toBe('How is today?')
    expect(words({ intent: 'match', people: ['minh', 'priya'] }, unborn)).toBe('How do Minh and Priya get on?')
    for (const q of [{ intent: 'reach' }, { intent: 'birthday' }] satisfies Question[]) {
      expect(words(q, unborn), q.intent).not.toBeNull()
      expect(words(q, alone), q.intent).toBeNull()
    }
    for (const q of [{ intent: 'when-is', topic: 'tet' }, { intent: 'when-is', topic: 'mid-autumn' }, { intent: 'when-is', when: day('2027-01-07') }] satisfies Question[]) {
      expect(words(q, () => {}), q.topic).not.toBeNull()
      expect(words(q, western), q.topic).toBeNull()
    }
    expect(words({ intent: 'when-is', topic: 'full-moon' }, western)).toBe('When is the next full moon?')
    expect(words({ intent: 'when-is', text: 'the anniversary' }, western)).toBe('When is the anniversary?')
  })

  it('calls people by their first name, and by the whole one when two share it', () => {
    const { data } = worldOf('two-minhs')
    expect(questionFor({ intent: 'person', people: ['minh'], situation: 'thanks' }, data, NOW)).toBe('How do I thank Minh Tran?')
    expect(questionFor({ intent: 'person', people: ['dana'], situation: 'thanks' }, data, NOW)).toBe('How do I thank Dana?')
    expect(questionFor({ intent: 'person', people: ['gone'], situation: 'thanks' }, data, NOW)).toBeNull()
  })

  it('names purposes the way an answer says them', () => {
    expect(purposeWords('ask', 'Linh')).toBe('to ask Linh')
    expect(purposeWords('hard-talk', 'Priya')).toBe('for a hard talk with Priya')
    expect(purposeWords('together', 'Mom')).toBe('with Mom')
    expect(purposeWords('together')).toBe('for time together')
    expect(purposeWords('sign')).toBe('to sign')
  })
})

describe('the next questions of an answer', () => {
  const today = day('2027-01-07'),
    tomorrow = day('2027-01-08')
  it('offers at most three, none twice, and never the question that was just asked', () => {
    const data = sam()
    expect(
      nextQuestions(
        [{ intent: 'why' }, { intent: 'day' }, { intent: 'day', when: today, again: true }, { intent: 'day', when: tomorrow }, 'How is tomorrow?', false, null, { intent: 'reach' }, { intent: 'birthday' }],
        asked({ intent: 'day', when: today }),
        data,
        NOW,
      ),
    ).toEqual(['Why?', 'How is tomorrow?', 'Who should I write to?'])
  })
  it('may go on with "another one"', () => {
    const other: Question = { intent: 'other', of: 'best-time' }
    expect(nextQuestions([other, other, { intent: 'day' }], asked({ intent: 'other', of: 'best-time' }), sam(), NOW)).toEqual(['Another time', 'How is today?'])
  })
})

describe('a line that was not understood', () => {
  const lost = (text: string, near: Understood['near'], more: Partial<Understood> = {}) => asked({ intent: 'lost', text, near, ...more })
  it('offers what it may have meant', () => {
    const u = lost('dana and the whole budget thing??', [{ intent: 'best-time', purpose: 'ask' }, { intent: 'person', situation: 'ask' }, { intent: 'note' }], { people: ['dana'] })
    expect(guessedQuestions(u, sam(), NOW)).toEqual(['When should I ask Dana?', 'How does Dana like to be asked?', 'Note on Dana: dana and the whole budget thing'])
  })
  it('leaves out what GURU cannot offer', () => {
    expect(guessedQuestions(lost('hmm the lawyer', [{ intent: 'not-mine', topic: 'law' }, { intent: 'person' }, { intent: 'meeting' }]), sam(), NOW)).toEqual(['Put in my calendar: hmm the lawyer'])
    expect(guessedQuestions(lost('zzz', undefined), sam(), NOW)).toEqual([])
  })
  it('keeps its guesses in the stored topic, and only good ones', () => {
    const near = [{ intent: 'best-time', purpose: 'ask' }, { intent: 'nonsense' }, { intent: 'say', message: 'late', purpose: 'bake' }, { intent: 'day' }, { intent: 'reach' }]
    const topic = { ...lost('x', undefined), near } as unknown as Understood
    expect(topicOf({ id: 'm', at: '', from: 'guru', text: '', topic })?.near).toEqual([{ intent: 'best-time', purpose: 'ask' }, { intent: 'say', message: 'late' }, { intent: 'day' }])
  })
})

describe('who is meant', () => {
  const words = (u: Understood, data: AppData, needed?: number) => {
    const reply = whoIsMeant(u, data, NOW, needed)
    if (reply) checkReply(reply, data, NOW)
    return reply && [reply.text, ...reply.replies]
  }
  it('asks when a name belongs to two people, and not when one of them is gone', () => {
    const { data } = worldOf('two-minhs'),
      u = asked({ intent: 'person', unsure: [{ name: 'Minh', ids: ['minh', 'minh-pham'] }] })
    expect(words(u, data)).toEqual(['Two people here are called Minh. Which one do you mean?', 'Minh Tran', 'Minh Pham'])
    expect(words(u, sam())).toBeNull()
  })
  it('asks who is meant, and offers to add a name it does not know', () => {
    expect(words(asked({ intent: 'person' }), sam(), 1)).toEqual(['Who do you mean?', 'Mom', 'Priya', 'Dana'])
    expect(words(asked({ intent: 'person', unknown: ['Tom'] }), sam(), 1)).toEqual(['I do not know anyone called Tom.', 'Who should I write to?', 'Whose birthday is next?', 'What do you know about me?'])
    expect(whoIsMeant(asked({ intent: 'person', unknown: ['Tom'] }), sam(), NOW, 1)?.cards).toEqual([{ type: 'rows', items: [{ icon: 'people', title: 'Add Tom', to: { sheet: 'person', values: { name: 'Tom' } } }] }])
    expect(words(asked({ intent: 'person' }), worldOf('no-people').data, 1)).toEqual(['Nobody has been added yet.', 'How is today?', 'When is my best hour today?', 'What else can you do?'])
  })
  it('says nothing when it is clear', () => {
    expect(words(asked({ intent: 'person', people: ['dana'] }), sam(), 1)).toBeNull()
    expect(words(asked({ intent: 'best-time', unknown: ['Tom'] }), sam())).toBeNull()
  })
})
