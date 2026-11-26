// A made-up sample circle so a tester can see every screen working before
// adding real people. Every sample record is marked and can be cleared.
import type { BirthData, Meeting, Person } from '../types'
import { addDays, isoDate, pad, uid } from './dates'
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
        { id: uid('note'), at: iso(-6), text: 'Wants the launch dates locked before the quarter review.' },
        { id: uid('note'), at: iso(-20), text: 'Liked the one-page summary format.' },
      ],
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
      notes: [{ id: uid('note'), at: iso(-12), text: 'Asked for a cheaper option on the second phase.' }],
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
      notes: [{ id: uid('note'), at: iso(-3), text: 'Taking over the data work while Sam is out.' }],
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
      notes: [{ id: uid('note'), at: iso(-41), text: 'Wants a monthly update with the three key numbers.' }],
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
      notes: [{ id: uid('note'), at: iso(-35), text: 'Moving flats next month. Offered to help.' }],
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
      manual: ['Likes a call on Sunday mornings.'],
      lastContact: iso(-2),
      createdAt: created,
      sample: true,
    },
  ]
}

/** Sample meetings for today and the next days: the first starts about 28 minutes from now. */
export function sampleMeetings(now = new Date()): Meeting[] {
  const at = (minsFromNow: number) => {
    const d = new Date(now.getTime() + minsFromNow * 60000)
    d.setMinutes(Math.round(d.getMinutes() / 5) * 5, 0, 0)
    return d.toISOString()
  }
  const day = (n: number, h: number, m = 0) => {
    const d = addDays(now, n)
    d.setHours(h, m, 0, 0)
    return d.toISOString()
  }
  return [
    { id: 'sample-m1', title: '1:1 with Dana', start: at(28), minutes: 30, attendeeIds: ['sample-dana'], sample: true },
    { id: 'sample-m2', title: 'Pricing call with Lotus Foods', start: at(180), minutes: 45, attendeeIds: ['sample-minh', 'sample-priya'], sample: true },
    { id: 'sample-m3', title: 'Investor update', start: day(2, 10), minutes: 30, attendeeIds: ['sample-alex'], sample: true },
  ]
}

export function isSampleDate(d: string): boolean {
  return d === SAMPLE_BIRTH.date
}

export function todayIso(): string {
  return isoDate(new Date())
}
