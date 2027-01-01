// Writes data.js for the drawings: one user, one afternoon (Thursday 7 January 2027, 2:08 pm in Los Angeles), every number and text from read.mjs.
// node docs/leaf/prototype/run.mjs make-data.mjs
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as r from './read.mjs'
import * as e from './eng'
if (Intl.DateTimeFormat().resolvedOptions().timeZone !== 'America/Los_Angeles') throw new Error('run with TZ=America/Los_Angeles')
const now = new Date(2027, 0, 7, 14, 8), eve = new Date(2027, 0, 7, 20, 12), ctx = r.sampleContext(now), { addDays, isoDate } = e.dates
const min = d => d.getHours() * 60 + d.getMinutes()
const win = w => w && { id: w.id, kind: w.kind, state: w.state, a: min(w.start), b: min(w.end), p: min(w.peak), when: r.range(w.start, w.end), title: w.title, why: w.why }
const day = (d, at) => { const x = r.dayReading(ctx, d, at), { tide, windows, next, meetings, ...rest } = x
  return { ...rest, from: 420, to: 1320, pts: tide.points.map(p => [p.m, Math.round(p.level * 10) / 10]), windows: windows.map(win), next: win(next), meetings: meetings.map(m => ({ id: m.id, title: m.title, a: min(m.start), b: min(m.end) })) } }
const days = {}; for (let i = -10; i <= 31; i++) { const d = addDays(new Date(2027, 0, 7, 12), i); days[isoDate(d)] = day(d, now) }
const P = id => ctx.people.find(p => p.id === id), M = id => ctx.meetings.find(m => m.id === id), plan = p => ({ ...p, best: win(p.best) })
const week = r.weekReading(ctx, new Date(2027, 0, 7, 12), now), month = r.monthReading(ctx, 2027, 0, now), year = r.yearReading(ctx, 2027, now), iso = d => d.toISOString()
const cyc = c => ({ ...c, start: iso(c.start), end: iso(c.end), peaks: c.peaks.map(iso), curve: c.curve.map(p => [Math.round(p.t / 864e5), Math.round(p.v * 100) / 100]) })
const chart = { points: ctx.chart.points.map(p => ({ name: p.name, lon: Math.round(p.lon * 100) / 100, sign: p.sign, retro: !!p.retrograde })), houses: ctx.chart.houses ?? ctx.chart.cusps ?? null }
const born = e.dates.parseIsoDate(ctx.birth.date), sign = b => ctx.chart.points.find(p => p.name === b)?.sign
const tv = e.eastern.tuVi(ctx.birth.date, ctx.birth.time), bz = e.eastern.baZi(ctx.birth.date, ctx.birth.time, 7), MS = e.eastern.MAIN_STARS_PLAIN
const SHORT = { Mệnh: 'You', 'Phụ Mẫu': 'Parents', 'Phúc Đức': 'Inner peace', 'Điền Trạch': 'Home', 'Quan Lộc': 'Career', 'Nô Bộc': 'Friends', 'Thiên Di': 'Travel', 'Tật Ách': 'Health', 'Tài Bạch': 'Money', 'Tử Tức': 'Children', 'Phu Thê': 'Partner', 'Huynh Đệ': 'Siblings' }
const tuvi = tv.palaces.map(p => ({ branch: p.branch, title: SHORT[p.palace], name: p.palace, stars: p.stars, words: p.stars.map(s => MS[s]), own: p.branch === tv.menhBranch, later: p.isThan }))
const jd = e.astro.jdFromDate(new Date(Date.UTC(1990, 2, 14, 1, 30))), places = [['Los Angeles', 34.05, -118.24], ['Hồ Chí Minh City', 10.82, 106.63], ['Lisbon', 38.72, -9.14]].map(([name, lat, lon]) => { const x = e.eastern.relocate(jd, { name, lat, lon }); return { name, asc: x.ascSign, mc: x.mcSign, text: x.text } })
const lucky = e.almanac.almanac(new Date(2027, 0, 7, 12)), lunarday = { title: `${lucky.label}, ngày ${lucky.dayName}`, hours: lucky.lucky }
const picks = e.finddate.findDates({ chart: ctx.chart, place: ctx.place, purpose: 'ask', from: now, days: 30, count: 3, weekdays: ctx.workdays, hours: ctx.hours, workHours: ctx.workHours, workdays: ctx.workdays })
const G = {
  now: '2027-01-07T14:08', today: '2027-01-07', name: 'Sam', days,
  eve: day(new Date(2027, 0, 7, 12), eve), why: r.whyDay(ctx, now, now),
  week: { ...week, days: week.days.map(plan) }, month: { ...month, turning: month.turning.map(t => ({ ...t, at: iso(t.at) })) }, plan: Object.fromEntries(Array.from({ length: 31 }, (_, i) => { const d = new Date(2027, 0, 1 + i, 12); return [isoDate(d), plan(r.planDay(ctx, d, now))] })),
  year: { ...year, running: year.running.map(cyc), coming: year.coming.map(cyc) }, life: r.lifeReading(ctx, now),
  people: r.peopleRows(ctx, now), dana: r.personReading(ctx, P('sample-dana'), now), linh: r.personReading(ctx, P('sample-linh'), now), minh: r.personReading(ctx, P('sample-minh'), now),
  prep: r.prepFor(ctx, M('sample-m1'), now), pricing: r.prepFor(ctx, M('sample-m2'), now), next: { ...r.prepFor(ctx, M('sample-m1'), now) }, debrief: { id: 'sample-yesterday', title: 'Data review', with: 'Priya', when: 'Yesterday, 3 pm' },
  reach: r.someoneToReach(ctx, now), reach2: r.someoneToReach(ctx, now, ['sample-dana']), record: r.record(ctx, now), goals: ctx.goals,
  me: { born: `${born.getDate()} ${r.MO[born.getMonth()]} ${born.getFullYear()}`, key: r.markKey({ birth: ctx.birth }), numeral: born.getDate(), weekday: r.WD[born.getDay()], month: `${r.MO[born.getMonth()]} ${born.getFullYear()}`, lunar: e.almanac.almanac(born).label, sun: sign('Sun'), moon: sign('Moon'), rising: sign('Ascendant'), sunCopy: r.signCopy[sign('Sun')], moonCopy: r.signCopy[sign('Moon')], risingCopy: r.signCopy[sign('Ascendant')], chart, tuvi, bazi: bz, places },
  lunarday, tomorrow: r.tomorrowLines,
  picks: picks.map(p => { const d = e.dates.parseIsoDate(p.date), pd = r.planDay(ctx, d, now); return { ...plan(pd), window: p.window && { when: r.range(p.window.start, p.window.end) }, reasons: p.reasons } }),
}
writeFileSync(join(process.env.HERE, 'data.js'), '// Made by make-data.mjs from the real engine and the real texts. Do not edit by hand.\nconst G = ' + JSON.stringify(G, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v) + '\n')
if (process.argv[2] === 'print') {
  const show = (t, o) => console.log(`\n# ${t}\n` + JSON.stringify(o, null, 1).slice(0, 5200))
  for (const k of process.argv[3].split(',')) show(k, G[k])
}
