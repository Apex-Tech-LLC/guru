// Every sub line of Me. Pure: data, settings and the moment in, a finished sentence out.
import type { AiSettings, AppData, KeepDate, Place, Profile, Settings } from '../../types'
import { daysBetween, parseIsoDate } from '../../engine/dates'
import { herePlace } from '../../engine/profile'
import { changesSince } from '../../lib/backup'
import { formatOf } from '../../lib/format'
import type { ThemeChoice } from '../../lib/theme'

export type Device = 'phone' | 'tablet' | 'computer'

const WEEK = [1, 2, 3, 4, 5, 6, 0]
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** "a", "a and b", "a, b and c". */
export function listOf(items: string[]): string {
  return items.length < 2 ? items[0] ?? '' : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

const clockTime = (hour: number) => new Date(2027, 0, 1, Math.floor(hour), Math.round(hour % 1 * 60))
/** A span of the day, also when it ends after midnight. */
export function spanText(settings: Pick<Settings, 'clock'>, [from, to]: [number, number]): string {
  return formatOf(settings).range(clockTime(from), clockTime(to))
}

export const hoursSub = (settings: Settings) => spanText(settings, settings.waking)

/** Three or more days in a row are a span, also across the end of the week; everything else is a list. */
export function daysText(days: number[]): string {
  const chosen = new Set(days.filter(day => Number.isInteger(day) && day >= 0 && day <= 6))
  if (!chosen.size) return ''
  if (chosen.size === 7) return 'Every day'
  const on = WEEK.map(day => chosen.has(day)), items: string[] = []
  const name = (at: number) => NAMES[WEEK[at % 7]]
  for (let start = 0; start < 7; start++) {
    if (!on[start] || on[(start + 6) % 7]) continue
    let length = 1
    while (on[(start + length) % 7]) length++
    if (length >= 3) items.push(`${name(start)} to ${name(start + length - 1)}`)
    else for (let k = 0; k < length; k++) items.push(name(start + k))
  }
  return listOf(items)
}

export const workSub = (settings: Settings) => settings.workdays.length ? `${daysText(settings.workdays)}, ${spanText(settings, settings.workHours)}` : 'No fixed days'

export function datesSub(dates: Pick<KeepDate, 'calendar'>[]): string {
  const lunar = dates.filter(date => date.calendar === 'lunar').length, n = dates.length
  if (!n) return 'None yet'
  if (lunar === n) return `${n} lunar ${n === 1 ? 'date' : 'dates'}`
  return `${n} ${n === 1 ? 'date' : 'dates'}${lunar ? `, ${lunar} of them lunar` : ''}`
}

/** The line under "Your notes and reminders": every open reminder, people's too, and your own notes. */
export function mineSub(data: Pick<AppData, 'people' | 'reminders' | 'notes'>): string {
  const open = (list: { doneAt?: string }[]) => list.filter(x => !x.doneAt).length
  const todo = data.people.reduce((n, p) => n + open(p.followUps), open(data.reminders)), notes = data.notes.length
  const words = [todo ? `${todo} to do` : '', notes ? `${notes} ${notes === 1 ? 'note' : 'notes'}` : ''].filter(Boolean)
  return words.join(', ') || 'Nothing here yet'
}

/** Look and clock follow the device until something else is chosen. */
export const likeMine = (device: Device) => `Like my ${device}`
export const lookSub = (choice: ThemeChoice, device: Device) => choice === 'light' ? 'Light' : choice === 'dark' ? 'Dark' : likeMine(device)
export const clockSub = (clock: Settings['clock'], device: Device) => clock === '12' ? '12 hours' : clock === '24' ? '24 hours' : likeMine(device)
export const calendarAppSub = (app: Settings['calendarApp']) => app === 'google' ? 'Google Calendar' : app === 'file' ? 'Apple, Outlook or another' : 'Asks you the first time'
/** The AI service as a sentence names it. One with an address of its own has no name that GURU knows. */
export const serviceName = (ai: AiSettings) => ai.kind === 'gemini' ? 'Gemini' : ai.baseUrl ? 'your AI service' : 'OpenAI'
export const aiSub = (ai: Settings['ai']) => ai ? `On, with ${serviceName(ai)}` : 'Off. Ask works without it'
export const serverSub = ({ serverUrl, serverToken }: Pick<Settings, 'serverUrl' | 'serverToken'>) => !serverUrl ? 'Not connected' : serverToken ? 'Signed in' : 'Sign in to finish'

const cityOf = (place: Pick<Place, 'name'>) => place.name.split(',')[0]
/** The city counts while its clock agrees with this device. */
export function whereSub(profile: Profile, now: Date, device: Device): string {
  const here = herePlace(profile, now)
  if (here) return cityOf(here)
  return profile.currentPlace ? `${cityOf(profile.currentPlace)}, but this ${device} shows another time zone` : 'Not set yet'
}
export function clockNote(place: Place, profile: Profile, now: Date, device: Device): string | null {
  return herePlace({ ...profile, currentPlace: place }, now) ? null : `The time in ${cityOf(place)} is not the time on this ${device}. GURU uses this city when the two match.`
}

export function morningSub(way: 'push' | 'browser', blocked: boolean, device: Device): string {
  if (blocked) return 'Your browser blocks notes from GURU. Allow them in its settings.'
  return way === 'push' ? `From your GURU server, on this ${device}` : 'Each morning, at a time your browser picks'
}

const moment = (value: string): Date => /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseIsoDate(value) : new Date(value)
/** The 30-day file holds 30 days from its first one. */
export function thirtySub(data: AppData, now: Date): string {
  const first = data.settings.seen['thirty-days'], start = first ? moment(first) : null
  if (!start || Number.isNaN(+start)) return 'A note every morning, meetings, birthdays'
  const end = new Date(start); end.setDate(end.getDate() + 29)
  return daysBetween(now, end) >= 0 ? `Your last file ends on ${formatOf(data.settings).day(end)}` : 'A note every morning, meetings, birthdays'
}

export const installRow = (device: Device) => ({ title: device === 'computer' ? 'Install GURU on this computer' : 'Put GURU on your home screen', sub: 'It opens like an app' })

export const staysText = (device: Device, homeScreen: boolean) => `Everything stays on this ${device}. ${homeScreen ? 'Removing GURU from your home screen' : 'Clearing the browser'} deletes it, so keep a backup.`

function backupDay(data: AppData, now: Date): string | null {
  const at = data.settings.backup?.at, saved = at ? new Date(at) : null
  if (!saved || Number.isNaN(+saved)) return null
  const n = daysBetween(saved, now)
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : formatOf(data.settings).day(saved, { year: saved.getFullYear() !== now.getFullYear() })
}
export function backupSub(data: AppData, now: Date): string {
  const day = backupDay(data, now)
  return day ? `Last backup ${day}. ${changesSince(data)}` : 'There is no backup yet.'
}
export function lastOneSub(data: AppData, now: Date): string {
  const day = backupDay(data, now)
  return day ? `The last one is from ${day}. ${changesSince(data)}` : 'There is no backup yet.'
}

export interface Counts { people: number; meetings: number; goals: number; rated: number }
export function countsOf(data: Pick<AppData, 'people' | 'meetings' | 'goals' | 'pulses'>): Counts {
  return { people: data.people.length, meetings: data.meetings.length, goals: data.goals.length, rated: new Set(data.pulses.filter(p => !p.meetingId).map(p => p.date)).size }
}
const WORDS: Record<keyof Counts, [string, string]> = { people: ['person', 'people'], meetings: ['meeting', 'meetings'], goals: ['goal', 'goals'], rated: ['rated day', 'rated days'] }
/** What there is none of is left out. */
export function countItems(counts: Counts): { value: number; label: string }[] {
  return (Object.keys(WORDS) as (keyof Counts)[]).filter(key => counts[key] > 0).map(key => ({ value: counts[key], label: WORDS[key][counts[key] === 1 ? 0 : 1] }))
}
export const countWords = (counts: Counts) => countItems(counts).map(item => `${item.value} ${item.label}`)

const hasBirthday = (data: AppData) => !!data.profile.birth?.date && !data.profile.sampleBirth
/** Null where nothing stands on this device yet. */
export function replacesText(data: AppData, device: Device): string | null {
  const words = countWords(countsOf(data))
  if (!words.length && hasBirthday(data)) words.push('your birthday')
  return words.length ? `It replaces what is on this ${device} now: ${listOf(words)}.` : null
}
export function removesText(data: AppData, device: Device): string {
  return `This removes ${listOf([...hasBirthday(data) ? ['your birthday'] : [], ...countWords({ ...countsOf(data), rated: 0 }), 'every note'])} from this ${device}. After that, only a backup brings them back.`
}

export function savedOn(exported: string | undefined, settings: Pick<Settings, 'clock'>): string | null {
  const at = exported ? new Date(exported) : null
  if (!at || Number.isNaN(+at)) return null
  const f = formatOf(settings)
  return `Saved on ${f.day(at, { year: true })}, at ${f.time(at)}.`
}
export const holdsText = (counts: Counts) => countItems(counts).length ? null : 'It holds your birthday and your settings.'

export const devicesText = (n: number) => n === 1 ? '1 device' : `${n} devices`
/** What a test note did, in the words of the server's own count. */
export function testText(sent: number, failed: number): string {
  return sent > 0 ? `The test note went out to ${devicesText(sent)}.${failed ? ` ${failed} could not be reached.` : ''}` : 'No test note went out. Turn on “A note every morning” first.'
}
