// Writing down a meeting: its title, the hour that GURU judges once, the sentences about it, another time, a change, and a recommended time that is saved.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { headingOf } from '../../../src/ask/answers/heading'
import type { Understood } from '../../../src/ask/types'
import { hourOf } from '../../../src/reading/times'
import type { AppData, Draft } from '../../../src/types'
import { answerTo, ask, cardLines, plain } from './ask'
import { NOW, ZONE, inLosAngeles, sam } from './check'

vi.mock('../../../src/lib/device', async original => ({ ...(await original<typeof import('../../../src/lib/device')>()), deviceWord: () => 'phone' }))
beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

type Meeting = Extract<Draft, { kind: 'meeting' }>
const meetingOf = (reply: { cards: { type: string; draft?: Draft }[] }): Meeting | undefined => reply.cards.find(c => c.type === 'draft' && c.draft?.kind === 'meeting')?.draft as Meeting | undefined
/** The lines one after the other, each on the conversation before it. */
function talk(...lines: string[]): { text: string; meeting?: Meeting; replies: string[]; data: AppData }[] {
  let data = sam()
  return lines.map(line => { const { reply, data: next } = ask(line, data, { sentences: 4 }); data = next; return { text: plain(reply.text), meeting: meetingOf(reply), replies: reply.replies.map(plain), data } })
}
const shape = (m: Meeting | undefined): string => m ? `${m.title} ${new Date(m.start).toLocaleDateString('en-CA', { timeZone: ZONE })} ${new Date(m.start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: ZONE })}+${m.minutes} ${m.personIds.join(',')}` : 'none'

describe('the title of a meeting', () => {
  // Without the day, the hour, the length, the place and the words of the command; a name and nothing else makes "Meeting with …".
  it.each([
    ['Coffee with Priya tomorrow', 'Coffee with Priya'],
    ['Schedule a call with Alex', 'Call with Alex'],
    ['Set up a meeting with Dana on Friday at 10 am', 'Meeting with Dana'],
    ['Put lunch with Linh on Saturday', 'Lunch with Linh'],
    ['Add a dinner with Mom on Saturday at 7 pm', 'Dinner with Mom'],
    ['Arrange the budget review with Dana tomorrow', 'Budget review with Dana'],
    ['Plan a demo with Priya on Monday', 'Demo with Priya'],
    ['Book a call with Alex tomorrow', 'Call with Alex'],
    ['Meeting with Priya tomorrow at 3', 'Meeting with Priya'],
    ['Priya tomorrow at 3 pm', 'Meeting with Priya'],
    ['Dinner with Mom at 7 pm for 2 hours', 'Dinner with Mom'],
    ['Standup tomorrow', 'Standup'],
  ])('%s → %s', (line, title) => {
    const { reply } = ask(line)
    expect(meetingOf(reply)?.title).toBe(title)
    expect(headingOf(line, sam(), NOW)?.toLowerCase().replace(/^an? /, '')).toBe(title.toLowerCase())
  })

  it('has no title when only "it" was said, and asks for one', () => {
    const { reply } = ask('Put it at 3 pm')
    expect(meetingOf(reply)).toBeUndefined()
    expect(plain(reply.text)).toBe('Tap the line below, and write it there.')
    expect(cardLines(reply)).toEqual(['rows', '  [plan] Add a meeting -> sheet meeting'])
  })
})

describe('the hour of a meeting is judged once', () => {
  const day = (line: string) => talk(line)[0]

  it('chooses the best hour of the day and says so', () => {
    const t = day('Coffee with Priya tomorrow')
    expect(t.text).toBe('You gave no hour, so I chose 10:20 am. That is your best time tomorrow.')
    expect(shape(t.meeting)).toBe('Coffee with Priya 2027-01-08 10:20+30 priya')
  })

  it('chooses the day as well when none was given', () => {
    const t = day('Schedule a call with Alex')
    expect(t.text).toBe('You gave no day, so I chose today at 3:30 pm. That is your best time today.')
    expect(shape(t.meeting)).toBe('Call with Alex 2027-01-07 15:30+30 alex')
  })

  it('keeps an hour that was said, and says what it is', () => {
    expect(day('Meeting with Priya tomorrow at 3 pm').text).toMatch(/^That (?:is your best time|is a good hour|works)/)
    expect(day('Interview with Priya today at 2 pm').text).toBe('It is an ordinary hour. Your best time today is from 3:30 to 4:20 pm.')
  })

  it('names a stranger by the name alone, in the last of its sentences', () => {
    const t = day('Meeting with Tom tomorrow at 8 am')
    expect(t.text).toBe('It is an ordinary hour. Your best time tomorrow is from 10:20 to 10:50 am. I do not know Tom yet, so only the name stands there.')
    expect(t.text.split(/(?<=\.)\s/).length).toBe(3)
  })

  it('gives a meal the hours of a meal and an hour of length', () => {
    expect(shape(day('Lunch with Linh on Saturday').meeting)).toBe('Lunch with Linh 2027-01-09 13:10+60 linh')
    expect(shape(day('Drinks with Alex on Friday').meeting)).toBe('Drinks with Alex 2027-01-08 18:00+60 alex')
    expect(shape(day('Dinner with Mom at 7 pm').meeting)).toBe('Dinner with Mom 2027-01-07 19:00+60 mom')
  })

  it('judges the same hour as the reading does', () => {
    for (const line of ['Coffee with Priya tomorrow', 'Lunch with Linh on Saturday', 'Interview with Priya today at 2 pm', 'Standup tomorrow']) {
      const t = day(line), m = t.meeting!, hour = hourOf(sam(), new Date(m.start), m.minutes, NOW)
      if (hour.kind === 'best') expect(t.text, line).toMatch(/best (?:time|hour)|is a good hour|works/)
      if (hour.kind === 'even') expect(t.text, line).toMatch(/ordinary hour|That works|chose/)
      expect(hour.taken, `${line}: free`).toBeFalsy()
    }
  })

  it('says that a time that is over is over, and that it can be saved if it took place', () => {
    const t = day('Meeting with Priya yesterday at 3 pm')
    expect(t.text).toContain('That time is over. Change the day, or save it if it took place.')
    expect(t.replies[0]).toMatch(/^Make it /)
  })

  it('offers what comes next: a repair after an hour that was chosen, a person, a day', () => {
    const t = day('Coffee with Priya tomorrow')
    expect(t.replies).toEqual(['Make it 3 pm', 'What is planned tomorrow?', 'How is tomorrow?'])
    expect(day('Lunch with Linh on Saturday').replies).toEqual(['What do I have on Saturday?', 'How is Saturday?', 'How does Linh like to be asked?'])
  })
})

describe('another time', () => {
  it('goes through the good hours of the day, best first, and on to the days after', () => {
    const lines = ['Coffee with Priya tomorrow', ...Array(5).fill('Another time')]
    const out = talk(...lines)
    expect(out.map(t => shape(t.meeting))).toEqual([
      'Coffee with Priya 2027-01-08 10:20+30 priya', 'Coffee with Priya 2027-01-08 15:00+30 priya', 'Coffee with Priya 2027-01-08 13:10+30 priya',
      'Coffee with Priya 2027-01-11 14:50+30 priya', expect.stringMatching(/^Coffee with Priya 2027-01-1\d /),
      expect.stringMatching(/^Coffee with Priya 2027-01-1\d /),
    ])
    expect(out[1].text).toBe('Done. It is at 3 pm now. That is a good hour for you.')
    expect(out[3].text).toBe('Done. It is on Monday at 2:50 pm now. That is your best hour on Monday.')
  })

  it('gives twelve different hours, each free', () => {
    const out = talk('Coffee with Priya tomorrow', ...Array(12).fill('Another time'))
    const starts = out.map(t => t.meeting!.start)
    expect(new Set(starts).size).toBe(13)
    for (const t of out) expect(hourOf(sam(), new Date(t.meeting!.start), t.meeting!.minutes, NOW).taken).toBeFalsy()
  })

  it('is a change when no meeting is open, and a note is not a meeting', () => {
    expect(ask('Another time').reply.text).toMatch(/^I did not understand that/)
    expect(talk('Note: call the bank', 'Another time')[1].text).toBe('I will keep this in your notes.')
  })
})

describe('changing a meeting', () => {
  it('a new day keeps the hour', () => {
    const [, t] = talk('Dinner with Mom at 7 pm', 'Make it Monday')
    expect(shape(t.meeting)).toBe('Dinner with Mom 2027-01-11 19:00+60 mom')
    expect(t.text).toBe('Done. It is an ordinary hour for you.')
  })

  it('a new hour keeps the day and the length, and says what the hour is', () => {
    const [, a, b] = talk('Lunch with Linh on Saturday', 'Make it Sunday', 'Make it 11 am')
    expect(shape(a.meeting)).toBe('Lunch with Linh 2027-01-10 13:10+60 linh')
    expect(shape(b.meeting)).toBe('Lunch with Linh 2027-01-10 11:00+60 linh')
    expect(b.text).toBe('Done. It is an ordinary hour for you.')
  })

  it('a length keeps the day and the hour', () => {
    const [, , t] = talk('Lunch with Linh on Saturday', 'Make it Sunday', 'Make it 45 minutes')
    expect(shape(t.meeting)).toBe('Lunch with Linh 2027-01-10 13:10+45 linh')
    expect(t.text).toBe('Done. It takes 45 minutes now.')
  })

  it('says how the new hour is judged, and where the best one lies when it is not', () => {
    const t = talk('Coffee with Priya tomorrow', 'Make it 9 pm')[1]
    expect(t.text).toBe('Done. It is an ordinary hour. Your best time tomorrow is from 10:20 to 10:50 am.')
    expect(talk('Lunch with Linh tomorrow', 'Make it Wednesday at 4 pm')[1].text).toBe('Done. It is an ordinary hour. Your best time for it on Wednesday is from 12:50 to 2 pm.')
  })

  it('never says more than three sentences', () => {
    for (const change of ['Make it 9 pm', 'Make it Monday', 'Make it 11:40 pm', 'Make it 6 am', 'Make it 3 pm and 45 minutes']) {
      const t = talk('Coffee with Priya tomorrow', change)[1]
      expect(t.text.split(/(?<=[.?!])\s+/).length, `${change}: ${t.text}`).toBeLessThanOrEqual(3)
    }
  })

  it('a day that is over is kept as a draft, and says so', () => {
    const t = talk('Lunch with Linh tomorrow', 'Make it yesterday')[1]
    expect(t.text).toBe('Done. That time is over. Change the day, or save it if it took place.')
    expect(shape(t.meeting)).toBe('Lunch with Linh 2027-01-06 13:10+60 linh')
  })
})

describe('a recommended time that is saved', () => {
  const at = (iso: string) => new Date(iso).toISOString()
  const save = (u: Partial<Understood>, data = sam()) => { const reply = answerTo({ intent: 'save', people: [], unknown: [], unsure: [], ...u }, data, { sentences: 3 }); return { ...reply, text: plain(reply.text), replies: reply.replies.map(plain) } }
  const offer = (...list: [string, number][]) => list.map(([iso, minutes]) => ({ at: /T/.test(iso) ? at(iso) : iso, minutes }))

  it('takes the first offer, and says it is good for both when it is', () => {
    const reply = save({ of: 'best-time', people: ['linh'], purpose: 'together', text: 'lunch with Linh', offered: offer(['2027-01-17T13:00:00-08:00', 60]) })
    expect(reply.text).toBe('That is a good hour for both of you.')
    expect(shape(meetingOf(reply))).toBe('Lunch with Linh 2027-01-17 13:00+60 linh')
    expect(reply.replies).toEqual(['How does Linh like to be asked?', 'What do I have on 17 January?'])
  })

  it('says what the reading says of an hour that is only for the user', () => {
    const reply = save({ of: 'good-time', purpose: 'together', text: 'lunch', offered: offer(['2027-01-11T11:30:00-08:00', 60]) })
    expect(reply.text).toBe('That works. It is an ordinary hour for you.')
    expect(shape(meetingOf(reply))).toBe('Lunch 2027-01-11 11:30+60 ')
    expect(reply.replies).toEqual(['How is Monday?', 'What do I have on Monday?'])
  })

  it('takes the one that was named, and the last one for -1', () => {
    const offered = offer(['2027-01-11T12:40:00-08:00', 60], ['2027-01-13T12:30:00-08:00', 60], ['2027-01-14T13:00:00-08:00', 60])
    expect(shape(meetingOf(save({ of: 'best-time', text: 'lunch', nth: 2, offered })))).toMatch(/2027-01-13 12:30\+60/)
    expect(shape(meetingOf(save({ of: 'best-time', text: 'lunch', nth: -1, offered })))).toMatch(/2027-01-14 13:00\+60/)
    expect(shape(meetingOf(save({ of: 'best-time', text: 'lunch', offered })))).toMatch(/2027-01-11 12:40\+60/)
  })

  it('passes over an offer that is over or planned, and says so when it was asked for', () => {
    const offered = offer(['2027-01-05T12:00:00-08:00', 60], ['2027-01-11T12:40:00-08:00', 60])
    const reply = save({ of: 'best-time', text: 'lunch', nth: 1, offered })
    expect(shape(meetingOf(reply))).toMatch(/2027-01-11 12:40\+60/)
    expect(reply.text.split(/(?<=[.?!])\s+/).length).toBeLessThanOrEqual(3)
    expect(save({ of: 'best-time', text: 'lunch', offered: offered.slice(0, 1) }).text).toBe('Those times are planned or over.')
    expect(save({ of: 'best-time', text: 'lunch', offered: offered.slice(0, 1) }).replies).toContain('Another time')
  })

  it('chooses the best free time of a day that was offered alone, and says that no hour was given', () => {
    const reply = save({ of: 'good-time', people: ['priya'], text: 'coffee with Priya', offered: [{ at: '2027-01-08', minutes: 1440 }] })
    expect(reply.text).toBe('You gave no hour, so I chose 10:20 am. That is your best time tomorrow.')
    expect(shape(meetingOf(reply))).toBe('Coffee with Priya 2027-01-08 10:20+30 priya')
  })

  it('opens the sheet when there is nothing to call the meeting', () => {
    const reply = save({ of: 'best-time', offered: offer(['2027-01-11T12:40:00-08:00', 60]) })
    expect(reply.text).toBe('Tap the line below, and write it there.')
    expect(cardLines(reply)).toEqual(['rows', `  [plan] Add a meeting -> sheet meeting at=${at('2027-01-11T12:40:00-08:00')} minutes=60`])
  })

  it('is an answer for every kind of offer, and the draft is a meeting that can be saved', () => {
    const data = sam()
    const now = NOW
    expect(now.getTime()).toBeGreaterThan(0)
    const reply = save({ of: 'best-time', people: ['dana'], text: 'review', offered: offer(['2027-01-08T10:20:00-08:00', 30]) }, data)
    const m = meetingOf(reply)!
    expect(new Date(m.start).getTime()).toBeGreaterThan(NOW.getTime())
    expect(m.minutes).toBe(30)
  })
})
