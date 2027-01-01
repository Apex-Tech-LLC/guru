// A made-up sample circle so a tester can see every screen working before
// adding real people. Every sample record is marked and can be cleared.
import type { BirthData, Meeting, Person, Goal, Pulse, PulseRating, KeepDate } from '../types'
import { addDays, isoDate, pad, startOfDay } from './dates'
import { solarToLunar } from './lunar'
import { findPlace } from './places'

function monthDayFrom(d: Date): string {
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const SAMPLE_BIRTH: BirthData = {
  date: '1990-03-14',
  dateTier: 'verified',
  time: '08:30',
  timeTier: 'estimated',
  timeWindow: { from: '08:00', to: '09:00' },
  place: findPlace('Hồ Chí Minh City'),
  placeTier: 'verified',
}

export function samplePeople(now = new Date()): Person[] {
  now = startOfDay(now)
  const iso = (n: number) => addDays(now, n).toISOString()
  const created = now.toISOString()
  const soon = addDays(now, 6)
  return [
    {
      id: 'sample-dana',
      name: 'Dana Whitfield',
      role: 'boss',
      org: 'Northwind',
      title: 'Head of Product',
      circle: 'inner',
      birth: { date: '1979-01-08', dateTier: 'verified', placeTier: 'not_public', timeTier: 'not_public' },
      birthSource: 'Told you in person',
      notes: [
        { id: 'sample-note-1', at: iso(-6), text: 'Wants the launch dates locked before the quarter review.' },
        { id: 'sample-note-2', at: iso(-20), text: 'Liked the one-page summary format.' },
      ],
      followUps: [{ id: 'sample-follow-1', text: 'Send the revised dates', due: isoDate(addDays(now, -2)), createdAt: iso(-6) }],
      manual: ['Decides fast once a date is named.'],
      lastContact: iso(-6),
      createdAt: created,
      sample: true,
    },
    {
      id: 'sample-minh',
      name: 'Minh Tran',
      role: 'client',
      org: 'Lotus Foods',
      circle: 'active',
      birth: { monthDay: monthDayFrom(soon), dateTier: 'estimated', placeTier: 'not_public', timeTier: 'not_public' },
      birthSource: 'From a team calendar',
      notes: [{ id: 'sample-note-3', at: iso(-12), text: 'Asked for a cheaper option on the second phase.' }],
      followUps: [],
      manual: [],
      lastContact: iso(-12),
      createdAt: created,
      sample: true,
    },
    {
      id: 'sample-priya',
      name: 'Priya Natarajan',
      role: 'coworker',
      org: 'Northwind',
      circle: 'active',
      pronoun: 'she',
      birth: { date: '1993-09-27', dateTier: 'verified', time: '14:10', timeTier: 'verified', place: findPlace('Chicago'), placeTier: 'verified' },
      birthSource: 'She shared it',
      notes: [{ id: 'sample-note-4', at: iso(-3), text: 'Taking over the data work while Sam is out.' }],
      followUps: [],
      manual: [],
      lastContact: iso(-3),
      createdAt: created,
      sample: true,
    },
    {
      id: 'sample-alex',
      name: 'Alex Romero',
      role: 'investor',
      org: 'Harbor Ventures',
      circle: 'everyone',
      birth: { date: '1972-11-02', dateTier: 'estimated', placeTier: 'not_public', timeTier: 'not_public' },
      birthSource: 'Public profile',
      notes: [{ id: 'sample-note-5', at: iso(-41), text: 'Wants a monthly update with the three key numbers.' }],
      followUps: [],
      manual: [],
      lastContact: iso(-41),
      createdAt: created,
      sample: true,
    },
    {
      id: 'sample-linh',
      name: 'Linh Pham',
      role: 'friend',
      circle: 'inner',
      birth: { date: '1990-07-19', dateTier: 'verified', placeTier: 'not_public', timeTier: 'not_public' },
      birthSource: 'You know it',
      notes: [{ id: 'sample-note-6', at: iso(-35), text: 'Moving flats next month. Offered to help.' }],
      followUps: [],
      manual: [],
      lastContact: iso(-35),
      createdAt: created,
      sample: true,
    },
    {
      id: 'sample-mom',
      name: 'Mom',
      role: 'family',
      circle: 'inner',
      pronoun: 'she',
      birth: { date: '1962-05-02', dateTier: 'verified', placeTier: 'verified', timeTier: 'not_public', place: findPlace('Sài Gòn') },
      birthSource: 'Family record',
      notes: [],
      followUps: [{ id: 'sample-follow-2', text: 'Choose a day for lunch', due: isoDate(addDays(now, 3)), createdAt: iso(-2) }],
      manual: ['Likes a call on Sunday mornings.'],
      lastContact: iso(-2),
      createdAt: created,
      sample: true,
    },
  ]
}

/** The nth workday after a day (n > 0), or before it (n < 0). */
function workday(from: Date, n: number): Date {
  let day = startOfDay(from)
  for (let left = Math.abs(n); left > 0;) {
    day = addDays(day, Math.sign(n))
    if (day.getDay() % 6) left--
  }
  return day
}

const at = (day: Date, hour: number, minute = 0): string => {
  const d = new Date(day)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

/** What happened in the last six weeks: weeks back, who, title, what GURU had said about the hour, how it went. */
const PAST: [number, string, string, NonNullable<Meeting['said']>, NonNullable<Meeting['outcome']>][] = [
  [1, 'sample-dana', 'One to one with Dana', 'good', 'well'],
  [2, 'sample-dana', 'One to one with Dana', 'good', 'well'],
  [2, 'sample-priya', 'Data review', 'good', 'well'],
  [3, 'sample-dana', 'One to one with Dana', 'careful', 'mixed'],
  [3, 'sample-minh', 'Budget call', 'best', 'well'],
  [4, 'sample-dana', 'One to one with Dana', 'good', 'well'],
  [4, 'sample-priya', 'Data review', 'even', 'well'],
  [5, 'sample-dana', 'One to one with Dana', 'careful', 'hard'],
  [5, 'sample-linh', 'Dinner with Linh', 'good', 'well'],
  [6, 'sample-dana', 'One to one with Dana', 'good', 'mixed'],
  [6, 'sample-alex', 'Investor update', 'even', 'mixed'],
]

/** Stable for a calendar day, including when opened again that evening. No work meeting ever falls on a weekend. */
export function sampleMeetings(now = new Date()): Meeting[] {
  const today = startOfDay(now), first = today.getDay() % 6 ? today : workday(today, 1)
  const meeting = (id: string, title: string, start: string, minutes: number, who: string[], rest: Partial<Meeting> = {}): Meeting =>
    ({ id: `sample-${id}`, title, start, minutes, attendeeIds: who, ...rest, sample: true })
  return [
    meeting('m1', 'One to one with Dana', at(first, 15), 30, ['sample-dana']),
    meeting('m2', 'Pricing call', at(workday(first, 1), 16), 45, ['sample-minh', 'sample-priya']),
    meeting('m3', 'Investor update', at(workday(first, 2), 10, 30), 30, ['sample-alex']),
    meeting('yesterday', 'Data review', at(workday(today, -1), 15), 30, ['sample-priya']),
    ...PAST.map(([weeks, who, title, said, outcome], i) => {
      const linh = who === 'sample-linh', back = addDays(first, -7 * weeks)
      // Dana's talks keep their weekday; the others sit two workdays earlier; dinners with a friend are on a Saturday.
      const day = who === 'sample-dana' ? back : linh ? addDays(back, 6 - back.getDay()) : workday(back, -2)
      const start = linh ? at(day, 19) : at(day, who === 'sample-dana' ? 15 : 10 + i % 3)
      return meeting(`past-${i}`, title, start, linh ? 90 : 30, [who], { outcome, said, debriefAt: at(day, linh ? 21 : 18) })
    }),
  ]
}

/** Check-ins of the last two weeks, yesterday first. Two days were not rated, as in real life. */
const CHECKINS: ([PulseRating, NonNullable<Pulse['said']>] | null)[] = [
  ['spot_on', 'steady'], ['spot_on', 'slow'], ['mixed', 'steady'], ['spot_on', 'strong'], null, ['spot_on', 'strong'], ['off', 'steady'],
  ['spot_on', 'steady'], ['mixed', 'slow'], ['spot_on', 'strong'], ['spot_on', 'steady'], null, ['mixed', 'steady'], ['spot_on', 'strong'],
]

export function sampleExtras(now = new Date()): { goals: Goal[]; pulses: Pulse[]; dates: KeepDate[] } {
  const today = startOfDay(now), createdAt = addDays(today, -14).toISOString(), memorial = addDays(today, 10)
  const lunar = solarToLunar(memorial.getDate(), memorial.getMonth() + 1, memorial.getFullYear(), 7)
  return {
    goals: [
      { id: 'sample-goal-1', title: 'Walk after lunch', horizon: 'week', status: 'active', createdAt, perWeek: 3, ticks: [isoDate(addDays(today, -2)), isoDate(addDays(today, -1))], sample: true },
      { id: 'sample-goal-2', title: 'Finish the project outline', horizon: 'month', status: 'active', createdAt, sample: true },
    ],
    pulses: CHECKINS.flatMap((c, i): Pulse[] => {
      const day = addDays(today, -1 - i)
      return c ? [{ id: `sample-pulse-${i}`, at: at(day, 20), date: isoDate(day), rating: c[0], said: c[1], sample: true }] : []
    }),
    dates: [{ id: 'sample-memorial', title: 'Family memorial day', calendar: 'lunar', month: lunar.month, day: lunar.day, leap: lunar.leap, personId: 'sample-mom', createdAt, sample: true }],
  }
}

export function isSampleDate(d: string): boolean {
  return d === SAMPLE_BIRTH.date
}

export function todayIso(): string {
  return isoDate(new Date())
}
