// A made-up sample circle so a tester can see every screen working before
// adding real people. Every sample record is marked and can be cleared.
import type { BirthData, Meeting, Person, Goal, Pulse, KeepDate } from '../types'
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

/** Stable for a calendar day, including when opened again that evening. */
export function sampleMeetings(now = new Date()): Meeting[] {
  const day = (n: number, h: number) => { const d = addDays(startOfDay(now), n); d.setHours(h); return d.toISOString() }
  const weekday = now.getDay()
  const next = Math.min(1, 6 - weekday), later = Math.min(2, 6 - weekday)
  return [
    { id: 'sample-m1', title: 'One to one with Dana', start: day(0, 14), minutes: 30, attendeeIds: ['sample-dana'], sample: true },
    { id: 'sample-m2', title: 'Pricing call', start: day(next, 16), minutes: 45, attendeeIds: ['sample-minh', 'sample-priya'], sample: true },
    { id: 'sample-m3', title: 'Investor update', start: day(later, 17), minutes: 30, attendeeIds: ['sample-alex'], sample: true },
    { id: 'sample-yesterday', title: 'Data review', start: day(-1, 15), minutes: 30, attendeeIds: ['sample-priya'], sample: true },
    ...Array.from({length: 12}, (_, i): Meeting => ({ id: `sample-past-${i}`, title: i % 2 ? 'Project review' : 'Weekly catch up', start: day(-2-i, 10+i%6), minutes: 30, attendeeIds: [i%2 ? 'sample-dana' : 'sample-linh'], outcome: i%4 ? 'well' : 'mixed', said: i%4 ? 'good' : 'careful', debriefAt: day(-2-i, 18), sample: true })),
  ]
}
export function sampleExtras(now = new Date()): { goals: Goal[]; pulses: Pulse[]; dates: KeepDate[] } {
  const today = startOfDay(now), createdAt = today.toISOString(), memorial = addDays(today, 10)
  const lunar = solarToLunar(memorial.getDate(), memorial.getMonth()+1, memorial.getFullYear(), 7)
  return {
    goals: [
      { id: 'sample-goal-1', title: 'Walk after lunch', horizon: 'week', status: 'active', createdAt, perWeek: 3, ticks: [isoDate(addDays(today,-1)),isoDate(today)], sample: true },
      { id: 'sample-goal-2', title: 'Finish the project outline', horizon: 'month', status: 'active', createdAt, sample: true },
    ],
    pulses: Array.from({length:14},(_,i) => ({ id: `sample-pulse-${i}`, at: addDays(today,-i).toISOString(), date: isoDate(addDays(today,-i)), rating: i%4===0?'mixed':'spot_on', said: i%3===0?'steady':'strong', sample: true })),
    dates: [{ id: 'sample-memorial', title: 'Family memorial day', calendar: 'lunar', month: lunar.month, day: lunar.day, leap: lunar.leap, personId: 'sample-mom', createdAt, sample: true }],
  }
}

export function isSampleDate(d: string): boolean {
  return d === SAMPLE_BIRTH.date
}

export function todayIso(): string {
  return isoDate(new Date())
}
