// Writes data.js for the drawings: Sam of user.json on Thursday 7 January 2027, 2:08 pm in Los Angeles, read by the app's own src/reading.
// A screen in the app gets the same objects, so the field names in the drawings are the real ones. Only three things are changed on the way:
// moments become ISO strings, the days carry their curve as points and their hours as minutes after midnight, and long curves are rounded.
// node docs/leaf/prototype/run.mjs make-data.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { addDays, isoDate } from '../../../src/engine/dates'
import { dayReading, hourRead, lunarDay, tomorrowOf, whyDay } from '../../../src/reading/day'
import { datePicks, datesAhead, goalRows, lifeReading, monthReading, planDay, weekReading, yearReading } from '../../../src/reading/plan'
import { askCheckIn, recap, record, reviewState } from '../../../src/reading/recap'
import { meetingRows, nextUp, peopleRows, personReading, prepFor, someoneToReach, toDebrief } from '../../../src/reading/people'
import { selfReading } from '../../../src/reading/self'
import { baziView, placeViews, tuviView, westernView } from '../../../src/reading/charts'
import { findPlace } from '../../../src/engine/places'
if (Intl.DateTimeFormat().resolvedOptions().timeZone !== 'America/Los_Angeles') throw new Error('run with TZ=America/Los_Angeles')
// The drawings write 7 January, count twelve hours and begin the week on Sunday. India is the region that does all three.
const DateFormat = Intl.DateTimeFormat
Intl.DateTimeFormat = new Proxy(DateFormat, { apply: (_, __, [region = 'en-IN', o]) => DateFormat(region, o), construct: (_, [region = 'en-IN', o]) => new DateFormat(region, o) })

const data = JSON.parse(readFileSync(join(process.env.HERE, 'user.json'), 'utf8')), noon = d => new Date(2027, 0, d, 12), [from, to] = data.settings.waking.map(h => h * 60)
const now = new Date(2027, 0, 7, 14, 8), eve = new Date(2027, 0, 7, 20, 12), min = d => d.getHours() * 60 + d.getMinutes()
const win = w => w && { id: w.id, kind: w.kind, state: w.state, a: min(w.start), b: min(w.end), p: min(w.peak), when: w.when, title: w.title, why: w.why }
const day = (d, at, who = data) => { const { tide, windows, next, foot, meetings, ...rest } = dayReading(who, d, at)
  return { ...rest, from, to, pts: tide && tide.points.map(p => [p.m, Math.round(p.level * 10) / 10]), windows: windows.map(win), next: win(next), foot: foot && { ...foot, window: win(foot.window) }, meetings: meetings.map(m => ({ ...m, a: min(m.start), b: min(m.end) })) } }
const plan = p => ({ ...p, best: win(p.best) }), all = (n, first, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => { const d = noon(first + i); return [isoDate(d), f(d)] }))
const cycle = c => ({ ...c, curve: c.curve.map(p => [Math.round(p.t / 864e5), Math.round(p.v * 100) / 100]) }), year = yearReading(data, 2027, now), week = weekReading(data, noon(3), now)
const nobody = { ...data, profile: { ...data.profile, name: '', birth: undefined }, people: [], meetings: [], goals: [], dates: [], pulses: [], reviews: [] }
const evening = { ...data, pulses: [...data.pulses, { id: 'tonight', date: '2027-01-07', rating: 'spot_on', said: 'strong', at: eve.toISOString() }] }
const added = { ...data, people: [...data.people, { id: 'kim', name: 'Kim Ngo', role: 'coworker', circle: 'active', manual: [], notes: [], followUps: [], createdAt: now.toISOString() }] }
const dateOnly = ({ key, numeral, weekday, month, moon, lunar }) => ({ key, numeral, weekday, month, moon, lunar })
const G = {
  now: '2027-01-07T14:08', today: '2027-01-07', name: data.profile.name,
  counts: { people: data.people.length, meetings: data.meetings.length, goals: data.goals.length, rated: data.pulses.length },
  days: all(42, -3, d => day(d, now)), eve: day(noon(7), eve), blank: day(now, now, nobody), why: whyDay(data, now, now), lunarday: lunarDay(data, now, now), tomorrow: tomorrowOf(data, now, now),
  week: { ...week, days: week.days.map(plan) }, month: monthReading(data, 2027, 0, now), plan: all(31, 1, d => plan(planDay(data, d, now))),
  year: { ...year, running: year.running.map(cycle), coming: year.coming.map(cycle) }, life: lifeReading(data, now),
  goals: Object.fromEntries(['week', 'month', 'year', 'life'].map(h => [h, goalRows(data, h, now)])), dates: datesAhead(data, now), picks: datePicks(data, { purpose: 'ask', days: 30 }, now),
  people: peopleRows(data, now), dana: personReading(data, 'dana', now), linh: personReading(data, 'linh', now), minh: personReading(data, 'minh', now), kim: personReading(added, 'kim', now), added: peopleRows(added, now),
  reachable: Object.fromEntries(added.people.map(p => [p.id, { phone: !!p.phone, email: !!p.email }])), reach: someoneToReach(data, now),
  next: nextUp(data, now), pricing: prepFor(data, 'm2', now), debrief: toDebrief(data, now), debriefEve: toDebrief(data, eve), friday: meetingRows(data, '2027-01-08', now), monday: meetingRows(data, '2027-01-11', now),
  budget: hourRead(data, new Date(2027, 0, 8, 14, 30), new Date(2027, 0, 8, 15), 'work', 'budget'),
  record: record(data, now), recap: recap(data, now), asked: askCheckIn(data, eve), rated: record(evening, eve), review: reviewState(data, now), lookback: reviewState(data, new Date(2027, 0, 10, 19)),
  birthday: dateOnly(dayReading(data, new Date(1990, 2, 14, 12), now)),
  me: { ...selfReading(data), western: westernView(data), tuvi: tuviView(data), bazi: baziView(data), places: placeViews(data, findPlace('Lisbon')) },
}
writeFileSync(join(process.env.HERE, 'data.js'), '// Made by make-data.mjs from the real engine and the real texts. Do not edit by hand.\nconst G = ' + JSON.stringify(G, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v) + '\n')
if (process.argv[2] === 'print') for (const k of process.argv[3].split(',')) console.log(`\n# ${k}\n` + JSON.stringify(G[k], null, 1).slice(0, +(process.argv[4] ?? 5200)))
