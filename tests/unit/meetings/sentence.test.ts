import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { asTitle, readSentence, type SentenceInput } from '../../../src/engine/sentence'
import { hhmm, isoDate } from '../../../src/engine/dates'

const now = new Date(2027, 0, 7, 14, 8)
const people = [
  ['minh', 'Minh Tran'],
  ['dana', 'Dana Wells'],
  ['mom', 'Mom'],
  ['hoa', 'Hoà Nguyễn'],
  ['linh', 'Nguyễn Linh'],
  ['may', 'May'],
  ['mark', 'Mark'],
  ['will', 'Will'],
  ['sun', 'Sun'],
  ['march', 'March'],
].map(([id, name]) => ({ id, name }))
const input: SentenceInput = { now, people, dayFirst: true, waking: [7, 22], workHours: [9, 17] }
const cases: [string, string, string, string, number, string[]?, string?][] = [
  ['Budget review with Minh tomorrow 2:30pm for 30 min', 'Budget review', '2027-01-08', '14:30', 30, ['minh']],
  ['meeting Minh tomorrow 9h', 'meeting Minh', '2027-01-08', '09:00', 30, ['minh']],
  ['lunch Dana Fri 12', 'lunch Dana', '2027-01-08', '12:00', 30, ['dana']],
  ['call mom tonight 8', 'call mom', '2027-01-07', '20:00', 30, ['mom']],
  ['Call Mom at 6', 'Call Mom', '2027-01-07', '18:00', 30, ['mom']],
  ['Review tomorrow at 14:30', 'Review', '2027-01-08', '14:30', 30],
  ['Review tomorrow 14h30', 'Review', '2027-01-08', '14:30', 30],
  ['Review tomorrow at 3', 'Review', '2027-01-08', '15:00', 30],
  ['Lunch tomorrow noon', 'Lunch', '2027-01-08', '12:00', 30],
  ['Review tomorrow from 2 to 3:30', 'Review', '2027-01-08', '14:00', 90],
  ['Review in an hour', 'Review', '2027-01-07', '15:08', 30],
  ['Review tomorrow 2pm for 45 min', 'Review', '2027-01-08', '14:00', 45],
  ['Review tomorrow 2pm 1h', 'Review', '2027-01-08', '14:00', 60],
  ['Review tomorrow 2pm an hour and a half', 'Review', '2027-01-08', '14:00', 90],
  ['Review tomorrow 2pm for an hour', 'Review', '2027-01-08', '14:00', 60],
  ['Review yesterday at 3', 'Review', '2027-01-06', '15:00', 30],
  ['Coffee with Hoà tomorrow 9am', 'Coffee', '2027-01-08', '09:00', 30, ['hoa']],
  ['Coffee with Hoa tomorrow 9am', 'Coffee', '2027-01-08', '09:00', 30, ['hoa']],
  ['Coffee with HOA tomorrow 9am', 'Coffee', '2027-01-08', '09:00', 30, ['hoa']],
  ['Meet with Nguyễn Linh tomorrow 9am', 'Meet', '2027-01-08', '09:00', 30, ['linh']],
  ['Meet with Nguyen Linh tomorrow 9am', 'Meet', '2027-01-08', '09:00', 30, ['linh']],
  ['Coffee with Linh tomorrow 9am', 'Coffee', '2027-01-08', '09:00', 30, ['linh']],
  ['Call with May tomorrow 9am', 'Call', '2027-01-08', '09:00', 30, ['may']],
  ['Call with Mark tomorrow 9am', 'Call', '2027-01-08', '09:00', 30, ['mark']],
  ['Call with Will tomorrow 9am', 'Call', '2027-01-08', '09:00', 30, ['will']],
  ['Call with Sun tomorrow 9am', 'Call', '2027-01-08', '09:00', 30, ['sun']],
  ['Call with March tomorrow 9am', 'Call', '2027-01-08', '09:00', 30, ['march']],
  ['Will review tomorrow 9am', 'Will review', '2027-01-08', '09:00', 30, []],
  ['Review at room 4 tomorrow 9am', 'Review', '2027-01-08', '09:00', 30, [], 'room 4'],
  ['Review tomorrow 9am in room 4', 'Review', '2027-01-08', '09:00', 30, [], 'room 4'],
  ['Coffee with Kim tomorrow 9am', 'Coffee with Kim', '2027-01-08', '09:00', 30],
  ['Coffee with Kim Ngo tomorrow 9am', 'Coffee with Kim Ngo', '2027-01-08', '09:00', 30],
  ['Review "March 3" tomorrow 9am', 'Review "March 3"', '2027-01-08', '09:00', 30],
  ['Review tomorrow at 09:15', 'Review', '2027-01-08', '09:15', 30],
  ['Review tomorrow 16:45', 'Review', '2027-01-08', '16:45', 30],
  ['Review tomorrow 7am', 'Review', '2027-01-08', '07:00', 30],
  ['Review tomorrow 7pm', 'Review', '2027-01-08', '19:00', 30],
  ['Review tomorrow 12am', 'Review', '2027-01-08', '00:00', 30],
  ['Review tomorrow 12pm', 'Review', '2027-01-08', '12:00', 30],
  ['Review tomorrow midnight', 'Review', '2027-01-08', '00:00', 30],
  ['Dinner tomorrow at 7', 'Dinner', '2027-01-08', '19:00', 30],
  ['Drinks tomorrow at 8', 'Drinks', '2027-01-08', '20:00', 30],
  ['Review tomorrow evening at 6', 'Review', '2027-01-08', '18:00', 30],
  ['Review today at 4pm', 'Review', '2027-01-07', '16:00', 30],
  ['Review at 9am', 'Review', '2027-01-08', '09:00', 30],
  ['Review Friday 9am', 'Review', '2027-01-08', '09:00', 30],
  ['Review Monday 9am', 'Review', '2027-01-11', '09:00', 30],
  ['Review Saturday 9am', 'Review', '2027-01-09', '09:00', 30],
  ['Review Sunday 9am', 'Review', '2027-01-10', '09:00', 30],
  ['Review Tuesday 9am', 'Review', '2027-01-12', '09:00', 30],
  ['Review Wednesday 9am', 'Review', '2027-01-13', '09:00', 30],
  ['Review next week Monday 9am', 'Review', '2027-01-11', '09:00', 30],
  ['Review 8 January 2027 9am', 'Review', '2027-01-08', '09:00', 30],
  ['Review 2027-01-08 9am', 'Review', '2027-01-08', '09:00', 30],
  ['Review 3/4 9am', 'Review', '2027-04-03', '09:00', 30],
  ['Review tomorrow 9am for 15 minutes', 'Review', '2027-01-08', '09:00', 15],
  ['Review tomorrow 9am for 2 hours', 'Review', '2027-01-08', '09:00', 120],
  ['Review tomorrow 9am for 1.5 hours', 'Review', '2027-01-08', '09:00', 90],
  ['Review tomorrow 9am for 1h 15min', 'Review', '2027-01-08', '09:00', 75],
  ['Review tomorrow 9am for 90 mins', 'Review', '2027-01-08', '09:00', 90],
  ['Discuss phase 2 with Dana tomorrow 3pm', 'Discuss phase 2', '2027-01-08', '15:00', 30, ['dana']],
  ['Budget v4 with Minh Tran tomorrow 3pm', 'Budget v4', '2027-01-08', '15:00', 30, ['minh']],
  ['Review tomorrow 9h30', 'Review', '2027-01-08', '09:30', 30],
  ['Review tomorrow 18h', 'Review', '2027-01-08', '18:00', 30],
  ['Review Thursday at 3', 'Review', '2027-01-07', '15:00', 30],
  ['Review Thursday at 9', 'Review', '2027-01-14', '09:00', 30],
  ['Budget with Minh and Dana tomorrow 3pm', 'Budget', '2027-01-08', '15:00', 30, ['minh', 'dana']],
]
describe('one typed line', () => {
  it.each(cases)('%s', (line, title, date, time, minutes, ids, place) => {
    const result = readSentence(line, input)
    expect({
      title: result.title,
      date: isoDate(result.start),
      time: hhmm(result.start),
      minutes: result.minutes,
    }).toEqual({ title, date, time, minutes })
    if (ids) expect(result.attendeeIds).toEqual(ids)
    if (place) expect(result.place).toBe(place)
  })
  it('uses the reader’s month-first order', () => {
    expect(isoDate(readSentence('Review 3/4 9am', { ...input, dayFirst: false }).start)).toBe('2027-03-04')
  })
  it('asks which Minh and keeps the unconfirmed words', () => {
    const result = readSentence('Coffee with Minh tomorrow 9am', {
      ...input,
      people: [...people, { id: 'other', name: 'Minh Le' }],
    })
    expect(result.ambiguous).toEqual([{ name: 'Minh', ids: ['minh', 'other'] }])
    expect(result.attendeeIds).toEqual([])
    expect(result.title).toBe('Coffee with Minh')
  })
  it('keeps unknown names until the user adds them', () => {
    expect(readSentence('Coffee with Kim tomorrow 9am', input).unknown).toEqual(['Kim'])
  })
  it('asks about an unknown call name without losing the title', () => {
    const result = readSentence('Call Kim tomorrow 9am', input)
    expect(result.unknown).toEqual(['Kim'])
    expect(result.title).toBe('Call Kim')
  })
  it('keeps a day without inventing a spoken time', () => {
    const result = readSentence('Review tomorrow', input)
    expect(result.title).toBe('Review')
    expect(isoDate(result.start)).toBe('2027-01-08')
    expect(result.said).toMatchObject({ day: true, time: false })
    expect(result.minutes).toBe(30)
  })
  it('still finds an hour ahead when the working day is over', () => {
    const late = new Date(2027, 0, 7, 20)
    const result = readSentence('Call Mom today', { ...input, now: late })
    expect(result.start > late).toBe(true)
    expect(isoDate(result.start)).toBe('2027-01-07')
    expect(result.said.time).toBe(false)
  })
  it('chooses a free future hour, without claiming the user said it', () => {
    const start = new Date(2027, 0, 7, 15)
    const result = readSentence('Coffee with Dana', {
      ...input,
      windows: [{ start, end: new Date(2027, 0, 7, 17), kind: 'best' }],
      busy: [{ start, end: new Date(2027, 0, 7, 16) }],
    })
    expect(result.start).toEqual(new Date(2027, 0, 7, 16))
    expect(result.said.time).toBe(false)
    expect(result.said.day).toBe(false)
  })
  it.each([
    [2027, 2, 13, 14, '2027-03-14'],
    [2027, 10, 6, 14, '2027-11-07'],
    [2027, 11, 31, 14, '2028-01-01'],
  ])('keeps calendar days across clock changes and year end %s/%s/%s', (y, m, d, h, date) => {
    const result = readSentence('Review tomorrow 9am', {
      ...input,
      now: new Date(Number(y), Number(m), Number(d), Number(h)),
    })
    expect(isoDate(result.start)).toBe(date)
    expect(hhmm(result.start)).toBe('09:00')
  })
})

const everydayPeople = [...people, { id: 'priya', name: 'Priya' }, { id: 'alex', name: 'Alex' }]
const everyday = { ...input, people: everydayPeople, dayFirst: false }
type Example = [string, string, string, string | null, string[], string[], string, number?]
const supplied: Example[] = [
  ['Dinner with Linh in two weeks', 'Dinner', '2027-01-21', null, ['linh'], [], ''],
  ['Meet Dana in a week', 'Meet Dana', '2027-01-14', null, ['dana'], [], ''],
  ['Trip planning in May', 'Trip planning', '2027-05-03', null, [], [], ''],
  ['Birthday dinner for Mom on 2 May at 7pm', 'Birthday dinner for Mom', '2027-05-02', '19:00', ['mom'], [], ''],
  [
    'Lunch with Priya and Alex on Friday at noon at Phở 24',
    'Lunch',
    '2027-01-08',
    '12:00',
    ['priya', 'alex'],
    [],
    'Phở 24',
  ],
  ['Lunch in the office with Minh tomorrow 12', 'Lunch', '2027-01-08', '12:00', ['minh'], [], 'the office'],
  ['Visit Grandma in Hanoi next Saturday', 'Visit Grandma', '2027-01-16', null, [], ['Grandma'], 'Hanoi'],
  [
    'Parent teacher meeting Wednesday 4:15pm at Lincoln School',
    'Parent teacher meeting',
    '2027-01-13',
    '16:15',
    [],
    [],
    'Lincoln School',
  ],
  [
    'Interview with Kim Nguyen next Thursday 11-12',
    'Interview with Kim Nguyen',
    '2027-01-14',
    '11:00',
    [],
    ['Kim Nguyen'],
    '',
    60,
  ],
  ['Call with the bank on Tuesday morning', 'Call with the bank', '2027-01-12', null, [], [], ''],
  [
    'Talk to Dana about the budget in the afternoon',
    'Talk to Dana about the budget',
    '2027-01-07',
    null,
    ['dana'],
    [],
    '',
  ],
  ['Standup every Monday 9am', 'Standup', '2027-01-11', '09:00', [], [], ''],
  ['Call mum at half past 2', 'Call mum', '2027-01-07', '14:30', [], [], ''],
  ['Payday on the 15th', 'Payday', '2027-01-15', null, [], [], ''],
  ['Coffee with Priya this afternoon', 'Coffee', '2027-01-07', null, ['priya'], [], ''],
  ['School concert 21.1. 18:00', 'School concert', '2027-01-21', '18:00', [], [], ''],
  ['Team meeting Monday 9 to 10:30 in room B2', 'Team meeting', '2027-01-11', '09:00', [], [], 'room B2', 90],
  ['Meet Linh at 7', 'Meet Linh', '2027-01-07', '19:00', ['linh'], [], ''],
  ['Send the report to Minh by Friday', 'Send the report to Minh', '2027-01-08', null, ['minh'], [], ''],
  ['Exam on 3/4 at 9', 'Exam', '2027-03-04', '09:00', [], [], ''],
  ['Meeting with Dana and Anna tomorrow at 2', 'Meeting with Anna', '2027-01-08', '14:00', ['dana'], ['Anna'], ''],
  ['Call Dr. Nguyen on 12 January at 10:15', 'Call Dr. Nguyen', '2027-01-12', '10:15', [], ['Dr. Nguyen'], ''],
  ['Swim with the kids Sunday at 10', 'Swim with the kids', '2027-01-10', '10:00', [], [], ''],
  ['Review with my boss tomorrow at 11', 'Review with my boss', '2027-01-08', '11:00', [], [], ''],
  [
    'Meeting with Dana at 3 tomorrow about the May budget',
    'Meeting about the May budget',
    '2027-01-08',
    '15:00',
    ['dana'],
    [],
    '',
  ],
  ['Dana, Thursday, 3pm, rates', 'Dana, rates', '2027-01-07', '15:00', ['dana'], [], ''],
]
describe('everyday sentence review', () => {
  it.each(supplied)('%s', (line, title, date, time, ids, unknown, place, minutes = 30) => {
    const result = readSentence(line, everyday)
    expect({
      title: result.title,
      date: isoDate(result.start),
      ids: result.attendeeIds,
      unknown: result.unknown,
      place: result.place,
      minutes: result.minutes,
    }).toEqual({ title, date, ids, unknown, place, minutes })
    expect(result.said.time).toBe(time !== null)
    if (time) expect(hhmm(result.start)).toBe(time)
    if (line.includes('morning')) expect(result.start.getHours()).toBeLessThan(12)
    if (line.includes('afternoon')) expect(result.start.getHours()).toBeGreaterThanOrEqual(12)
    if (line === 'Trip planning in May') expect(result.said.day).toBe(false)
    expect(result.repeats).toBe(line.includes('every Monday'))
  })
  it('reads dotted dates independently of region and slash dates with the region', () => {
    expect(isoDate(readSentence('School concert 21.1. 18:00', { ...everyday, dayFirst: true }).start)).toBe(
      '2027-01-21',
    )
    expect(isoDate(readSentence('Exam on 3/4 at 9', { ...everyday, dayFirst: true }).start)).toBe('2027-04-03')
  })
})

// Read each output before retaining these thirty real phone-entry examples.
const phone: Example[] = [
  ['lunch with dana tmrw 1pm', 'lunch', '2027-01-08', '13:00', ['dana'], [], ''],
  ['dentist fri 9', 'dentist', '2027-01-08', '09:00', [], [], ''],
  ['Meet Nguyễn Văn Nam tomorrow 10am', 'Meet Nguyễn Văn Nam', '2027-01-08', '10:00', [], ['Nguyễn Văn Nam'], ''],
  ['Phase 2 review Monday 10', 'Phase 2 review', '2027-01-11', '10:00', [], [], ''],
  ['Dinner at 12 Oak Street tomorrow 7pm', 'Dinner', '2027-01-08', '19:00', [], [], '12 Oak Street'],
  ['Budget at 3pm tomorrow with Dana', 'Budget', '2027-01-08', '15:00', ['dana'], [], ''],
  ['Dana', 'Dana', '2027-01-07', null, ['dana'], [], ''],
  ['3pm', '', '2027-01-07', '15:00', [], [], ''],
  ['asap', 'asap', '2027-01-07', null, [], [], ''],
  ['coffee with priya tomorrow noon', 'coffee', '2027-01-08', '12:00', ['priya'], [], ''],
  ['call Minh tonight 11pm', 'call Minh', '2027-01-07', '23:00', ['minh'], [], ''],
  ['Ask Mrs. Lee Friday 10am', 'Ask Mrs. Lee', '2027-01-08', '10:00', [], ['Mrs. Lee'], ''],
  ['Email Alex tomorrow 9:15', 'Email Alex', '2027-01-08', '09:15', ['alex'], [], ''],
  ['Text Kim Friday 4pm', 'Text Kim', '2027-01-08', '16:00', [], ['Kim'], ''],
  ['Visit our parents Sunday 11am', 'Visit our parents', '2027-01-10', '11:00', [], [], ''],
  ['Review "May 5 at 3" with Dana tomorrow 9am', 'Review "May 5 at 3"', '2027-01-08', '09:00', ['dana'], [], ''],
  ['Lunch with May Friday noon', 'Lunch', '2027-01-08', '12:00', ['may'], [], ''],
  ['Meeting in May with Dana', 'Meeting', '2027-05-03', null, ['dana'], [], ''],
  ['Meet May at 4', 'Meet May', '2027-01-07', '16:00', ['may'], [], ''],
  ['Plan in the office tomorrow morning', 'Plan', '2027-01-08', null, [], [], 'the office'],
  ['Coffee at Google Friday 10am', 'Coffee', '2027-01-08', '10:00', [], [], 'Google'],
  ['Dinner at Linh’s place Saturday 7pm', 'Dinner', '2027-01-09', '19:00', [], [], 'Linh’s place'],
  [
    'Meet Dana, Minh and Priya Friday 3pm',
    'Meet Dana, Minh and Priya',
    '2027-01-08',
    '15:00',
    ['dana', 'minh', 'priya'],
    [],
    '',
  ],
  ['Phase 2 review tomorrow for 45 min', 'Phase 2 review', '2027-01-08', null, [], [], '', 45],
  ['coffee tomorrow quarter past 3', 'coffee', '2027-01-08', '15:15', [], [], ''],
  ['call tomorrow quarter to 4', 'call', '2027-01-08', '15:45', [], [], ''],
  ['Review Friday evening', 'Review', '2027-01-08', null, [], [], ''],
  ['School pickup tomorrow 16:20 at gate 2', 'School pickup', '2027-01-08', '16:20', [], [], 'gate 2'],
  ['Review with the team tomorrow 10am', 'Review with the team', '2027-01-08', '10:00', [], [], ''],
  ['Lunch with Nguyen Van Nam tmrw 12', 'Lunch with Nguyen Van Nam', '2027-01-08', '12:00', [], ['Nguyen Van Nam'], ''],
]
it.each(phone)('phone: %s', (line, title, date, time, ids, unknown, place, minutes = 30) => {
  const r = readSentence(line, everyday)
  expect({
    title: r.title,
    date: isoDate(r.start),
    ids: r.attendeeIds,
    unknown: r.unknown,
    place: r.place,
    minutes: r.minutes,
  }).toEqual({ title, date, ids, unknown, place, minutes })
  expect(Number.isFinite(+r.start)).toBe(true)
  expect(r.said.time).toBe(time !== null)
  if (time) expect(hhmm(r.start)).toBe(time)
})
it.each([
  ['3-4pm tomorrow', '', '2027-01-08', '15:00', 60, [], ''],
  ['from 3 to 4', '', '2027-01-07', '15:00', 60, [], ''],
  ['from 9 until noon', '', '2027-01-08', '09:00', 180, [], ''],
  ['12 January 10:00-11:30', '', '2027-01-12', '10:00', 90, [], ''],
  [
    'Jan 20 1:30pm-3pm with Dana, Minh and Priya in the big room',
    '',
    '2027-01-20',
    '13:30',
    90,
    ['dana', 'minh', 'priya'],
    'the big room',
  ],
  ["Dinner at Linh's place tomorrow 7pm", 'Dinner', '2027-01-08', '19:00', 30, [], "Linh's place"],
  ["Table for 4 at Luigi's on Saturday at 8", 'Table for 4', '2027-01-09', '20:00', 30, [], "Luigi's"],
  ['Yesterday lunch with Priya at 12', 'lunch', '2027-01-06', '12:00', 30, ['priya'], ''],
] as [string, string, string, string, number, string[], string][])(
  'keeps: %s',
  (line, title, date, time, minutes, ids, place) => {
    const r = readSentence(line, everyday)
    expect({
      title: r.title,
      date: isoDate(r.start),
      time: hhmm(r.start),
      minutes: r.minutes,
      ids: r.attendeeIds,
      place: r.place,
    }).toEqual({ title, date, time, minutes, ids, place })
  },
)
describe('saved hours with minutes and midnight', () => {
  const overnight = { ...everyday, waking: [7, 1] as [number, number], workHours: [22, 6] as [number, number] }
  it.each([
    ['Dana at 3', '15:00'],
    ['Dana at 11', '23:00'],
    ['Dana at 0:30', '00:30'],
    ['Dana at 2', '14:00'],
  ])('reads the next awake hour: %s', (line, time) => {
    const r = readSentence(line, overnight)
    expect(hhmm(r.start)).toBe(time)
    expect(isoDate(r.start)).toBe(time === '00:30' || time === '14:00' ? '2027-01-08' : '2027-01-07')
  })
  it('finds a free late slot through midnight and rejects sleeping hours', () => {
    const r = readSentence('Dana today', {
      ...overnight,
      now: new Date(2027, 0, 7, 23, 45),
      busy: [{ start: new Date(2027, 0, 7, 23, 45), end: new Date(2027, 0, 8, 0, 15) }],
    })
    expect(r.start).toEqual(new Date(2027, 0, 8, 0, 15))
    expect(r.said.time).toBe(false)
    const early = readSentence('Dana', { ...overnight, now: new Date(2027, 0, 8, 0, 5) })
    expect(early.start).toEqual(new Date(2027, 0, 8, 0, 10))
    const asleep = readSentence('Dana', { ...overnight, now: new Date(2027, 0, 8, 1, 5), workHours: [9, 17] })
    expect(asleep.start).toEqual(new Date(2027, 0, 8, 9))
  })
  it('keeps a said day when the remaining fractional awake slot is too short', () => {
    const r = readSentence('Dana today', {
      ...everyday,
      now: new Date(2027, 0, 7, 22, 20),
      waking: [6.5, 22.75],
      workHours: [9, 17],
    })
    expect(r.start).toEqual(new Date(2027, 0, 7, 9))
    expect(r.said.time).toBe(false)
  })
})

it('keeps a month at its first working day in the future', () => {
  const r = readSentence('Trip in May', { ...everyday, now: new Date(2027, 4, 10, 14) })
  expect(isoDate(r.start)).toBe('2028-05-01')
  expect(r.said.day).toBe(false)
  expect(isoDate(readSentence('Trip in May', { ...everyday, workdays: [0] }).start)).toBe('2027-05-02')
})

it.each([
  ['tomorrow', '2027-01-08'],
  ['Friday', '2027-01-08'],
  ['Sunday', '2027-01-10'],
])('reads a day on its own: %s', (line, date) => {
  const r = readSentence(line, everyday)
  expect(r.title).toBe('')
  expect(isoDate(r.start)).toBe(date)
  expect(r.said).toMatchObject({ day: true, time: false })
})
it.each([
  ["at Linh's place", "Linh's place"],
  ['at Google', 'Google'],
])('reads a place on its own: %s', (line, place) => {
  const r = readSentence(line, everyday)
  expect(r.title).toBe('')
  expect(r.place).toBe(place)
  expect(r.attendeeIds).toEqual([])
})
it('reads a 24-hour clock on its own', () => {
  const r = readSentence('14h30', everyday)
  expect(r.title).toBe('')
  expect(hhmm(r.start)).toBe('14:30')
  expect(r.said.time).toBe(true)
})

import { lines } from './lines'
import { wordOwners } from '../../../src/engine/sentence'
import { truthInput, nameInput } from './lines'

describe('the supplied truth table', () => {
  it.each(lines)('%s', (line, title, ids, day, time, minutes, place, unknown, flags) => {
    const r = readSentence(line, truthInput),
      list = (s: string) => (s === '-' ? [] : s.split(','))
    expect({
      title: r.title,
      people: r.attendeeIds,
      day: isoDate(r.start),
      time: r.said.time ? hhmm(r.start) : '-',
      minutes: r.minutes,
      place: r.place,
      unknown: r.unknown,
      flags: [...(r.said.day ? ['day'] : []), ...(r.repeats ? ['repeats'] : [])],
    }).toEqual({
      title: title === '-' ? '' : title,
      people: list(ids),
      day,
      time,
      minutes: Number(minutes),
      place: place === '-' ? '' : place,
      unknown: list(unknown),
      flags: list(flags),
    })
    const owned = wordOwners(line, truthInput)
    expect(owned.map((w) => line.slice(w.from, w.to))).toEqual(owned.map((w) => w.text))
    for (let i = 0; i < owned.length; i++) {
      expect(owned[i].owner).toBeTruthy()
      if (i) expect(owned[i].from).toBeGreaterThanOrEqual(owned[i - 1].to)
      if (owned[i].owner === 'title') expect(r.title.toLowerCase()).toContain(owned[i].text.toLowerCase())
    }
  })
})

const fresh: [string, string, string, string, number, string, string[]][] = [
  ['sync @3pm', 'sync', '2027-01-07', '15:00', 30, '', []],
  ['catchup fri 3 p.m.', 'catchup', '2027-01-08', '15:00', 30, '', []],
  ['quick call tomorrow at 930', 'quick call', '2027-01-08', '09:30', 30, '', []],
  ['hang out with Dana tomorrow evening', 'hang out', '2027-01-08', '18:00', 30, '', ['dana']],
  ['coffee with May next Tuesday 10am', 'coffee', '2027-01-12', '10:00', 30, '', ['may']],
  ['May 3pm', 'May', '2027-01-07', '15:00', 30, '', ['may']],
  ['standup tomorrow from 9 until noon', 'standup', '2027-01-08', '09:00', 180, '', []],
  ['planning tomorrow 11 to 2pm', 'planning', '2027-01-08', '11:00', 180, '', []],
  ['review tomorrow 9am to 10am ET', 'review', '2027-01-08', '06:00', 60, '', []],
  ['demo tomorrow 5pm XYZ', 'demo XYZ', '2027-01-08', '17:00', 30, '', []],
  ['prep tomorrow for half an hour at noon', 'prep', '2027-01-08', '12:00', 30, '', []],
  ['90-minute call with Minh Friday at 2', 'call', '2027-01-08', '14:00', 90, '', ['minh']],
  ['2-hour workshop tomorrow at 10', 'workshop', '2027-01-08', '10:00', 120, '', []],
  ['dinner tomorrow at 8 at 12 Oak Street', 'dinner', '2027-01-08', '20:00', 30, '12 Oak Street', []],
  ['call with Priya via Google Meet tomorrow 4pm', 'call', '2027-01-08', '16:00', 30, 'Google Meet', ['priya']],
  ['meet with Dana tomorrow 10 at home', 'meet', '2027-01-08', '10:00', 30, 'home', ['dana']],
  ['check in with Dr. Anna Lee tomorrow noon', 'check in with Dr. Anna Lee', '2027-01-08', '12:00', 30, '', []],
  ['read 12 pages Friday at 3', 'read 12 pages', '2027-01-08', '15:00', 30, '', []],
  ['offer 20% tomorrow at 11', 'offer 20%', '2027-01-08', '11:00', 30, '', []],
  ['budget $300 Friday at 4', 'budget $300', '2027-01-08', '16:00', 30, '', []],
  ['review "May 5" tomorrow at 2', 'review "May 5"', '2027-01-08', '14:00', 30, '', []],
  ['lunch with Dana after tomorrow at 12', 'lunch after', '2027-01-08', '12:00', 30, '', ['dana']],
  ['movie tomorrow night at 8', 'movie', '2027-01-08', '20:00', 30, '', []],
  ['Morning run tomorrow 6:30', 'Morning run', '2027-01-08', '06:30', 30, '', []],
  ['Afternoon tea with Linh Sunday at 3', 'Afternoon tea', '2027-01-10', '15:00', 30, '', ['linh']],
  ['hẹn với Minh ngày mai lúc 14h', 'hẹn', '2027-01-08', '14:00', 30, '', ['minh']],
  ['gặp Dana sáng mai lúc 9 giờ', 'gặp Dana', '2027-01-08', '09:00', 30, '', ['dana']],
  ['Ăn tối thứ bảy lúc 7 giờ', 'Ăn tối', '2027-01-09', '19:00', 30, '', []],
  ['hop voi Linh thu hai luc 14h', 'hop', '2027-01-11', '14:00', 30, '', ['linh']],
  ['nhắn Priya ngày mai 3 giờ chiều', 'nhắn Priya', '2027-01-08', '15:00', 30, '', ['priya']],
]
it.each(fresh)('friend entry reviewed by hand: %s', (line, title, day, time, minutes, place, people) => {
  const r = readSentence(line, truthInput)
  expect({
    title: r.title,
    day: isoDate(r.start),
    time: hhmm(r.start),
    minutes: r.minutes,
    place: r.place,
    people: r.attendeeIds,
  }).toEqual({ title, day, time, minutes, place, people })
})
it.each([
  ['boss', 'my manager'],
  ['client', 'my client'],
  ['investor', 'my investor'],
  ['coworker', 'my coworker'],
  ['co-founder', 'my co-founder'],
  ['partner', 'my wife'],
])('uses the unique role %s', (role, name) => {
  const r = readSentence('Review with ' + name + ' tomorrow at 3', {
    ...truthInput,
    people: [{ id: 'known', name: 'Known Person', role }],
  })
  expect(r.title).toBe('Review')
  expect(r.attendeeIds).toEqual(['known'])
  const ambiguous = readSentence('Review with ' + name + ' tomorrow at 3', {
    ...truthInput,
    people: [
      { id: 'a', name: 'A Person', role },
      { id: 'b', name: 'B Person', role },
    ],
  })
  expect(ambiguous.attendeeIds).toEqual([])
  expect(ambiguous.ambiguous).toHaveLength(1)
})

it.each([
  ['hop ngay 12/1 9h', 'hop', '2027-01-12', '09:00'],
  ['Call mai tomorrow at 9am', 'Call mai', '2027-01-08', '09:00'],
  ['Exercise 2h', 'Exercise', '2027-01-07', null],
  ['Review tomorrow 2028', 'Review 2028', '2027-01-08', null],
  ['Review 29 February at 9am', 'Review', '2028-02-29', '09:00'],
  ['standup every weekday at 9am', 'standup', '2027-01-08', '09:00'],
  ['hop 3 gio 12/1', 'hop', '2027-01-12', '15:00'],
] as [string, string, string, string | null][])(
  'keeps a calendar boundary meaningful: %s',
  (line, title, date, time) => {
    const r = readSentence(line, truthInput)
    expect(r.title).toBe(title)
    expect(isoDate(r.start)).toBe(date)
    expect(r.said.time).toBe(time !== null)
    if (time) expect(hhmm(r.start)).toBe(time)
  },
)
it('starts the next weekday occurrence after a Friday hour has passed', () => {
  const r = readSentence('standup every weekday at 9am', { ...truthInput, now: new Date(2027, 0, 8, 14) })
  expect(isoDate(r.start)).toBe('2027-01-11')
})
it('keeps exact relative clocks at minute precision', () => {
  const r = readSentence('Call Dana in 20 minutes', { ...truthInput, now: new Date(2027, 0, 7, 14, 8, 37) })
  expect(r.start).toEqual(new Date(2027, 0, 7, 14, 28))
})

it('keeps full names clear before a verb and handles an empty workday preference', () => {
  const named = readSentence('Will Chen call tomorrow 3pm', truthInput)
  expect(named.attendeeIds).toEqual(['will'])
  expect(named.title).toBe('Will Chen call')
  const r = readSentence('Standup every weekday at 9am', { ...truthInput, workdays: [] })
  expect(isoDate(r.start)).toBe('2027-01-08')
})

it.each([
  ['Version 2.1 tomorrow at 3', 'Version 2.1', '2027-01-08', '15:00'],
  ['Review tomorrow 4m at 3', 'Review 4m', '2027-01-08', '15:00'],
  ['Call Dana 4pm ET', 'Call Dana', '2027-01-08', '13:00'],
  ['Call Dana Thursday 4pm ET', 'Call Dana', '2027-01-14', '13:00'],
  ['Call every Tuesday and Thursday 4pm ET', 'Call', '2027-01-12', '13:00'],
])('keeps clock boundaries after units and zone conversion: %s', (line, title, date, time) => {
  const r = readSentence(line, truthInput)
  expect({ title: r.title, date: isoDate(r.start), time: hhmm(r.start) }).toEqual({ title, date, time })
})

it('uses the other clear hour to identify a numbered place without a street suffix', () => {
  const r = readSentence('Meeting at 5 Hanover at 3pm', truthInput)
  expect(r.title).toBe('Meeting')
  expect(r.place).toBe('5 Hanover')
  expect(hhmm(r.start)).toBe('15:00')
})

describe('reviewer meeting tables', () => {
  for (const table of ['fresh-lines', 'more-lines', 'name-lines']) {
    const rows = readFileSync(new URL(`./${table}.tsv`, import.meta.url), 'utf8')
      .trim()
      .split(/\r?\n/)
    it.each(rows)(table + ': %s', (row) => {
      const [line, title, people, day, time, minutes, place, unknown, flags] = row.split('\t')
      // Review point 13 makes slash-separated weekday lists recur and leave the title.
      const slashWeekdays = line === 'Gym mon/wed/fri 6am'
      const result = readSentence(line, table === 'name-lines' ? nameInput : truthInput)
      expect(
        {
          title: result.title,
          people: result.attendeeIds.join(',') || '-',
          day: isoDate(result.start),
          time: result.said.time ? hhmm(result.start) : '-',
          minutes: String(result.minutes),
          place: result.place || '-',
          unknown: result.unknown.join(',') || '-',
          saidDay: result.said.day,
          repeats: result.repeats,
        },
        line,
      ).toEqual({
        title: slashWeekdays ? 'Gym' : title === '-' ? '' : title,
        people,
        day,
        time,
        minutes,
        place,
        unknown,
        saidDay: flags.split(',').includes('day'),
        repeats: slashWeekdays || flags.split(',').includes('repeats'),
      })
    })
  }
})

it('keeps a known calendar name when it stands alone as a meeting participant', () => {
  const result = readSentence('May', truthInput)
  expect(result.attendeeIds).toEqual(['may'])
  expect(result.said.day).toBe(false)
})

it.each(['Me', 'You', 'Him', 'Her', 'Us', 'Them'])(
  'keeps the English pronoun %s in the title without asking for a person',
  (word) => {
    const result = readSentence('Call ' + word + ' at 5', truthInput)
    expect({ title: result.title, people: result.attendeeIds, unknown: result.unknown }).toEqual({
      title: 'Call ' + word,
      people: [],
      unknown: [],
    })
  },
)

it.each(['Review at half', 'Review at first floor', 'Call at a cafe', 'Meet on the 3rd floor'])(
  'keeps an unfinished clock or ordinal noun phrase as text: %s',
  (line) => {
    const result = readSentence(line, truthInput)
    expect({ title: result.title, day: result.said.day, time: result.said.time }).toEqual({
      title: line,
      day: false,
      time: false,
    })
  },
)

it.each([
  ['Tomorrow 3pm kickoff with Dana', 'Kickoff'],
  ['3h chiều mai họp với Minh', 'Họp'],
  ['Friday 2pm iPhone repair', 'iPhone repair'],
  ['tomorrow 3pm kickoff with Dana', 'kickoff'],
  ['Lunch with Dana tomorrow', 'Lunch'],
  ['Tomorrow 3pm', ''],
])('gives the title the capital the line began with: %s', (line, title) => {
  expect(asTitle(readSentence(line, truthInput).title, line)).toBe(title)
})
