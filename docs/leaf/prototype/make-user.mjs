// Writes user.json: what GURU has saved for Sam, the made-up user of every drawing, on Thursday 7 January 2027 at 2:08 pm in Los Angeles.
// The drawings (make-data.mjs), the checks in a real browser and pair.mjs all start from this one file.
// node docs/leaf/prototype/run.mjs make-user.mjs
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { emptyData, normalise } from '../../../src/state/store'
import { SAMPLE_BIRTH, samplePeople, sampleMeetings, sampleExtras } from '../../../src/engine/sample'
import { findPlace } from '../../../src/engine/places'
if (Intl.DateTimeFormat().resolvedOptions().timeZone !== 'America/Los_Angeles') throw new Error('run with TZ=America/Los_Angeles')

const now = new Date(2027, 0, 7, 14, 8), at = (y, m, d, h = 9, min = 0) => new Date(y, m - 1, d, h, min).toISOString(), start = at(2026, 11, 20, 20)
// The sample circle, but as Sam's own entries: no sample marks, no sample ids.
const own = x => JSON.parse(JSON.stringify(x, (k, v) => k === 'sample' ? undefined : v).replaceAll('"sample-', '"'))
const extras = own(sampleExtras(now)), empty = emptyData()
const reach = { dana: ['(213) 555-0142', 'dana@example.com'], minh: ['(213) 555-0187', 'minh@example.com'], priya: [null, 'priya@example.com'], alex: [null, 'alex@example.com'], linh: ['(213) 555-0119'], mom: ['(714) 555-0163'] }
const people = own(samplePeople(now)).map(p => ({ ...p, createdAt: start, ...(reach[p.id][0] && { phone: reach[p.id][0] }), ...(reach[p.id][1] && { email: reach[p.id][1] }) }))
people.find(p => p.id === 'priya').notes[0].text = 'Takes over the data work from next week.'
const meetings = own(sampleMeetings(now))
meetings.find(m => m.id === 'm1').goal = 'A yes to the new launch date.'
// Enough talks with one person for "What has worked" to say something about them.
for (const [i, [month, day, hour, said, outcome]] of [[12, 29, 10, 'good', 'well'], [12, 15, 14, 'even', 'well'], [12, 1, 10, 'best', 'mixed']].entries())
  meetings.push({ id: `review-${i}`, title: 'Data review', start: at(2026, month, day, hour), minutes: 30, attendeeIds: ['priya'], outcome, said, debriefAt: at(2026, month, day, 18) })
const goal = (id, horizon, title, rest = {}) => ({ id, title, horizon, status: 'active', createdAt: at(2027, 1, 3, 21), ticks: [], ...rest })

const user = {
  ...empty, rev: 412,
  profile: { name: 'Sam', birth: { ...SAMPLE_BIRTH, place: findPlace('Hồ Chí Minh City') }, currentPlace: findPlace('Los Angeles') },
  settings: {
    ...empty.settings, lunar: true, calendarApp: 'google', backup: { at: at(2027, 1, 3, 21, 12), rev: 401 },
    seen: { opened: start, curve: start, 'home-note': at(2026, 11, 21, 7, 30) },
  },
  people, meetings,
  goals: [
    { ...extras.goals[0], id: 'walk' },
    goal('outline', 'week', 'Finish the project outline'),
    goal('dentist', 'month', 'Book the dentist', { status: 'done', doneAt: at(2027, 1, 5, 12) }),
    goal('trip', 'month', 'Plan the trip in March'),
    goal('grandmother', 'year', 'Visit Grandmother in June'),
    goal('car', 'year', 'Pay off the car'),
    goal('flat', 'life', 'Buy a flat near the park'),
    goal('swim', 'life', 'Learn to swim properly'),
  ],
  reviews: [{ id: 'week-1', kind: 'weekly', at: at(2027, 1, 3, 20, 40), went_well: 'The demo.', got_in_way: 'Too many small meetings.', next_focus: 'Say no to one thing.' }],
  pulses: extras.pulses,
  dates: [
    { id: 'grandfather', title: 'Memorial day for Grandfather', calendar: 'lunar', month: 12, day: 10, personId: 'mom', createdAt: start },
    { id: 'anniversary', title: 'Mom and Dad, their anniversary', calendar: 'solar', month: 6, day: 12, personId: 'mom', createdAt: start },
    { id: 'moved', title: 'The day I moved here', calendar: 'solar', month: 9, day: 1, createdAt: start },
  ],
}
const plain = JSON.stringify(own(user), null, 1)
// The app must find nothing to repair in it.
const order = x => Array.isArray(x) ? x.map(order) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => [k, order(x[k])])) : x
const walk = (a, b, path = '') => JSON.stringify(a) === JSON.stringify(b) ? [] : a && b && typeof a === 'object' && typeof b === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(k => walk(a[k], b[k], `${path}.${k}`)) : [`${path}: ${JSON.stringify(a)} becomes ${JSON.stringify(b)}`]
const repaired = walk(order(JSON.parse(plain)), order(normalise(JSON.parse(plain))))
if (repaired.length) throw new Error('GURU would repair this file:\n' + repaired.join('\n'))
writeFileSync(join(process.env.HERE, 'user.json'), plain + '\n')
