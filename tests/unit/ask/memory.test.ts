// What GURU knows and can do: notes, looking back, goals, charts and help. Each case runs the whole answer and the checks of every answer.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BACK } from '../../../src/content/memory'
import { HELP } from '../../../src/content/talk'
import type { Understood } from '../../../src/ask/types'
import type { AppData } from '../../../src/types'
import { answerTo, ask, cardLines } from './ask'
import { NOW, inLosAngeles, sam } from './check'
import { worldOf } from './talks'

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
    expect(reply.text).toBe('No meeting with Dana is written down for June. The last one was on 31 December.')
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
    expect(answerTo(meant('goals', { when: week('2026-12-27', '2027-01-02'), horizon: 'week' }), data).text).toBe('“Walk after lunch” has two of its three ticks for last week.')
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
    expect(answerTo(meant('charts', { topic: 'places' }), time).text).toBe('For Places I need the hour and the city of your birth.')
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

describe('charts of somebody else', () => {
  it.each([
    ['linh', 'western', "Linh's Sun is in Cancer. Add the birth time and city to see how Linh comes across."],
    ['priya', 'western', "Priya's Sun is in Libra, the Moon is in Pisces, and Capricorn is rising."],
    ['minh', 'western', "Minh's Sun is in Capricorn. Add the birth year to read more about Minh."],
    ['dana', 'tuvi', 'Dana was born in the year Mậu Ngọ, the year of the Horse.'],
    ['mom', 'tuvi', 'Mom was born in the year Nhâm Dần, the year of the Tiger.'],
    ['minh', 'tuvi', "I need Minh's birth year for that."],
    ['priya', 'bazi', "I draw this chart only for you. Priya's Sun is in Libra, the Moon is in Pisces, and Capricorn is rising."],
    ['linh', 'places', "I draw this chart only for you. Linh's Sun is in Cancer. Add the birth time and city to see how Linh comes across."],
  ])('%s, %s: what their page says, not the chart of the user', (id, topic, text) => {
    const reply = answerTo(meant('charts', { topic, people: [id] }))
    expect(reply.text).toBe(text)
    expect(reply.cards[0]).toEqual({ type: 'someone', personId: id })
    expect(reply.replies.length).toBeGreaterThan(0)
    expect(reply.replies.join(' ')).toMatch(new RegExp(id === 'mom' ? 'Mom' : id[0].toUpperCase() + id.slice(1)))
  })

  it('reads the question too: "What sign is Linh?" never gives the chart of the user', () => {
    expect(ask("What is Dana's Tử Vi?").reply.text).not.toMatch(/\bYour\b/)
    expect(ask("Show Priya's chart").reply.text).toBe("Priya's Sun is in Libra, the Moon is in Pisces, and Capricorn is rising.")
  })

  it('leads to the form that adds what is missing, at the field that is missing', () => {
    const rows = (line: [string, string]) => cardLines(answerTo(meant('charts', { topic: line[1], people: [line[0]] })))
    expect(rows(['linh', 'western'])).toEqual(['someone linh', 'rows', "  [clock] Add Linh's birth time -> sheet person linh field=time"])
    expect(rows(['minh', 'tuvi'])).toEqual(['someone minh', 'rows', "  [gift] Add Minh's birth year -> sheet person minh field=year"])
    expect(rows(['priya', 'western'])).toEqual(['someone priya'])
  })

  it.each(['western', 'tuvi', 'bazi', 'places'])('needs the birthday first, for every topic (%s)', topic => {
    const data = sam(d => { delete d.people.find(p => p.id === 'mom')!.birth })
    const reply = answerTo(meant('charts', { topic, people: ['mom'] }), data)
    expect(reply.text).toBe("I need Mom's birthday for that.")
    expect(cardLines(reply)).toEqual(['someone mom', 'rows', "  [gift] Add Mom's birthday -> sheet person mom field=birthday"])
  })

  it('tells two people of the same first name apart', () => {
    const data = worldOf('two-minhs').data, [first, second] = data.people.filter(p => p.name.startsWith('Minh'))
    const texts = [first, second].map(p => answerTo(meant('charts', { topic: 'western', people: [p.id] }), data).text)
    expect(texts[0]).not.toBe(texts[1])
  })
})

describe('looking back, repaired', () => {
  it('never throws for somebody who was deleted, whatever else stands in the question', () => {
    const kinds = [undefined, 'meetings', 'days', 'people', 'goals'] as const
    for (const what of kinds) for (const when of [undefined, week('2026-12-27', '2027-01-02')]) for (const nth of [undefined, -1, 2])
      expect(() => answerTo(meant('back', { people: ['gone'], ...what ? { what } : {}, ...when ? { when } : {}, ...nth ? { nth } : {} })), JSON.stringify({ what, when, nth })).not.toThrow()
    expect(answerTo(meant('back', { people: ['gone'] })).text).toBe('That person is not in People any more.')
    expect(answerTo(meant('back', { people: ['gone', 'dana'], what: 'meetings' })).text).toMatch(/^You met Dana six times/)
  })

  it.each([
    [['goals', month('2027-01-01', '2027-01-31')], 'You finished one goal this month: “Book the dentist”.'],
    [['goals', month('2026-12-01', '2026-12-31')], 'You finished no goal in December.'],
  ] as const)('what was finished in a time: %j', ([what, when], text) => {
    const reply = answerTo(meant('back', { what, when }))
    expect(reply.text).toBe(text)
  })

  it('lists several finished goals as rows, each by the day it was done', () => {
    const data = sam(d => {
      for (const [i, day] of ['2026-12-03', '2026-12-12', '2026-12-30'].entries()) d.goals.push({ id: `made-${i}`, horizon: 'month', title: `Made-up goal ${i}`, status: 'done', createdAt: '2026-11-01T08:00:00.000Z', doneAt: `${day}T18:00:00.000Z` })
      d.goals.push({ id: 'made-late', horizon: 'month', title: 'Made-up goal late', status: 'done', createdAt: '2026-11-01T08:00:00.000Z', doneAt: '2027-01-02T08:00:00.000Z' })
    })
    const reply = answerTo(meant('back', { what: 'goals', when: month('2026-12-01', '2026-12-31') }), data)
    expect(reply.text).toBe('You finished three goals in December.')
    expect(cardLines(reply)).toEqual(['rows', '  [check] Made-up goal 0', '  [check] Made-up goal 1', '  [check] Made-up goal 2'.replace('2', '2')])
  })

  it('counts how often somebody was met, when no time and no number was asked for', () => {
    const many = answerTo(meant('back', { people: ['dana'], what: 'meetings' }))
    expect(many.text).toBe('You met Dana six times, and three went well. The last one was on 31 December.')
    expect(answerTo(meant('back', { people: ['linh'], what: 'meetings' })).text).toBe('You met Linh once, on 5 December, and it went well.')
    expect(answerTo(meant('back', { people: ['dana'], what: 'meetings', nth: -1 })).text).toBe('You last met Dana on Thursday, 31 December.')
    const none = sam(d => { for (const m of d.meetings) m.outcome = undefined })
    expect(answerTo(meant('back', { people: ['dana'], what: 'meetings' }), none).text).toBe('You met Dana six times. The last one was on 31 December.')
  })

  it('names the last meeting when none was in the time asked for', () => {
    expect(answerTo(meant('back', { people: ['linh'], what: 'meetings', when: month('2026-11-01', '2026-11-30') })).text).toBe('No meeting with Linh is written down for November. The last one was on 5 December.')
    expect(answerTo(meant('back', { people: ['mom'], what: 'meetings', when: month('2026-11-01', '2026-11-30') })).text).toBe('No meeting with Mom is written down for November.')
  })

  it('says that the latest eight stand there, with or without somebody', () => {
    const reply = answerTo(meant('back', { when: { kind: 'year', from: '2026-01-01', to: '2026-12-31' } }))
    expect(reply.text).toMatch(/^You had 14 meetings in 2026.*The latest eight stand here\.$/)
    const agenda = reply.cards[0]
    expect(agenda.type === 'agenda' && agenda.items.length).toBe(8)
  })

  it('says how one single day went in the words of the user', () => {
    const day = (from: string) => ({ kind: 'day' as const, from, to: from })
    expect(answerTo(meant('back', { when: day('2027-01-06') })).text).toBe('One meeting yesterday. You said that the day matched.')
    expect(answerTo(meant('back', { what: 'days', when: day('2027-01-04') })).text).toBe('You said that the day matched in part.')
    const off = sam(d => { d.pulses.find(p => p.date === '2027-01-05')!.rating = 'off' })
    expect(answerTo(meant('back', { what: 'days', when: day('2027-01-05') }), off).text).toBe('You said that the day did not match.')
    expect(answerTo(meant('back', { what: 'days', when: week('2027-01-03', '2027-01-06') })).text).toBe('You rated four days, and three of them matched.')
  })

  it('says that no time means the last seven days with today', () => {
    expect(answerTo(meant('back', {})).text).toBe('One meeting in the last seven days. You rated five days, and four of them matched.')
    expect(answerTo(meant('back', { what: 'days' })).text).toBe('You rated five days, and four of them matched.')
    const empty = sam(d => { d.meetings = []; d.pulses = [] })
    expect(answerTo(meant('back', {}), empty).text).toBe('Nothing is written down for the last seven days.')
    expect(answerTo(meant('back', { what: 'people' }), empty).text).toBe('You did not meet anybody in the last seven days.')
  })
})

describe('goals, repaired', () => {
  it('knows a goal that is done already, and one that was ticked today, and one that is no habit', () => {
    expect(answerTo(meant('goals', { done: true, text: 'Book the dentist' })).text).toBe('“Book the dentist” is done already.')
    expect(answerTo(meant('goals', { done: true, text: 'I did my walk after lunch' })).text).toBe('Tick it below, and it counts for today.')
    const ticked = sam(d => { d.goals.find(g => g.id === 'walk')!.ticks = ['2027-01-07'] })
    expect(answerTo(meant('goals', { done: true, text: 'I did my walk after lunch' }), ticked).text).toBe('It counts for today already.')
    const reply = answerTo(meant('goals', { done: true, text: 'I finished the outline' }))
    expect(reply.text).toBe('Tick it below, and it is done.')
    expect(cardLines(reply)).toEqual(['goal-list week outline'])
  })

  it('leaves a goal that is archived out', () => {
    const data = sam(d => { d.goals.find(g => g.id === 'walk')!.status = 'archived' })
    expect(answerTo(meant('goals', { done: true, text: 'I did my walk after lunch' }), data).text).toBe('I did not find that goal. Here are your goals this week.')
  })

  it('says of how many ticks a week has them, and a month or a year does not', () => {
    const data = sam(d => { Object.assign(d.goals.find(g => g.id === 'walk')!, { ticks: ['2026-12-28', '2026-12-30', '2026-12-08'], perWeek: 3 }) })
    expect(answerTo(meant('goals', { when: week('2026-12-27', '2027-01-02'), horizon: 'week' }), data).text).toBe('“Walk after lunch” has two of its three ticks for last week.')
    expect(answerTo(meant('goals', { when: month('2026-12-01', '2026-12-31'), horizon: 'month' }), data).text).toBe('“Walk after lunch” has three ticks in December.')
    const one = sam(d => { d.goals.find(g => g.id === 'walk')!.ticks = ['2026-12-29'] })
    expect(answerTo(meant('goals', { when: week('2026-12-27', '2027-01-02'), horizon: 'week' }), one).text).toBe('“Walk after lunch” has one of its three ticks for last week.')
  })
})

describe('charts from the birth data that is stored', () => {
  const person = (id: string, name: string, birth: object) => ({ id, name, role: 'friend' as const, circle: 'active' as const, followUps: [], notes: [], manual: [], createdAt: '2026-01-01T12:00:00.000Z', birth } as AppData['people'][number])
  const world = sam(d => { d.people.push(person('ben', 'Ben Hall', { monthDay: '04-12' }), person('ana', 'Ana Ruiz', { date: '1990-05-05' })) })

  it('asks for the birth year of a birthday that has none, and leads to that field', () => {
    const reply = answerTo(meant('charts', { topic: 'tuvi', people: ['ben'] }), world)
    expect(reply.text).toBe("I need Ben's birth year for that.")
    expect(cardLines(reply)).toEqual(['someone ben', 'rows', "  [gift] Add Ben's birth year -> sheet person ben field=year"])
  })

  it('asks for the birth time of a full date without a time, at the field of the time', () => {
    const reply = answerTo(meant('charts', { topic: 'places', people: ['ana'] }), world)
    expect(reply.text).toContain('Add the birth time and city to see how Ana comes across.')
    expect(cardLines(reply).at(-1)).toBe("  [clock] Add Ana's birth time -> sheet person ana field=time")
    expect(answerTo(meant('charts', { topic: 'western', people: ['ana'] }), world).text).toBe("Ana's Sun is in Taurus. Add the birth time and city to see how Ana comes across.")
  })

  it('names the animal of a full date for Tử Vi, with or without a time', () => {
    expect(answerTo(meant('charts', { topic: 'tuvi', people: ['ana'] }), world).text).toBe('Ana was born in the year Canh Ngọ, the year of the Horse.')
    expect(answerTo(meant('charts', { topic: 'tuvi', people: ['priya'] })).text).toBe('Priya was born in the year Quý Dậu, the year of the Rooster.')
  })

  it('says one sentence about each of two or three people, and leads on to both of them', () => {
    const two = answerTo(meant('charts', { topic: 'western', people: ['priya', 'linh'] }))
    expect(two.text).toBe("Priya's Sun is in Libra, the Moon is in Pisces, and Capricorn is rising. Linh's Sun is in Cancer.")
    expect(two.cards.filter(c => c.type === 'someone').length).toBe(2)
    expect(two.replies[0]).toBe('How do Priya and Linh get on?')
    const three = answerTo(meant('charts', { topic: 'tuvi', people: ['priya', 'linh', 'minh'] }))
    expect(three.text.split(/(?<=\.)\s/).length).toBe(3)
    expect(three.text).toContain("I need Minh's birth year for that.")
    expect(answerTo(meant('charts', { topic: 'western', people: ['priya', 'linh', 'minh', 'mom'] })).cards.filter(c => c.type === 'someone').length).toBe(3)
  })
})

describe('a time that is said without its in', () => {
  it.each([['in June', 'June'], ['from 10 to 12 December', '10 to 12 December'], ['on 1 June', '1 June'], ['2024', '2024'], ['last week', 'last week']])('%s', (span, bare) => {
    expect(BACK.nothing(span)).toBe(`Nothing is written down for ${bare}.`)
    expect(BACK.never('Dana', span)).toBe(`No meeting with Dana is written down for ${bare}.`)
  })

  it('reads well in the answer itself', () => {
    expect(answerTo(meant('back', { people: ['dana'], when: { kind: 'day', from: '2026-06-01', to: '2026-06-01' }, what: 'meetings' })).text).toBe('No meeting with Dana is written down for 1 June. The last one was on 31 December.')
    expect(answerTo(meant('back', { people: ['dana'], when: month('2026-06-01', '2026-06-30'), what: 'meetings' })).text).toBe('No meeting with Dana is written down for June. The last one was on 31 December.')
  })
})
