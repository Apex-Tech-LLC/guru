// Writing down: what each draft holds, what is said beside it, and that every draft can really be saved.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { changed, goalTitle } from '../../../src/ask/answers/drafts'
import { WRITE } from '../../../src/content/say'
import type { Understood } from '../../../src/ask/types'
import type { Draft } from '../../../src/types'
import { MemoryStorage } from '../data/helpers'
import { answerTo, ask, cardLines, plain } from './ask'
import { NOW, inLosAngeles, sam, talked } from './check'

vi.mock('../../../src/lib/device', async original => ({ ...(await original<typeof import('../../../src/lib/device')>()), deviceWord: () => 'phone' }))
beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals() })

const draftOf = (line: string, data = sam()): Draft => {
  const card = ask(line, data).reply.cards.find(c => c.type === 'draft')
  if (card?.type !== 'draft') throw Error(`"${line}" made no draft`)
  return card.draft
}

describe('a reminder', () => {
  // The day that a longer time gives: its Monday for a week, its first day for a weekend or a month, tomorrow for one that runs already.
  it.each([
    ['Remind me to file the form next week', '2027-01-11', 'You will see it on Monday when you open GURU.'],
    ['Remind me to file the form this weekend', '2027-01-09', 'You will see it on Saturday when you open GURU.'],
    ['Remind me to file the form next month', '2027-02-01', 'You will see it on Monday, 1 February when you open GURU.'],
    ['Remind me to file the form this week', '2027-01-08', 'You will see it tomorrow when you open GURU.'],
    ['Remind me to file the form in January', '2027-01-08', 'You will see it tomorrow when you open GURU.'],
    ['Remind me to file the form today', '2027-01-07', 'You will see it on Today.'],
  ])('%s', (line, due, text) => {
    const { reply } = ask(line)
    expect(reply.cards).toEqual([{ type: 'draft', state: 'open', draft: { kind: 'follow-up', text: 'File the form', due } }])
    expect(reply.text).toBe(text)
  })

  it('has no day when the day is over, and says so', () => {
    const { reply } = ask('Remind me to file the form yesterday')
    expect(reply.text).toBe('That day is over, so it has no day yet. Say one, and it comes up on Today.')
    expect(reply.cards).toEqual([{ type: 'draft', state: 'open', draft: { kind: 'follow-up', text: 'File the form' } }])
  })

  it('never says that it rings', () => {
    const text = ask('Remind me to call the bank tomorrow at 10').reply.text
    expect(text).toContain('I cannot ring at 10')
    expect(text).not.toMatch(/\b(?:I will|GURU will) ring\b/)
  })
})

describe('a note', () => {
  it('keeps the words as they were typed, with a capital first letter', () => {
    expect(draftOf('note: the spare key is with the neighbour')).toEqual({ kind: 'note', text: 'The spare key is with the neighbour' })
  })

  it('comes back on a day in the future, and only then', () => {
    expect(draftOf('Note on Dana: send the deck on 28 January')).toMatchObject({ kind: 'note', personId: 'dana', again: { date: '2027-01-28', on: true } })
    expect(draftOf('Note: ask for the key on Monday')).toMatchObject({ again: { date: '2027-01-11', on: true } })
    expect(draftOf('Note on Dana: the deck was sent today')).not.toHaveProperty('again')
  })

  it('puts the name of somebody unknown in front, so that the note says whom it is about', () => {
    // `understand` does not read this line right yet (talks.test.ts lists it), so the answer gets what the line means.
    const reply = answerTo({ intent: 'note', people: [], unknown: ['Tom'], unsure: [], text: 'likes green tea' })
    expect(reply.cards.flatMap(c => c.type === 'draft' ? [c.draft] : [])).toEqual([{ kind: 'note', text: 'Tom: likes green tea' }])
    expect(cardLines(reply)).toContain('  [people] Add Tom -> sheet person name=Tom')
    expect(ask('Note: call Tom').reply.cards.find(c => c.type === 'draft')).toMatchObject({ draft: { text: 'Call Tom' } })
  })
})

describe('a goal', () => {
  it('is called what is left without the words of how often', () => {
    expect(draftOf('I want to run 3 times a week')).toEqual({ kind: 'goal', horizon: 'week', title: 'Run', perWeek: 3 })
    expect(ask('I want to run 3 times a week').reply.text).toBe('It goes to your goals for the week. Tick it each time you do it.')
  })

  it('without a time is one for the week, and with one it goes there', () => {
    expect(draftOf('I want to learn to draw')).toEqual({ kind: 'goal', horizon: 'week', title: 'Learn to draw' })
    expect(draftOf('I want to read one book a month')).toMatchObject({ horizon: 'month', title: 'Read one book a month' })
  })

  it('says that a horizon is full instead of offering what cannot be saved', () => {
    const data = sam(d => { d.goals = d.goals.filter(g => g.horizon !== 'month'); for (const title of ['A', 'B', 'C']) d.goals.push({ id: `m-${title}`, horizon: 'month', title, status: 'active', createdAt: NOW.toISOString() }) })
    const { reply } = ask('I want to read one book a month', data)
    expect(reply.cards.some(c => c.type === 'draft'), 'no draft for a goal that cannot be saved').toBe(false)
    expect(reply.text).toMatch(/^Three goals/)
  })
})

describe('a date and a birthday', () => {
  it('says when the next one is, in the calendar it was given in', () => {
    expect(ask("Grandpa's giỗ is 10/12 lunar").reply.text).toBe('The next one is on Sunday, 17 January. That is 10 days from today.')
    expect(ask('our anniversary is June 12').reply.text).toBe('The next one is on Saturday, 12 June. That is 156 days from today.')
  })

  it('keeps a birthday that is there, and changes it only with "Save"', () => {
    const { reply } = ask("Mom's birthday is May 3")
    expect(reply.text).toBe('I have 2 May for Mom. Save this to change it.')
    expect(cardLines(reply)).toEqual(['draft birthday mom 5-3'])
    expect(ask("Mom's birthday is May 2").reply.cards.some(c => c.type === 'draft'), 'the same day is nothing to save').toBe(false)
  })

  it('takes the year of birth only when the line has one', () => {
    expect(draftOf("Mom's birthday is May 3 1962")).toEqual({ kind: 'birthday', personId: 'mom', month: 5, day: 3, year: 1962 })
    expect(draftOf("Mom's birthday is May 3")).toEqual({ kind: 'birthday', personId: 'mom', month: 5, day: 3 })
  })
})

describe('save, drop and change', () => {
  it('act on the draft that is open, and say so', () => {
    const made = ask('Note: call the bank')
    const saved = ask('Save it', made.data)
    expect([saved.reply.act, saved.reply.text]).toEqual(['save-draft', 'Saved.'])
    const dropped = ask('cancel that', made.data)
    expect([dropped.reply.act, dropped.reply.text]).toEqual(['drop-draft', 'Not saved.'])
  })

  it('say that there is nothing to do when no draft is open, and claim nothing', () => {
    const save = ask('Save it'), drop = ask('cancel that')
    for (const { reply } of [save, drop]) expect(reply.act).toBeUndefined()
    expect(plain(save.reply.text)).toBe('There is nothing open to save.')
    expect(plain(drop.reply.text)).toBe('There is nothing open to cancel.')
  })

  it('change the draft that is open to the day that was said, and keep the user\'s words', () => {
    const made = ask('Remind me to file the form next week')
    const changed = ask('make it Friday', made.data)
    expect(changed.reply.act).toBe('replace-draft')
    expect(changed.reply.cards).toEqual([{ type: 'draft', state: 'open', draft: { kind: 'follow-up', text: 'File the form', due: '2027-01-08' } }])
  })
})

describe('words to send', () => {
  const first = (line: string, data = sam()) => ask(line, data)
  const words = (r: ReturnType<typeof ask>) => { const c = r.reply.cards.find(x => x.type === 'words'); return c?.type === 'words' ? c.text : '' }

  it('come in three wordings that differ, and "another one" goes through them before it says that they are all shown', () => {
    let turn = first('Tell Dana I will be late'), seen = [words(turn)]
    const tones = [first('Make it softer', turn.data), first('Make it shorter', turn.data)].map(words)
    expect(new Set([...seen, ...tones]).size).toBe(3)
    for (let i = 0; i < 2; i++) { turn = ask('another one', turn.data); seen.push(words(turn)) }
    expect(new Set(seen).size, 'three different wordings').toBe(3)
    turn = ask('another one', turn.data)
    expect(turn.reply.text).toBe('Those are all the words I have. You can change them before they go out.')
    expect(words(turn)).toBe(seen[0])
  })

  it('never carry what the user wrote down about that person', () => {
    const data = sam()
    for (const line of ['Tell Dana I will be late', 'Help me say no to Priya', 'Write a birthday message for Mom', 'Tell Linh I need another day']) {
      const text = words(ask(line, data))
      for (const note of [...data.notes, ...data.people.flatMap(p => [...p.notes, ...p.followUps])]) expect(text).not.toContain(note.text)
    }
  })

  it('drop the name when there is none, and keep a capital letter', () => {
    const text = words(first('Help me say no'))
    expect(text).toBe("Thank you for asking. I can't this time.")
    expect(text).not.toMatch(/\{|,\s*\./)
  })
})

describe('rating a day', () => {
  it('asks for a day that is over, and says "ahead" for one that is not', () => {
    expect(ask('yesterday was great').reply.text).toBe('Good to hear. You said that it matched, and you can change that here.')
    expect(ask('tomorrow was great').reply.text).toBe('That day is still ahead. Tell me when it is over.')
  })

  it('needs a birthday to compare with, so it only says thank you', () => {
    const data = sam(d => { delete d.profile.birth })
    const { reply } = ask('today was great', data)
    expect(reply.cards).toEqual([])
  })
})

describe('every draft can be saved', () => {

  it('through the same action as "Save", and is there afterwards', async () => {
    vi.resetModules()
    vi.stubGlobal('localStorage', new MemoryStorage())
    const store = await import('../../../src/state/store'), a = await import('../../../src/state/actions')
    const world = sam()
    expect(store.replaceData(world).ok).toBe(true)
    const saved = <T,>(result: { ok: boolean; value?: T }): T => { if (!result.ok) throw Error('not saved'); return result.value as T }
    const drafts = [
      'note: the spare key is with the neighbour', 'Note on Dana: send the deck on 28 January', 'Remind me to call the bank tomorrow at 10', 'Remind me to send Dana the revised dates tomorrow',
      'I want to run 3 times a week', 'I want to read one book a month', 'our anniversary is June 12', "Grandpa's giỗ is 10/12 lunar", "Mom's birthday is May 3 1962", "Linh's birthday is 3/15", 'Coffee with Priya tomorrow', 'Lunch with Linh on Saturday',
    ].map(line => draftOf(line, world))
    expect(drafts.map(d => d.kind)).toEqual(['note', 'note', 'follow-up', 'follow-up', 'goal', 'goal', 'date', 'date', 'birthday', 'birthday', 'meeting', 'meeting'])
    for (const draft of drafts) {
      const data = () => store.getData()
      switch (draft.kind) {
        case 'note': {
          const id = saved(a.addNote(draft.personId ?? null, draft.text, draft.again?.on ? draft.again.date : undefined))
          const notes = draft.personId ? data().people.find(p => p.id === draft.personId)!.notes : data().notes
          expect(notes.find(n => n.id === id)?.text).toBe(draft.text)
          break
        }
        case 'follow-up': {
          const id = saved(a.addFollowUp(draft.personId ?? null, { text: draft.text, due: draft.due, at: draft.at }))
          const list = draft.personId ? data().people.find(p => p.id === draft.personId)!.followUps : data().reminders
          expect(list.find(f => f.id === id)).toMatchObject({ text: draft.text, due: draft.due, ...draft.at ? { at: draft.at } : {} })
          break
        }
        case 'goal': {
          const id = saved(a.addGoal(draft.horizon, draft.title, undefined, draft.perWeek))
          expect(data().goals.find(g => g.id === id)).toMatchObject({ title: draft.title, horizon: draft.horizon, ...draft.perWeek ? { perWeek: draft.perWeek } : {} })
          break
        }
        case 'date': {
          const id = saved(a.addDate({ title: draft.title, calendar: draft.calendar, month: draft.month, day: draft.day, ...draft.personId ? { personId: draft.personId } : {} }))
          expect(data().dates.find(d => d.id === id)).toMatchObject({ title: draft.title, calendar: draft.calendar, month: draft.month, day: draft.day })
          break
        }
        case 'birthday': {
          const md = `${String(draft.month).padStart(2, '0')}-${String(draft.day).padStart(2, '0')}`
          expect(a.updatePerson(draft.personId, { birth: draft.year ? { date: `${draft.year}-${md}` } : { monthDay: md } }).ok).toBe(true)
          const birth = data().people.find(p => p.id === draft.personId)!.birth
          expect(draft.year ? birth?.date : birth?.monthDay).toBe(draft.year ? `${draft.year}-${md}` : md)
          break
        }
        case 'meeting': {
          const id = saved(a.addMeeting({ title: draft.title, start: draft.start, minutes: draft.minutes, attendeeIds: draft.personIds }))
          expect(data().meetings.find(m => m.id === id)).toMatchObject({ title: draft.title, start: draft.start, minutes: draft.minutes, attendeeIds: draft.personIds })
          break
        }
      }
    }
  })
})

describe('a change takes every field that was asked for', () => {
  const day = (from: string) => ({ kind: 'day' as const, from, to: from })
  const meant = (more: Partial<Understood>): Understood => ({ intent: 'change', people: [], unknown: [], unsure: [], ...more })
  const open = (line: string) => ask(line).data

  it('a change of two fields has up to four sentences, and "Done." falls away when more than three follow', () => {
    const draft: Draft = { kind: 'date', title: 'Anniversary', calendar: 'solar', month: 2, day: 3 }, data = sam()
    const both = changed(draft, meant({ when: day('2027-03-05'), people: ['linh'] }), data.people.filter(p => p.id === 'linh'), data, NOW) as { detail: string }
    expect(both.detail.split(/(?<=[.?])\s/).length).toBe(3)
    const reply = answerTo(meant({ when: day('2027-03-05'), people: ['linh'] }), talked(data, 'Our anniversary is February 3', ask('Our anniversary is February 3', data).reply), { sentences: 4 })
    expect(reply.text.split(/(?<=[.?])\s/).length).toBeLessThanOrEqual(4)
    expect(reply.text).toMatch(/^Done\. /)
  })

  it('says "Done." once, and not before a detail of four sentences', () => {
    expect(WRITE.done('One. Two. Three.')).toBe('Done. One. Two. Three.')
    expect(WRITE.done('One. Two. Three. Four.')).toBe('One. Two. Three. Four.')
    expect(WRITE.done('Is it one? Two.')).toBe('Done. Is it one? Two.')
  })

  it('a day that is over is said to be over, and the reminder stays as it is', () => {
    const data = open('Remind me to file the form today')
    const reply = answerTo(meant({ when: day('2027-01-06') }), data)
    expect(reply.text).toBe('That day is over, so it stays as it is. Say a day that is still ahead.')
    expect(reply.cards).toEqual([])
    expect(ask('Make it yesterday', data).reply.text).toBe(reply.text)
    const note = answerTo(meant({ when: day('2027-01-06') }), open('Note: buy stamps'))
    expect(note.text).not.toMatch(/^Done/)
  })

  it('a new person with a day: both are applied, and both are said', () => {
    const reply = answerTo(meant({ people: ['linh'], when: day('2027-01-08') }), open('Remind me to call the bank next week'))
    expect(reply.text).toBe('Done. You will see it tomorrow when you open GURU. It goes with Linh now.')
    expect(reply.cards).toEqual([{ type: 'draft', state: 'open', draft: { kind: 'follow-up', personId: 'linh', text: 'Call the bank', due: '2027-01-08' } }])
    expect(reply.act).toBe('replace-draft')
  })

  it('what differs is said, and what stands there already is not', () => {
    // The draft is already about Linh, so only the day differs and only the day is said.
    const data = open('Remind me to call Linh about the keys tomorrow')
    expect(answerTo(meant({ people: ['linh'], when: day('2027-01-09') }), data).text).toBe('Done. You will see it on Saturday when you open GURU.')
  })

  it('says that it says that already, and gives the draft as it is', () => {
    const data = open('Remind me to call the bank tomorrow')
    const reply = answerTo(meant({ when: day('2027-01-08') }), data)
    expect(reply.text).toBe('It says that already.')
    expect(reply.cards).toEqual([{ type: 'draft', state: 'open', draft: { kind: 'follow-up', text: 'Call the bank', due: '2027-01-08' } }])
    const note = answerTo(meant({ when: day('2027-01-12') }), open('Note: buy stamps'))
    expect(answerTo(meant({ when: day('2027-01-12') }), talked(open('Note: buy stamps'), 'make it Tuesday', note)).text).toBe('It says that already.')
  })

  it('does not call a person that only came along from the answer before a change', () => {
    expect(answerTo(meant({ people: ['dana'] }), open('Note on Dana: send the deck')).text).toBe('Tap “Change” to do that.')
  })

  it('a meeting takes its new people and its minutes together', () => {
    const draft: Draft = { kind: 'meeting', title: 'Lunch with Linh', start: '2027-01-09T12:00', minutes: 60, personIds: ['linh'], names: [] }
    const data = sam(), now = NOW
    const both = changed(draft, meant({ people: ['dana', 'priya'], minutes: 45 }), data.people.filter(p => ['dana', 'priya'].includes(p.id)), data, now)
    expect(both).toEqual({ draft: { ...draft, minutes: 45, personIds: ['linh', 'dana', 'priya'] }, detail: 'It takes 45 minutes now. Dana and Priya are in the meeting now.' })
    const same = changed(draft, meant({ people: [], minutes: 60 }), [], data, now)
    expect(same).toEqual({ draft, detail: 'It says that already.', same: true })
  })

  it('a goal takes its horizon and how often together, and a habit only lives in a week', () => {
    const draft: Draft = { kind: 'goal', horizon: 'month', title: 'Read' }, data = sam(d => { d.goals = [] })
    expect(changed(draft, meant({ perWeek: 3 }), [], data, NOW)).toEqual({ draft: { kind: 'goal', horizon: 'week', title: 'Read', perWeek: 3 }, detail: 'It goes to your goals for the week. It is three times a week now.' })
    const habit: Draft = { kind: 'goal', horizon: 'week', title: 'Walk', perWeek: 3 }
    expect(changed(habit, meant({ horizon: 'year' }), [], data, NOW)).toEqual({ draft: { kind: 'goal', horizon: 'year', title: 'Walk' }, detail: 'It goes to your goals for this year.' })
    expect(changed(habit, meant({ perWeek: 3, horizon: 'week' }), [], data, NOW)).toEqual({ draft: habit, detail: 'It says that already.', same: true })
  })

  it('a date takes its day and its person together', () => {
    const draft: Draft = { kind: 'date', title: 'Anniversary', calendar: 'solar', month: 2, day: 3 }, data = sam()
    const reply = changed(draft, meant({ when: day('2027-03-05'), people: ['linh'] }), data.people.filter(p => p.id === 'linh'), data, NOW)
    expect(reply).toMatchObject({ draft: { ...draft, month: 3, day: 5, personId: 'linh' } })
    expect((reply as { detail: string }).detail).toMatch(/^The next one is .*That is 57 days from today\. It goes with Linh now\.$/)
  })

  it('a birthday that is the same says that it says that already', () => {
    const draft: Draft = { kind: 'birthday', personId: 'mom', month: 5, day: 2 }
    expect(changed(draft, meant({ when: day('2027-05-02') }), [], sam(), NOW)).toEqual({ draft, detail: 'It says that already.', same: true })
  })
})

describe('"another one" and the tone of the words that stand there', () => {
  const words = (r: ReturnType<typeof ask>) => { const c = r.reply.cards.find(x => x.type === 'words'); return c?.type === 'words' ? c.text : '' }

  it('never offers the tone of the words that "another one" showed', () => {
    let turn = ask('Tell Linh I will be late')
    expect(turn.reply.replies).toEqual(['Make it softer', 'Make it shorter'])
    // The second wording is the short one, the third the soft one.
    const offered: string[][] = []
    for (let i = 0; i < 2; i++) { turn = ask('another one', turn.data); offered.push(turn.reply.replies) }
    expect(offered).toEqual([['Make it softer'], ['Make it shorter']])
    expect(words(turn)).toMatch(/sorry/i)
  })

  it('also offers both again when the plain words come back', () => {
    let turn = ask('Tell Linh I will be late')
    for (let i = 0; i < 3; i++) turn = ask('another one', turn.data)
    expect(turn.reply.text).toBe('Those are all the words I have. You can change them before they go out.')
    expect(turn.reply.replies).toEqual(['Make it softer', 'Make it shorter'])
  })
})

describe('"I will be late" for a friend or a relative', () => {
  const today = (id: string) => sam(d => { d.meetings.push({ id: 'made-up', title: 'Coffee', start: '2027-01-07T16:00:00-08:00', minutes: 30, attendeeIds: [id] }) })
  const words = (line: string, data: ReturnType<typeof sam>) => { const c = ask(line, data).reply.cards.find(x => x.type === 'words'); return c?.type === 'words' ? c.text : '' }

  it('gets the personal words, not the words of work', () => {
    for (const id of ['linh', 'mom']) {
      const text = words(`Tell ${id === 'mom' ? 'Mom' : 'Linh'} I will be late`, today(id))
      expect(text).not.toMatch(/meeting|start without me/)
      expect(text).toMatch(/late/)
    }
  })

  it('leaves the words of work to somebody from work', () => {
    expect(words('Tell Dana I will be late', sam())).toBe('I will be a little late for our meeting at 3. Please start without me.')
  })
})

describe('the day of a date to keep', () => {
  const next = (from: string) => answerTo({ intent: 'date', people: [], unknown: [], unsure: [], text: 'Anniversary', when: { kind: 'day', from, to: from } }).replies[0]
  it.each([['2027-01-07', 'How is today?'], ['2027-01-08', 'How is tomorrow?'], ['2027-01-10', 'How is Sunday?'], ['2027-01-13', 'How is Wednesday?'], ['2027-01-14', 'How is that day?'], ['2027-01-20', 'How is that day?']])('%s asks "%s"', (from, question) => {
    expect(next(from)).toBe(question)
  })
})

describe('a line without words', () => {
  const none = (intent: Understood['intent'], more: Partial<Understood> = {}) => cardLines(answerTo({ intent, people: [], unknown: [], unsure: [], ...more }))
  it('opens the sheet with what is known', () => {
    expect(none('note', { people: ['linh'] })).toEqual(['rows', '  [note] Add a note -> sheet note with=linh'])
    expect(none('follow-up', { people: ['linh'] })).toEqual(['rows', '  [bell] Add a reminder -> sheet follow-up with=linh'])
    expect(none('date', { people: ['linh'] })).toEqual(['rows', '  [plan] Add a date -> sheet date with=linh'])
    expect(none('goal', { horizon: 'month' })).toEqual(['rows', '  [goal] Add a goal -> sheet goal for=month'])
    expect(none('note')).toEqual(['rows', '  [note] Add a note -> sheet note'])
  })

  it('opens the page of the person for a birthday without its day', () => {
    expect(none('date', { what: 'birthday', people: ['mom'] })).toEqual(['rows', "  [gift] Add Mom's birthday -> sheet person mom field=birthday"])
  })

  it('leaves a person who was deleted out', () => {
    expect(none('note', { people: ['gone'] })).toEqual(['rows', '  [note] Add a note -> sheet note'])
  })
})

describe('the title of a habit in Vietnamese', () => {
  it.each([
    ['Đọc sách 3 lần một tuần', 'Đọc sách'], ['doc sach 3 lan mot tuan', 'Doc sach'], ['Tập yoga 3 buổi/tuần', 'Tập yoga'], ['Tap yoga 3 buoi/tuan', 'Tap yoga'],
    ['Chạy bộ tuần 3 lần', 'Chạy bộ'], ['Chạy bộ mỗi tuần 3 lần', 'Chạy bộ'], ['Thiền mỗi ngày', 'Thiền'], ['Thiền hằng ngày', 'Thiền'], ['thien hang ngay', 'Thien'], ['Uống nước hàng ngày', 'Uống nước'],
    ['Walk 3 times a week', 'Walk'], ['Read every day', 'Read'], ['Đọc sách', 'Đọc sách'],
  ])('%s is called "%s"', (text, title) => {
    expect(goalTitle(text, true)).toBe(title)
  })

  it('keeps the words of a goal that is no habit', () => {
    expect(goalTitle('Đọc sách 3 lần một tuần', false)).toBe('Đọc sách 3 lần một tuần')
  })
})

describe('a goal list that is full', () => {
  it('says the same in a goal and in a change', () => {
    const full = sam(d => { d.goals = d.goals.filter(g => g.horizon !== 'month'); for (const i of [0, 1, 2]) d.goals.push({ id: `m${i}`, horizon: 'month', title: `Made-up ${i}`, status: 'active', createdAt: '2027-01-01T08:00:00.000Z' }) })
    const refused = ask('I want to read a book this month', full).reply.text
    const data = sam(d => { d.goals = d.goals.filter(g => g.horizon !== 'month'); for (const i of [0, 1, 2]) d.goals.push({ id: `m${i}`, horizon: 'month', title: `Made-up ${i}`, status: 'active', createdAt: '2027-01-01T08:00:00.000Z' }) })
    const draft: Draft = { kind: 'goal', horizon: 'week', title: 'Read' }
    expect(changed(draft, { intent: 'change', people: [], unknown: [], unsure: [], horizon: 'month' }, [], data, NOW)).toBe(refused)
  })
})
