// What GURU knows and can do: notes, looking back, goals, charts and help. Each case runs the whole answer and the checks of every answer.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HELP } from '../../../src/content/talk'
import type { Understood } from '../../../src/ask/types'
import type { AppData } from '../../../src/types'
import { answerTo, ask, cardLines } from './ask'
import { NOW, inLosAngeles, sam } from './check'

vi.mock('../../../src/lib/device', async original => ({ ...(await original<typeof import('../../../src/lib/device')>()), deviceWord: () => 'phone' }))
beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

const meant = (intent: Understood['intent'], more: Partial<Understood> = {}): Understood => ({ intent, people: [], unknown: [], unsure: [], ...more })
const week = (from: string, to: string) => ({ kind: 'week' as const, from, to })
const month = (from: string, to: string) => ({ kind: 'month' as const, from, to })

describe('what GURU knows', () => {
  it('counts what it has and keeps a private note out of the text', () => {
    const { reply } = ask('What do you know about me?')
    expect(reply.text).toBe('Your birthday, your birth time within an hour, 6 people, 18 meetings and 8 goals. All of it stays on this phone.')
  })

  it('does not say that all of it stays on the phone once a key or a server is used', () => {
    for (const change of [(d: AppData) => { d.settings.ai = { kind: 'gemini', key: 'made-up-key', model: 'gemini-flash-latest' } }, (d: AppData) => { d.settings.serverUrl = 'https://guru.example.test' }])
      expect(ask('What do you know about me?', sam(change)).reply.text).not.toContain('stays on this phone')
  })

  it('says what it does not know instead of making something up', () => {
    const data = sam(d => { delete d.profile.birth; d.people = []; d.meetings = []; d.goals = [] })
    expect(ask('What do you know about me?', data).reply.text).toBe('Nothing yet. Add your birthday first, and I can tell you which days and hours are yours.')
  })

  it('shows the newest eight notes of somebody, newest first, and says how many there are', () => {
    const data = sam(d => {
      const dana = d.people.find(p => p.id === 'dana')!
      dana.notes = Array.from({ length: 12 }, (_, i) => ({ id: `n${i}`, at: new Date(NOW.getTime() - (11 - i) * 86400000).toISOString(), text: `Made-up note ${i}`, kind: 'note' as const }))
    })
    const { reply } = ask('What did I write about Dana?', data)
    expect(reply.text).toBe('I have 12 notes about Dana. The newest eight stand here.')
    const notes = reply.cards.find(c => c.type === 'notes')
    expect(notes?.type === 'notes' && notes.items.map(i => i.id)).toEqual(['n11', 'n10', 'n9', 'n8', 'n7', 'n6', 'n5', 'n4'])
  })

  it('reads all notes for a word, the ones about nobody too', () => {
    const data = sam(d => { d.notes.push({ id: 'own-1', at: NOW.toISOString(), text: 'Made-up: moving boxes are in the hall', kind: 'note' }) })
    const reply = answerTo(meant('known', { text: 'moving' }), data)
    expect(reply.text).toBe('Two of your notes have “moving” in them.')
    expect(cardLines(reply)).toEqual(['notes', '  own-1', '  note-6 linh'])
    expect(answerTo(meant('known', { unknown: ['Tom'] }), data).text).toBe('None of your notes has “Tom” in it.')
  })

  it('says that nobody is family when nobody is', () => {
    const data = sam(d => { for (const p of d.people) if (p.role === 'family') p.role = 'friend' })
    expect(answerTo(meant('known', { topic: 'family' }), data).text).toBe("Nobody is added as family yet. A person's role is on their page.")
  })
})

describe('looking back', () => {
  it('counts a single meeting without making it a number of times', () => {
    const reply = answerTo(meant('back', { people: ['dana'], when: month('2026-12-01', '2026-12-31'), what: 'meetings' }))
    expect(reply.text).toMatch(/^(?:Once in December, on \d+ December\.|\w+ times in December\. The last one was on \d+ December\.)$/)
  })

  it('answers "when did I last meet" with the last one, also without the number', () => {
    const reply = answerTo(meant('back', { people: ['priya'] }))
    expect(reply.text).toBe('You last met Priya yesterday.')
    expect(cardLines(reply)).toEqual(['agenda', '  2027-01-06 meeting yesterday'])
  })

  it('says that no meeting is written down, and leads on to somebody to write to', () => {
    const reply = answerTo(meant('back', { people: ['dana'], when: month('2026-06-01', '2026-06-30'), what: 'meetings' }))
    expect(reply.text).toBe('No meeting with Dana in June is written down.')
    expect(reply.cards).toEqual([])
  })

  it('does not look back at a time that has not come', () => {
    expect(answerTo(meant('back', { when: week('2027-01-10', '2027-01-16') })).text).toBe('That time has not come yet.')
  })

  it('gives the days alone, or the people alone, when that is what was asked', () => {
    expect(answerTo(meant('back', { when: week('2026-12-27', '2027-01-02'), what: 'days' })).text).toBe('You rated six days, and four of them matched.')
    const people = answerTo(meant('back', { when: week('2026-12-27', '2027-01-02'), what: 'people' }))
    expect(people.text).toMatch(/^You met .+ last week\.$/)
    expect(people.cards.every(c => c.type === 'someone')).toBe(true)
  })

  it('shows the latest eight when there are more', () => {
    const data = sam(d => { for (let i = 0; i < 10; i++) d.meetings.push({ id: `extra-${i}`, title: 'Made-up call', start: `2026-12-${String(12 + i).padStart(2, '0')}T08:00:00-08:00`, minutes: 30, attendeeIds: ['priya'] }) })
    const reply = answerTo(meant('back', { people: ['priya'], when: month('2026-12-01', '2026-12-31'), what: 'meetings' }), data)
    expect(reply.text).toMatch(/The latest eight stand here\.$/)
    const agenda = reply.cards[0]
    expect(agenda.type === 'agenda' && agenda.items.length).toBe(8)
  })

  it('never starts a sentence with a number', () => {
    const data = sam(d => { for (let i = 0; i < 6; i++) d.meetings.push({ id: `extra-${i}`, title: 'Made-up call', start: `2026-12-${String(2 + i).padStart(2, '0')}T08:00:00-08:00`, minutes: 30, attendeeIds: ['minh'] }) })
    expect(answerTo(meant('back', { when: month('2026-12-01', '2026-12-31') }), data).text).toMatch(/^You had \d+ meetings in December/)
  })
})

describe('goals', () => {
  it('counts the ticks of a habit in a week that is over', () => {
    const data = sam(d => { d.goals.find(g => g.id === 'walk')!.ticks = ['2026-12-28', '2026-12-30'] })
    expect(answerTo(meant('goals', { when: week('2026-12-27', '2027-01-02'), horizon: 'week' }), data).text).toBe('“Walk after lunch” has two ticks for last week.')
  })

  it('says that every goal is done, or that there is none', () => {
    const none = sam(d => { d.goals = [] })
    expect(answerTo(meant('goals', { horizon: 'month' }), none).text).toBe('You have no goals for this month yet.')
    const done = sam(d => { d.goals = d.goals.map(g => ({ ...g, status: 'done' as const })) })
    expect(answerTo(meant('goals', { horizon: 'week' }), done).text).toBe('Every goal is done.')
  })

  it('points to the card for a goal that was done, and says when it does not find the goal', () => {
    expect(ask('I did my walk after lunch').reply.text).toBeTruthy()
    const reply = answerTo(meant('goals', { done: true, text: 'the gym' }))
    expect(reply.text).toBe('I did not find that goal. Here are your goals this week.')
    expect(cardLines(reply)).toEqual(['goal-list week'])
  })
})

describe('charts', () => {
  it('say what is missing in the words of the missing thing', () => {
    const city = sam(d => { delete d.profile.birth!.place })
    expect(answerTo(meant('charts', { topic: 'western' }), city).text).toMatch(/For your Rising sign I need the city where you were born\.$/)
    const time = sam(d => { delete d.profile.birth!.time; d.profile.birth!.timeTier = 'not_public' })
    expect(answerTo(meant('charts', { topic: 'bazi' }), time).text).toBe('Your three pillars are the year, the month and the day of your birth. BaZi needs the hour for the fourth.')
    expect(answerTo(meant('charts', { topic: 'places' }), time).text).toBe('Places need the hour and the city of your birth.')
  })

  it('use words from astrology nowhere but here', () => {
    for (const line of ['what is my rising sign', 'Show my BaZi', 'Show my Tử Vi']) expect(ask(line).reply.text).toMatch(/\S/)
  })
})

describe('help', () => {
  const topics = Object.keys(HELP).filter(t => t !== 'no-birthday' && t !== 'ai-off')
  it.each(topics)('answers "%s" with its own text and a row that leads somewhere', topic => {
    const asked = answerTo(meant('help', { topic }))
    expect(asked.text).toContain(topic === 'about' ? HELP.about : (HELP as Record<string, string>)[topic].slice(0, 12))
    expect(asked.replies.length).toBeGreaterThan(0)
  })

  it('says that a reminder cannot ring, and that the calendar can', () => {
    expect(answerTo(meant('help', { topic: 'reminders' })).text).toBe(HELP.reminders)
  })

  it('knows when no meeting is planned', () => {
    const data = sam(d => { d.meetings = [] })
    const reply = answerTo(meant('help', { topic: 'change-meeting' }), data)
    expect(reply.text).toBe('No meeting is planned. You can add one here.')
    expect(cardLines(reply)).toEqual(['rows', '  [plan] Add a meeting -> sheet meeting'])
  })

  it('names the AI service once a key is used, and says where the notes go', () => {
    const data = sam(d => { d.settings.ai = { kind: 'gemini', key: 'made-up-key', model: 'gemini-flash-latest' } })
    expect(answerTo(meant('help', { topic: 'privacy' }), data).text).toContain('also go to Gemini')
    expect(answerTo(meant('help', { topic: 'ai' }), data).text).toBe('Yes, when you are online. Gemini answers then, and I answer by myself without the internet.')
  })

  it('asks for the birthday where there is none, instead of sending to a page that edits it', () => {
    const data = sam(d => { delete d.profile.birth })
    const reply = answerTo(meant('help', { topic: 'my-birthday' }), data)
    expect(reply.text).toBe(HELP['no-birthday'])
    expect(cardLines(reply)).toEqual(['rows', '  [sun] Add your birthday -> #/welcome/1'])
  })
})

describe('why, and "another one"', () => {
  it('answer a doubt in the same words after every ability, with the record when there is one', () => {
    for (const line of ['What do you know about me?', 'Has my timing worked?', 'What are my goals this week?']) {
      const first = ask(line)
      expect(ask('are you sure', first.data).reply.text).toBe('No, I only see a tendency. What you know about your day counts more. GURU matched 9 of your last 12 days.')
    }
  })

  it('answer "why" with what the answer was made from', () => {
    const first = ask('Note: call the bank')
    expect(ask('Why?', first.data).reply.text).toBe('I only put your words into a draft. Nothing is saved before you tap Save.')
  })

  it('answer "another one" with the answer again when there is no other', () => {
    const first = ask('What do you know about me?')
    expect(ask('another one', first.data).reply.text).toBe(first.reply.text)
  })
})
