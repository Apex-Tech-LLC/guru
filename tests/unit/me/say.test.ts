import { describe, expect, it } from 'vitest'
import type { AppData, Place } from '../../../src/types'
import { emptyData } from '../../../src/state/store'
import { formatOf } from '../../../src/lib/format'
import {
  aiSub, backupSub, calendarAppSub, clockNote, clockSub, countItems, countsOf, datesSub, daysText, devicesText, holdsText, hoursSub, lastOneSub,
  lookSub, mineSub, morningSub, removesText, replacesText, savedOn, serverSub, spanText, staysText, testText, thirtySub, whereSub, workSub,
} from '../../../src/screens/me/say'

const plain = (text: string | null) => text?.replace(/\u00a0/g, ' ')
const data = (over: Partial<AppData> = {}, settings: Partial<AppData['settings']> = {}): AppData => {
  const base = emptyData()
  return { ...base, ...over, settings: { ...base.settings, ...settings } }
}
const at = (day: string) => new Date(`${day}T12:00:00`)
const day = (y: number, m: number, d: number, year = false) => formatOf({ clock: '12' }).day(new Date(y, m, d), { year })

describe('hours and work', () => {
  it('writes the waking hours on a 12 and a 24 hour clock, also with half hours', () => {
    expect(plain(hoursSub(data({}, { clock: '12', waking: [7, 22] }).settings))).toBe('7 am to 10 pm')
    expect(plain(hoursSub(data({}, { clock: '12', waking: [6.5, 23.5] }).settings))).toBe('6:30 am to 11:30 pm')
    expect(plain(hoursSub(data({}, { clock: '24', waking: [7, 22] }).settings))).toBe('07:00 to 22:00')
    expect(plain(spanText({ clock: '12' }, [22, 6]))).toBe('10 pm to 6 am')
    expect(plain(spanText({ clock: '12' }, [9, 11]))).toBe('9 to 11 am')
  })
  it('turns runs of three days or more into spans, also across the end of the week', () => {
    expect(daysText([1, 2, 3, 4, 5])).toBe('Monday to Friday')
    expect(daysText([5, 6, 0, 1])).toBe('Friday to Monday')
    expect(daysText([0, 1, 2])).toBe('Sunday to Tuesday')
    expect(daysText([6, 0, 1])).toBe('Saturday to Monday')
    expect(daysText([1, 3, 5])).toBe('Monday, Wednesday and Friday')
    expect(daysText([1, 2])).toBe('Monday and Tuesday')
    expect(daysText([3])).toBe('Wednesday')
    expect(daysText([0, 1, 2, 3, 4, 5, 6])).toBe('Every day')
    expect(daysText([])).toBe('')
  })
  it('keeps a short run beside a long one in the list', () => {
    expect(daysText([1, 2, 3, 5, 6])).toBe('Monday to Wednesday, Friday and Saturday')
  })
  it('ignores days that are not days and repeats', () => {
    expect(daysText([2, 2, 9, -1, 1.5])).toBe('Tuesday')
  })
  it('joins days and hours, or says there are no fixed days', () => {
    expect(plain(workSub(data({}, { clock: '12', workdays: [1, 2, 3, 4, 5], workHours: [9, 17] }).settings))).toBe('Monday to Friday, 9 am to 5 pm')
    expect(plain(workSub(data({}, { clock: '24', workdays: [6], workHours: [10, 14] }).settings))).toBe('Saturday, 10:00 to 14:00')
    expect(workSub(data({}, { workdays: [] }).settings)).toBe('No fixed days')
  })
})

describe('dates, look, clock and the small rows', () => {
  it('counts dates and the lunar ones among them', () => {
    const s = (...calendar: ('solar' | 'lunar')[]) => calendar.map(c => ({ calendar: c }))
    expect(datesSub(s('solar', 'lunar', 'solar'))).toBe('3 dates, 1 of them lunar')
    expect(datesSub(s('lunar', 'lunar', 'lunar'))).toBe('3 lunar dates')
    expect(datesSub(s('solar'))).toBe('1 date')
    expect(datesSub(s('lunar'))).toBe('1 lunar date')
    expect(datesSub(s('solar', 'solar', 'solar'))).toBe('3 dates')
    expect(datesSub([])).toBe('None yet')
  })
  it('names look, clock, calendar, AI and server', () => {
    expect((['system', 'light', 'dark'] as const).map(look => lookSub(look, 'phone'))).toEqual(['Like my phone', 'Light', 'Dark'])
    expect((['auto', '12', '24'] as const).map(clock => clockSub(clock, 'computer'))).toEqual(['Like my computer', '12 hours', '24 hours'])
    expect((['google', 'file', 'ask'] as const).map(calendarAppSub)).toEqual(['Google Calendar', 'Apple, Outlook or another', 'Asks you the first time'])
    expect(aiSub(undefined)).toBe('Off. Ask works without it')
    expect(aiSub({ kind: 'gemini', key: 'k' } as never)).toBe('On, with Gemini')
    expect(aiSub({ kind: 'openai', key: 'k' } as never)).toBe('On, with OpenAI')
    expect(aiSub({ kind: 'openai', key: '', model: 'm', baseUrl: 'https://a.example/v1' })).toBe('On, with your AI service')
    expect(serverSub({})).toBe('Not connected')
    expect(serverSub({ serverUrl: 'https://a.example' })).toBe('Sign in to finish')
    expect(serverSub({ serverUrl: 'https://a.example', serverToken: 't' })).toBe('Signed in')
  })
  it('names the device in the sentences that name it', () => {
    expect(staysText('phone', false)).toBe('Everything stays on this phone. Clearing the browser deletes it, so keep a backup.')
    expect(staysText('tablet', true)).toBe('Everything stays on this tablet. Removing GURU from your home screen deletes it, so keep a backup.')
    expect(morningSub('push', false, 'computer')).toBe('From your GURU server, on this computer')
    expect(morningSub('browser', false, 'phone')).toBe('Each morning, at a time your browser picks')
    expect(morningSub('browser', true, 'phone')).toBe('Your browser blocks notes from GURU. Allow them in its settings.')
  })
})

describe('the line of your notes and reminders', () => {
  const follow = (done = false) => ({ id: 'f', text: 'x', createdAt: '2027-01-01T00:00:00.000Z', ...(done ? { doneAt: '2027-01-02T00:00:00.000Z' } : {}) })
  const note = { id: 'n', text: 'x', at: '2027-01-01T00:00:00.000Z' }
  const made = (own: number, theirs: number, notes: number, done = 0) => ({
    reminders: [...Array(own).fill(follow()), ...Array(done).fill(follow(true))], notes: Array(notes).fill(note),
    people: [{ followUps: Array(theirs).fill(follow()), notes: [note, note] }] as never,
  })
  it('counts every open reminder, a person\'s too, and only your own notes', () => {
    expect(mineSub(made(1, 1, 3, 4))).toBe('2 to do, 3 notes')
    expect(mineSub(made(0, 2, 0))).toBe('2 to do')
    expect(mineSub(made(1, 0, 0))).toBe('1 to do')
    expect(mineSub(made(0, 0, 1))).toBe('1 note')
    expect(mineSub(made(0, 0, 0, 3))).toBe('Nothing here yet')
    expect(mineSub(made(0, 0, 0))).toBe('Nothing here yet')
  })
})

describe('where you are now', () => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const now = new Date('2027-01-07T12:00:00Z')
  const offset = (tz: string) => new Date(now.toLocaleString('en-US', { timeZone: tz })).getTime() - new Date(now.toLocaleString('en-US', { timeZone: 'UTC' })).getTime()
  const other = ['Asia/Ho_Chi_Minh', 'America/Los_Angeles'].find(tz => offset(tz) !== offset(zone))!
  const here: Place = { name: 'Here, Somewhere', lat: 1, lon: 1, tz: zone }
  const away: Place = { name: 'Hồ Chí Minh City, Vietnam', lat: 10.8, lon: 106.6, tz: other }
  it('shows the city while its clock agrees with the device', () => {
    expect(whereSub({ name: '', currentPlace: here }, now, 'phone')).toBe('Here')
  })
  it('says so when the clock of the city is not the clock of the device', () => {
    expect(whereSub({ name: '', currentPlace: away }, now, 'phone')).toBe('Hồ Chí Minh City, but this phone shows another time zone')
    expect(whereSub({ name: '', currentPlace: away }, now, 'computer')).toContain('this computer shows')
  })
  it('says not set yet without a city', () => {
    expect(whereSub({ name: '' }, now, 'phone')).toBe('Not set yet')
  })
  it('warns in the sheet only for a city that disagrees', () => {
    expect(clockNote(here, { name: '' }, now, 'phone')).toBeNull()
    expect(clockNote(away, { name: '' }, now, 'tablet')).toBe('The time in Hồ Chí Minh City is not the time on this tablet. GURU uses this city when the two match.')
  })
})

describe('the backup lines', () => {
  const now = at('2027-01-05')
  const saved = (stamp: string, rev = 0) => data({ rev: 10 }, { backup: { at: stamp, rev } } as never)
  it('says today, yesterday, a day this year and a day of another year', () => {
    expect(backupSub(saved(at('2027-01-05').toISOString(), 4), now)).toBe('Last backup today. 6 changes since then.')
    expect(backupSub(saved(at('2027-01-04').toISOString(), 9), now)).toBe('Last backup yesterday. 1 change since then.')
    expect(backupSub(saved(at('2027-01-03').toISOString(), 10), now)).toBe(`Last backup ${day(2027, 0, 3)}. Nothing changed since then.`)
    expect(backupSub(saved(at('2026-12-30').toISOString(), 10), now)).toBe(`Last backup ${day(2026, 11, 30, true)}. Nothing changed since then.`)
  })
  it('says there is no backup when there is none or its stamp is broken', () => {
    expect(backupSub(data(), now)).toBe('There is no backup yet.')
    expect(backupSub(saved('not a date'), now)).toBe('There is no backup yet.')
    expect(lastOneSub(data(), now)).toBe('There is no backup yet.')
  })
  it('words the last one for the delete sheet', () => {
    expect(lastOneSub(saved(at('2027-01-03').toISOString(), 0), now)).toBe(`The last one is from ${day(2027, 0, 3)}. 10 changes since then.`)
  })
})

describe('counts', () => {
  const some = { people: [{}, {}], meetings: [{}], goals: [], pulses: [{ date: '2027-01-01' }, { date: '2027-01-01' }, { date: '2027-01-02' }, { date: '2027-01-03', meetingId: 'm' }] } as never
  it('counts rated days once each and leaves out meeting notes', () => {
    expect(countsOf(some)).toEqual({ people: 2, meetings: 1, goals: 0, rated: 2 })
  })
  it('leaves zeros out and uses the singular for one', () => {
    expect(countItems(countsOf(some))).toEqual([{ value: 2, label: 'people' }, { value: 1, label: 'meeting' }, { value: 2, label: 'rated days' }])
    expect(countItems({ people: 0, meetings: 0, goals: 0, rated: 0 })).toEqual([])
    expect(holdsText({ people: 0, meetings: 0, goals: 0, rated: 0 })).toBe('It holds your birthday and your settings.')
    expect(holdsText({ people: 1, meetings: 0, goals: 0, rated: 0 })).toBeNull()
  })
  const birth = { date: '1990-03-14', dateTier: 'verified', timeTier: 'not_public', placeTier: 'not_public', zone: 'UTC' } as never
  const full = data({ profile: { name: 'Sam', birth }, people: [{}, {}] as never, goals: [{}] as never })
  it('says what a restore replaces, or nothing where the device is empty', () => {
    expect(replacesText(full, 'phone')).toBe('It replaces what is on this phone now: 2 people and 1 goal.')
    expect(replacesText(data({ profile: { name: '', birth } }), 'phone')).toBe('It replaces what is on this phone now: your birthday.')
    expect(replacesText(data({ profile: { name: '', birth, sampleBirth: true } }), 'phone')).toBeNull()
    expect(replacesText(data(), 'phone')).toBeNull()
  })
  it('says what delete removes, with and without a birthday', () => {
    expect(removesText(full, 'tablet')).toBe('This removes your birthday, 2 people, 1 goal and every note from this tablet. After that, only a backup brings them back.')
    expect(removesText(data(), 'phone')).toBe('This removes every note from this phone. After that, only a backup brings them back.')
  })
  it('does not count rated days in the delete sentence', () => {
    expect(removesText(data({ pulses: [{ date: '2027-01-01' }] as never }), 'phone')).not.toContain('rated')
  })
})

describe('the file and the server', () => {
  it('names the moment a file was saved, or nothing', () => {
    expect(plain(savedOn('2027-01-04T05:12:00Z', { clock: '12' }))).toMatch(/^Saved on .*2027, at \d{1,2}(:\d{2})? (am|pm)\.$/)
    expect(savedOn(undefined, { clock: '12' })).toBeNull()
    expect(savedOn('nonsense', { clock: '12' })).toBeNull()
  })
  it('counts devices and test notes in the words of the server', () => {
    expect(devicesText(1)).toBe('1 device')
    expect(devicesText(2)).toBe('2 devices')
    expect(testText(2, 1)).toBe('The test note went out to 2 devices. 1 could not be reached.')
    expect(testText(1, 0)).toBe('The test note went out to 1 device.')
    expect(testText(0, 0)).toBe('No test note went out. Turn on “A note every morning” first.')
  })
})

describe('the 30 day file', () => {
  const now = at('2027-01-20')
  it('names the end of the file while it lasts', () => {
    expect(plain(thirtySub(data({}, { seen: { 'thirty-days': '2027-01-07' } }), now))).toBe(`Your last file ends on ${day(2027, 1, 5)}`)
  })
  it('falls back to the plain line once it is over or was never made', () => {
    const plainLine = 'A note every morning, meetings, birthdays'
    expect(thirtySub(data({}, { seen: { 'thirty-days': '2026-12-01' } }), now)).toBe(plainLine)
    expect(thirtySub(data(), now)).toBe(plainLine)
    expect(thirtySub(data({}, { seen: { 'thirty-days': 'broken' } }), now)).toBe(plainLine)
  })
  it('counts the last day as a day that still stands', () => {
    expect(thirtySub(data({}, { seen: { 'thirty-days': '2026-12-22' } }), now)).toContain('Your last file ends on')
  })
})
