// Where each drawing stands in the app, and what has to be so before the app looks like it. Used by pair.mjs.
//   at       the address                          now      the moment, when it is not Thursday 7 January 2027, 2:08 pm
//   userAgent  what the browser calls itself, when it is not the drawings' Android phone or, with ios, iPhone
//   user     changes Sam's saved data, null: nothing is saved yet            beta, ios, invite, installPrompt   as in tests/browser/harness.mjs
//   act      what somebody does on the way, in order: type (label, text), pick (label, option), tap (words or label), file (name, content)
//   broken   an address pattern: the part of the app behind it throws, so the crash page can be looked at
//   system   the look is the phone's own, not chosen (the drawing of Me says "Like my phone")
//   extra    headings the app shows although the drawing leaves them out
import { Buffer } from 'node:buffer'
import { readFileSync } from 'node:fs'

const today = '#/today', thirty = '#/me?sheet=calendar-out', start = { user: null, beta: { unlocked: true, onboarded: false } }
const born = (day, month, year) => [['type', 'Day', day], ['pick', 'Month', month], ['type', 'Year', year]]
const sam = [['type', 'What should GURU call you?', 'Sam'], ...born('14', 'March', '1990')]
const nobody = d => { d.profile.name = ''; delete d.profile.birth; Object.assign(d, { people: [], meetings: [], goals: [], dates: [], pulses: [], reviews: [] }) }
const kim = d => d.people.push({ id: 'kim', name: 'Kim Ngo', role: 'coworker', circle: 'active', manual: [], notes: [], followUps: [], createdAt: '2027-01-07T22:08:00.000Z' })

/* A work calendar: three new meetings, one that moved, one that both sides moved, four whole days */
const event = (uid, title, start, end, more = '') => `BEGIN:VEVENT\r\nUID:${uid}\r\nDTSTAMP:20270106T000000Z\r\nSUMMARY:${title}\r\n${start.length > 8 ? `DTSTART:${start}\r\nDTEND:${end}` : `DTSTART;VALUE=DATE:${start}\r\nDTEND;VALUE=DATE:${end}`}\r\n${more}END:VEVENT\r\n`
const comes = (name, email) => `ATTENDEE;CN=${name}:mailto:${email}\r\n`
const calendar = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Example//EN\r\n' + event('team', 'Team planning', '20270111T170000Z', '20270111T180000Z', comes('Priya Natarajan', 'priya@example.com'))
  + event('lotus', 'Lotus Foods\\, second phase', '20270112T220000Z', '20270112T230000Z', comes('Minh Tran', 'minh@example.com')) + event('dentist', 'Dentist', '20270114T163000Z', '20270114T170000Z')
  + event('m3', 'Investor update', '20270111T190000Z', '20270111T193000Z') + event('m2', 'Pricing call', '20270109T010000Z', '20270109T014500Z')
  + [11, 18, 25, 28].map(n => event('day-' + n, 'Office closed', `202701${n}`, `202701${n + 1}`)).join('') + 'END:VCALENDAR\r\n'
const linked = d => { for (const [id, start] of [['m3', '2027-01-11T18:30:00.000Z'], ['m2', '2027-01-08T23:00:00.000Z']]) { const m = d.meetings.find(x => x.id === id); m.source = { calendar: '', uid: id, seen: { title: m.title, start, minutes: m.minutes } } } }

/* A backup file of someone else's made-up data: 6 people, 16 meetings, 7 goals and 9 rated days, saved on 3 January 2027, 9:12 pm in Los Angeles */
const backupFile = () => {
  const user = JSON.parse(readFileSync(new URL('./user.json', import.meta.url), 'utf8'))
  const data = { ...user, meetings: user.meetings.slice(0, 16), goals: user.goals.slice(0, 7), pulses: user.pulses.slice(0, 9) }
  return Buffer.from(JSON.stringify({ app: 'guru', exported: '2027-01-04T05:12:00.000Z', data, drafts: [] }))
}

const INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23F84 Instagram 444.0.0.31.65 (iPhone18,3; iOS 26_5_2; en_US; en; scale=3.00; 1206x2622; IABMV/1; 1047335181) NW/7 Safari/604.1'
const ZALO = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo iOS/625 ZaloTheme/light ZaloLanguage/vn'
const FACEBOOK = 'Mozilla/5.0 (Linux; Android 16; Pixel 10 Build/BP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/575.1.0.55.73;IABMV/1;]'

export const STATES = {
  /* Today */
  today: { at: today, extra: ['Lunar day'] }, lunarday: { at: today }, other: { at: '#/today/2027-01-11' }, blank: { at: today, user: nobody, extra: ['Tomorrow', 'Lunar day'] },
  evening: { at: today, now: '2027-01-07T20:12:00-08:00', act: [['tap', 'Spot on']], extra: ['Lunar day'] },
  /* The browser's own question comes once Today is there; Sam said no to the card long ago, so that is forgotten here */
  installnote: { at: today, installPrompt: 'dismissed', user: d => { delete d.settings.seen['home-note'] }, extra: ['Lunar day'] },
  why: { at: today + '?sheet=why' }, share: { at: today + '?sheet=share' },
  /* Plan. The current week folds past days into the row of small cells.
     The drawing week:open is a Thursday; the app asks only at the end of a week, so it has no partner.
     adddate also shows the leap-month check required by the Plan order. */
  week: { at: '#/plan/week' }, month: { at: '#/plan/month' }, year: { at: '#/plan/year' }, life: { at: '#/plan/life' }, findday: { at: '#/plan/week?sheet=find-day' },
  adddate: { at: '#/plan/month?sheet=date', act: [['type', 'What is it?', 'Memorial day for Grandfather'], ['tap', 'Vietnamese lunar'], ['type', 'Day', '10'], ['pick', 'Lunar month', 'Tháng 12 (Chạp)']] },
  addgoal: { at: '#/plan/week?sheet=goal&for=week', act: [['type', 'What do you want?', 'Walk after lunch'], ['tap', 'A habit'], ['tap', '3 times a week']] },
  review: { at: '#/plan/week?sheet=review', now: '2027-01-10T19:00:00-08:00' },
  /* People */
  people: { at: '#/people' }, nobody: { at: '#/people', user: d => { d.people = [] } }, person: { at: '#/people/dana' }, friend: { at: '#/people/linh' }, client: { at: '#/people/minh' }, nobirthday: { at: '#/people/kim', user: kim },
  addperson: { at: '#/people?sheet=person', act: [['type', 'Name', 'Kim Ngo'], ['tap', 'Coworker'], ['type', 'Day', '4'], ['pick', 'Month', 'May']] }, reach: { at: today + '?sheet=reach:linh' },
  /* Meetings */
  prep: { at: today + '?sheet=prep:m1' }, prep2: { at: today + '?sheet=prep:m2' },
  debrief: { at: today + '?sheet=debrief:yesterday&said=well', act: [['type', 'Anything to remember?', 'Priya wants the new numbers as one table.'], ['type', 'Something to do next?', 'Send Priya the table'], ['tap', 'Monday']] },
  addmeeting: { at: today + '?sheet=meeting', now: '2027-01-07T14:08:00-08:00', act: [['type', 'Say it the way you would write it to a friend', 'Budget review with Minh tomorrow 2:30pm for 30 min']] },
  importcal: { at: today + '?sheet=calendar-in', user: linked, act: [['file', 'work-calendar.ics', Buffer.from(calendar)], ['tap', 'Dentist']] },
  /* Welcome. What is saved already stands in the steps, so they can be opened one by one */
  /* Opened from a message in the small browser of another app: Instagram (no link leads out), Zalo on an iPhone, Facebook on Android */
  gateapp: { at: '', user: null, ios: 'iphone', userAgent: INSTAGRAM, invite: 'LOTUS-7' }, 'gateapp:open': { at: '', user: null, ios: 'iphone', userAgent: ZALO, invite: 'LOTUS-7' }, 'gateapp:android': { at: '', user: null, userAgent: FACEBOOK, invite: 'LOTUS-7' },
  gate: { at: '', user: null }, gatehome: { at: '', user: null, ios: 'iphone' }, 'gatehome:code': { at: '', user: null, ios: 'iphone', invite: 'LOTUS-7' },
  'w1:blank': { at: '#/welcome/1', ...start }, w1: { at: '#/welcome/1', ...start, act: sam },
  w2: { at: '#/welcome/2', beta: start.beta, act: [['tap', 'Roughly'], ['tap', 'Morning']] }, payoff: { at: '#/welcome/3', beta: start.beta }, w4: { at: '#/welcome/4', beta: start.beta, user: d => { delete d.profile.currentPlace } }, w5: { at: '#/welcome/5', beta: start.beta }, w6: { at: '#/welcome/6', beta: start.beta }, 'w6:done': { at: '#/welcome/6', beta: start.beta, user: d => { d.settings.seen['thirty-days'] = '2027-01-08' } },
  lunarborn: { at: '#/welcome/1?sheet=lunar-birthday', ...start, act: [['type', 'Day', '18'], ['pick', 'Lunar month', 'Tháng 2'], ['pick', 'Lunar year', 'Canh Ngọ, 1990']] },
  papers: { at: '#/welcome/1?sheet=two-birthdays', beta: start.beta, user: d => { d.profile.paperBirthDate = '1990-01-01' } },
  /* Ask, Me and the charts */
  asknew: { at: '#/ask' }, me: { at: '#/me', system: true }, chart: { at: '#/me?sheet=chart' }, tuvi: { at: '#/me?sheet=chart&tab=tuvi' }, tuvi0: { at: '#/me?sheet=chart&tab=tuvi', user: d => { delete d.profile.birth.time; d.profile.birth.timeTier = 'not_public' } }, bazi: { at: '#/me?sheet=chart&tab=bazi' }, places: { at: '#/me?sheet=chart&tab=places', act: [['type', 'City', 'Lisbon'], ['choose', 'Lisbon Lisbon, Portugal']] },
  calout: { at: thirty }, 'calout:open': { at: thirty, act: [['tap', 'Choose what goes in']] }, 'calout:ios': { at: thirty, ios: 'iphone' }, 'calout:done': { at: thirty, act: [['tap', 'Make the file']] },
  'calout:doneios': { at: thirty, ios: 'iphone', act: [['tap', 'Make the file']] },
  'calout:google': { at: thirty, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0 Safari/537.36', user: d => { d.settings.calendarApp = 'google' } },
  'calout:donegoogle': { at: thirty, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0 Safari/537.36', user: d => { d.settings.calendarApp = 'google' }, act: [['tap', 'Make the file']] },
  'calout:computer': { at: thirty, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0.0.0 Safari/537.36', user: d => { d.settings.calendarApp = 'file' } },
  'calout:again': { at: thirty, user: d => { d.settings.seen['thirty-days'] = '2026-12-11' } },
  'me:safari': { at: '#/me', ios: 'iphone', system: true }, restore: { at: '#/me?sheet=restore', system: true, act: [['file', 'guru-backup.json', backupFile()]] },
  delall: { at: '#/me?sheet=delete-all', system: true }, install: { at: '#/me?sheet=install', ios: 'iphone', beta: { unlocked: true, onboarded: true, code: 'LOTUS-7' } },
  broke: { at:'#/welcome/1', beta:start.beta, broken:'**/Welcome-*.js' },
  undo: { at:'#/people/minh', act:[['tap','Delete Minh']] },
  update: { at:'#/plan/week', update:true },
  nosave: { at:today+'?sheet=note&with=linh', storage:'full', act:[['type','Note','A note waiting to save'],['tap','Save'],['tap','Close']] },
  unread: { at: today, user: '{"version":2,"people":[{"na' }, newer: { at: today, user: d => { d.version = 99 } },
}
