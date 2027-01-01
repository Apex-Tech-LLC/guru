// Working reference of the reading layer (docs/leaf/SPEC.md, 5.10): the engine's numbers plus the written lines, as finished text, for one made-up user.
// The drawings were made with it. The app's version lives in src/reading/* with tests. How to run it: see run.mjs next to this file.
// Simpler than the plan on purpose, and the plan wins: no check-in tuning, no reading without a birthday, always the 12-hour clock and day before month,
// turning points without eclipses, seasons and own peaks and without a limit, prep openers that do not look at the title, no sign certainty for people.
import * as e from './eng'
import { OPENERS, OPENERS_FOR, MOVES, SKIPS, TOMORROW } from '../../../src/content/day'
import { GOOD_FOR, CAREFUL } from '../../../src/content/windows'
import { WHY_DAY, WHY_HOUR } from '../../../src/content/why'
import { CYCLES } from '../../../src/content/cycles'
import { MILESTONES, CHAPTERS } from '../../../src/content/milestones'
import { TURNING, YEAR } from '../../../src/content/turning'
import { SIGN } from '../../../src/content/signs'
import { TRAITS, TODAY_WITH, PAIR } from '../../../src/content/people'
import { OPENERS_BY_ELEMENT, PREP_DO, PREP_SKIP, TIMING, MESSAGES } from '../../../src/content/prep'
import { pick } from '../../../src/content/pick'

const { dayIndex, dayRange } = e.day, { dayTide, nextGood } = e.tide, { addDays, isoDate, startOfDay, parseIsoDate } = e.dates
export const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const KEY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
export const dayNo = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)
const cap = s => s[0].toUpperCase() + s.slice(1)

// ---- times ----
const hm = d => ({ s: (d.getHours() % 12 || 12) + (d.getMinutes() ? ':' + String(d.getMinutes()).padStart(2, '0') : ''), ap: d.getHours() < 12 ? 'am' : 'pm' })
export const time = d => { const x = hm(d); return `${x.s} ${x.ap}` }
export const range = (a, b) => { const x = hm(a), y = hm(b); return `${x.s}${x.ap === y.ap ? '' : ' ' + x.ap} to ${y.s} ${y.ap}` }
export const until = (d, now) => { const m = Math.round((d - now) / 6e4); return m < 60 ? `in ${m} min` : m < 1440 ? `in ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `in ${Math.round(m / 1440)} days` }
const dayWord = (d, now) => { const n = Math.round((startOfDay(d) - startOfDay(now)) / 864e5); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 1 && n < 7 ? 'on ' + WD[d.getDay()] : `on ${d.getDate()} ${MO[d.getMonth()]}` }
const shortDate = d => `${d.getDate()} ${MO[d.getMonth()]}`

// ---- a day ----
const STOP = new Set('day today the and for you your not one with'.split(' '))
const stem = w => { w = w.replace(/(ing|ed|es|s|ly)$/, ''); return w.length > 5 ? w.slice(0, 5) : w }
const words = t => new Set((t.toLowerCase().match(/[a-z']+/g) ?? []).filter(w => w.length > 2 && !STOP.has(w)).map(stem))
const clash = (a, b) => { const x = words(a); return [...words(b)].some(w => x.has(w)) }
export const levelOf = ix => ix.quality === 'slow' ? (ix.score < 23 ? 0 : 1) : ix.quality === 'steady' ? 2 : ix.score < 78.5 ? 3 : 4
export function themes(parts) {
  const sum = new Map(); for (const p of parts) if (p.to in MOVES) sum.set(p.to, (sum.get(p.to) ?? 0) + p.value)
  const all = [...sum].sort((a, b) => b[1] - a[1])
  return { up: all.filter(x => x[1] > 0), down: all.filter(x => x[1] < 0).reverse(), all }
}
const RULER = { sun: 'Sun', mon: 'Moon', tue: 'Mars', wed: 'Mercury', thu: 'Jupiter', fri: 'Venus', sat: 'Saturn' }
export function sayFor(ctx, ix, day, used) {
  const n = dayNo(day), t = themes(ix.parts), slow = ix.quality === 'slow', when = ctx.workdays.includes(day.getDay()) ? 'work' : 'home', ruler = RULER[KEY[day.getDay()]]
  const lead = (slow ? t.down[0] ?? t.up[0] : t.up[0] ?? [ruler])[0]
  const move = pick(MOVES[lead][slow ? 'ease' : 'lean'], ctx.seed + 'move' + lead, n, { when, used }).text
  const pool = n % 2 === 0 ? OPENERS[ix.quality] : OPENERS_FOR[lead][ix.quality]
  let opener; for (let s = 0; s < pool.length; s++) { opener = pick(pool, ctx.seed + 'open', Math.floor(n / 2), { skip: s }).text; if (!clash(opener, move)) break }
  return { opener, move, lead, when, t, slow, n }
}
const slotOf = (ctx, d) => d.getHours() < ctx.workHours[0] ? 'morning' : d.getHours() >= ctx.workHours[1] ? 'evening' : ctx.workdays.includes(d.getDay()) ? 'work' : 'home'
const slotWords = (ctx, w, i, n, used) => w.kind === 'good'
  ? pick(GOOD_FOR[w.ruler][w.slot].map((text, j) => ({ id: `${w.ruler}-${w.slot}-${j}`, text })), ctx.seed + 'good' + w.ruler, n + i, { used }).text
  : pick(CAREFUL[w.ruler], ctx.seed + 'care' + w.ruler, n, { when: w.slot === 'work' ? 'work' : 'home', used }).text
const whyRows = (parts, words) => {
  const sum = new Map(); for (const p of parts) if (words[p.to]) sum.set(p.to, (sum.get(p.to) ?? 0) + p.value)
  const all = [...sum].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])), top = Math.abs(all[0]?.[1] ?? 1)
  return all.map(([k, v]) => ({ id: k, text: words[k][v > 0 ? 'up' : 'down'], value: Math.round(v / top * 100) }))
}
export const tideOf = (ctx, day) => dayTide(ctx.chart, day, ctx.place, { from: ctx.hours[0], to: ctx.hours[1], workHours: ctx.workHours, workdays: ctx.workdays, tune: ctx.tune })
export function windowsOf(ctx, day, now, used = new Set()) {
  const tide = tideOf(ctx, day), n = dayNo(day)
  const mk = (x, i) => { const w = { ...x, slot: slotOf(ctx, x.start) }; return { id: `${isoDate(day)}-${w.kind}-${i}`, start: w.start, end: w.end, peak: w.peak, level: w.level, ruler: w.ruler, slot: w.slot, kind: w.kind === 'careful' ? 'careful' : i ? 'good' : 'best',
    state: w.end <= now ? 'past' : w.start <= now ? 'now' : 'ahead', title: slotWords(ctx, w, i, n, used), why: whyRows(w.parts.map(p => ({ ...p, to: p.to in WHY_HOUR ? p.to : p.from })), WHY_HOUR).slice(0, 2) } }
  return { tide, rows: [...tide.good.map(mk), ...tide.careful.map(mk)].sort((a, b) => a.start - b.start) }
}
export function dayReading(ctx, day, now) {
  const ix = dayIndex(ctx.chart, day, ctx.tune), used = new Set(), s = sayFor(ctx, ix, day, used), { t, lead, slow, when, n } = s
  const line = (pool, seed) => pick(pool, ctx.seed + seed, n, { when, used }).text
  const nextUp = t.up.map(x => x[0]).filter(x => x !== lead), nextDown = t.down.map(x => x[0]).filter(x => x !== lead), rest = t.all.map(x => x[0]).filter(x => x !== lead)
  const doPts = [...new Set([...(slow ? nextDown : nextUp), ...rest])].slice(0, 2)
  const skipPts = [...new Set([...t.down.map(x => x[0]), ...[...t.all].reverse().map(x => x[0])])].slice(0, 2)
  const dos = doPts.map(x => line(MOVES[x][slow ? 'ease' : 'lean'], 'move' + x)), skips = skipPts.map(x => line(SKIPS[x], 'skip' + x))
  const { tide, rows } = windowsOf(ctx, day, now, used), lunar = e.almanac.almanac(day), moon = e.sky.moonPhase(new Date(+startOfDay(day) + 21 * 36e5))
  return {
    date: isoDate(day), key: KEY[day.getDay()], numeral: day.getDate(), weekday: WD[day.getDay()], month: `${MO[day.getMonth()]} ${day.getFullYear()}`, quality: ix.quality, score: ix.score, level: levelOf(ix), kind: `${cap(ix.quality)} day`,
    lunar: lunar.label, lunarDay: [lunar.lunar.day, lunar.lunar.month], moon, say: `${s.opener} ${s.move}`, line: s.move, do: dos, skip: skips, tide, windows: rows,
    next: rows.filter(w => w.kind !== 'careful' && w.end > now).sort((a, b) => a.start - b.start)[0] ?? null,
    meetings: ctx.meetings.filter(m => !m.cancelled && isoDate(new Date(m.start)) === isoDate(day)).map(m => ({ id: m.id, title: m.title, start: new Date(m.start), end: new Date(+new Date(m.start) + m.minutes * 6e4) })),
  }
}
export function whyDay(ctx, day, now) {
  const ix = dayIndex(ctx.chart, day, ctx.tune), all61 = dayRange(ctx.chart, addDays(day, -30), 61, ctx.tune), around = all61.filter(d => d.date !== ix.date), lower = around.filter(d => d.score < ix.score).length
  const all = whyRows(ix.parts, WHY_DAY), up = all.filter(r => r.value > 0), down = all.filter(r => r.value < 0)
  return { around: all61.map(d => ({ date: d.date, level: Math.round(d.score) })), compared: lower >= 30 ? `Stronger than ${lower} of the 60 days around it` : `Quieter than ${60 - lower} of the 60 days around it`, place: Math.round(lower / 60 * 100), day: [...up.slice(0, 3), ...down.slice(0, 2)].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)), hours: windowsOf(ctx, day, now).rows.map(w => ({ id: w.id, when: range(w.start, w.end), kind: w.kind, text: w.why[0]?.text ?? '' })) }
}
/** What kind of time a meeting has: at least half of it inside a window counts. */
export function hourRead(ctx, start, end, lens, seed = '') {
  const { rows } = windowsOf(ctx, start, ctx.now), half = (end - start) / 2
  const hit = rows.find(w => Math.min(+w.end, +end) - Math.max(+w.start, +start) >= half), kind = hit?.kind ?? 'even'
  return { kind, label: { best: 'Best hour', good: 'Good hour', even: 'Ordinary hour', careful: 'Careful hour' }[kind], text: pick(TIMING[kind][lens], ctx.seed + 'timing' + seed, dayNo(start)).text }
}

// ---- week, month, year, life ----
const WORK = ['boss', 'coworker', 'co-founder', 'client', 'investor']
export const lensOf = p => WORK.includes(p.role) ? 'work' : 'personal'
export const first = p => p.name.split(' ')[0]
const birthMD = p => p.birth?.monthDay ?? p.birth?.date?.slice(5)
const daysToBirthday = (p, now) => { const md = birthMD(p); if (!md) return null; const [m, d] = md.split('-').map(Number), t = startOfDay(now); let b = new Date(t.getFullYear(), m - 1, d); if (b < t) b = new Date(t.getFullYear() + 1, m - 1, d); return Math.round((b - t) / 864e5) }
export function marksOf(ctx, day) {
  const iso = isoDate(day), md = iso.slice(5), l = e.almanac.almanac(day).lunar
  return [
    ...ctx.meetings.filter(m => isoDate(new Date(m.start)) === iso).map(m => ({ kind: 'meeting', text: `${m.title}, ${time(new Date(m.start))}` })),
    ...ctx.people.filter(p => birthMD(p) === md).map(p => ({ kind: 'birthday', text: `${first(p)}'s birthday` })),
    ...ctx.people.flatMap(p => p.followUps.filter(f => f.due === iso && !f.doneAt).map(f => ({ kind: 'follow-up', text: `${f.text}, ${first(p)}` }))),
    ...ctx.dates.filter(d => d.calendar === 'lunar' ? d.month === l.month && d.day === l.day : `${d.month}-${d.day}` === `${day.getMonth() + 1}-${day.getDate()}`).map(d => ({ kind: 'date', text: d.title })),
  ]
}
export function planDay(ctx, day, now) {
  const ix = dayIndex(ctx.chart, day, ctx.tune), s = sayFor(ctx, ix, day, new Set()), { rows } = windowsOf(ctx, day, now), d = Math.round((startOfDay(day) - startOfDay(now)) / 864e5)
  return { date: isoDate(day), key: KEY[day.getDay()], numeral: day.getDate(), weekday: WD[day.getDay()], quality: ix.quality, kind: `${cap(ix.quality)} day`, score: ix.score, level: levelOf(ix), line: s.move, best: rows.find(w => w.kind === 'best') ?? null, marks: marksOf(ctx, day), when: d < 0 ? 'past' : d ? 'ahead' : 'today' }
}
const list = a => a.length < 2 ? a[0] : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven']
export function weekReading(ctx, from, now) {
  const days = Array.from({ length: 7 }, (_, i) => planDay(ctx, addDays(from, i), now)), strong = days.filter(d => d.quality === 'strong').map(d => d.when === 'today' ? 'today' : d.weekday), top = [...days].sort((a, b) => b.score - a.score)[0]
  return { days, line: strong.length ? `${NUM[strong.length]} strong ${strong.length === 1 ? 'day' : 'days'} this week: ${list(strong)}.` : `No strong day this week. ${top.weekday} is the best of it.` }
}
const jd = d => +d / 864e5 + 2440587.5, fromJd = j => new Date((j - 2440587.5) * 864e5)
export function turnings(ctx, from, to) {
  const out = [], a = jd(from), b = jd(to), n = dayNo(from), used = new Set()
  const add = (id, at, kind, key, more = {}) => { const c = TURNING[key], l = pick(c.lines, ctx.seed + key, Math.floor(dayNo(at) / 29), { used }).text; out.push({ id, at, kind, title: c.title, text: l.replace('{until}', more.until ?? ''), key: KEY[at.getDay()], numeral: at.getDate(), sky: more.sky }) }
  for (const p of e.findLunarPhases(a, b, { phases: ['new-moon', 'full-moon'] })) { const at = fromJd(p.jdUT); add(`${p.phase}-${isoDate(at)}`, at, 'moon', p.phase, { sky: p.phase === 'new-moon' ? 'New moon' : 'Full moon' }) }
  const st = e.findStations('Mercury', a, b + 40)
  st.forEach((s, i) => { const at = fromJd(s.jdUT); if (s.jdUT > b) return; if (s.type === 'retrograde') add('check-start', at, 'check', 'check-start', { until: st[i + 1] ? shortDate(fromJd(st[i + 1].jdUT)) : 'the end of the month' }); else add('check-end', at, 'check', 'check-end') })
  for (const d of ctx.dates) for (let x = new Date(from); x <= to; x = addDays(x, 1)) { const l = e.almanac.almanac(x).lunar; if (d.calendar === 'lunar' && l.month === d.month && l.day === d.day) out.push({ id: d.id, at: x, kind: 'date', title: d.title, text: `${d.day} tháng ${d.month} in the lunar calendar.`, key: KEY[x.getDay()], numeral: x.getDate() }) }
  return out.sort((x, y) => x.at - y.at)
}
export function monthReading(ctx, y, m0, now) {
  const len = new Date(y, m0 + 1, 0).getDate(), ixs = dayRange(ctx.chart, new Date(y, m0, 1, 12), len, ctx.tune)
  return {
    title: `${MO[m0]} ${y}`, blanks: new Date(y, m0, 1).getDay(),
    days: ixs.map((ix, i) => { const d = new Date(y, m0, i + 1, 12), l = e.almanac.almanac(d).lunar, k = Math.round((startOfDay(d) - startOfDay(now)) / 864e5); return { date: ix.date, numeral: i + 1, lunar: l.day === 1 ? `1/${l.month}` : String(l.day), level: levelOf(ix), quality: ix.quality, marks: marksOf(ctx, d), when: k < 0 ? 'past' : k ? 'ahead' : 'today' } }),
    turning: turnings(ctx, new Date(y, m0, 1), new Date(y, m0 + 1, 0, 23, 59)),
  }
}
const cycleRow = (c, now) => {
  const copy = CYCLES[c.body][c.point][c.tone], open = MO[c.start.getMonth()], later = c.peaks.filter(p => p > now), state = c.end < now ? 'past' : c.start <= now ? 'now' : 'ahead', near = later[0] ?? c.peaks.at(-1), yr = d => d.getFullYear() === now.getFullYear() ? '' : ' ' + d.getFullYear()
  const when = state === 'now' ? `Now until ${shortDate(c.end)}${yr(c.end)}${later.length ? `, strongest around ${shortDate(near)}` : ''}` : state === 'ahead' ? `From ${open}${yr(c.start)}, strongest around ${shortDate(near)}${yr(near)}` : `Ended ${shortDate(c.end)}`
  return { id: c.id, title: copy.title, text: copy.text, tone: c.tone, state, start: c.start, end: c.end, peaks: c.peaks, curve: c.curve, when, weight: c.weight }
}
export function yearReading(ctx, y, now) {
  const from = new Date(y, 0, 1), to = new Date(y, 11, 31, 23, 59), all = e.cycles.cycles(ctx.chart, from, to).filter(c => c.end > now), seen = new Set()
  const rows = all.sort((a, b) => b.weight - a.weight).map(c => cycleRow(c, now)).filter(r => !seen.has(r.title) && seen.add(r.title)).slice(0, 7)
  const running = rows.filter(r => r.state === 'now').sort((a, b) => a.end - b.end), coming = rows.filter(r => r.state === 'ahead').sort((a, b) => a.start - b.start)
  const open = [...running, ...coming].filter(r => r.tone === 'open' && r.end.getFullYear() === y).sort((a, b) => b.weight - a.weight)[0], test = coming.filter(r => r.tone === 'test' && (!open || r.start > open.start)).sort((a, b) => b.weight - a.weight)[0]
  const tone = open && test ? 'mixed' : open ? 'open' : test ? 'test' : 'quiet', line = pick(YEAR[tone], ctx.seed + 'year', y).text.replace('{until}', open ? MO[open.end.getMonth()] : '').replace('{from}', test ? MO[test.start.getMonth()] : '')
  const days = dayRange(ctx.chart, new Date(y, 0, 1, 12), 365, ctx.tune), weeks = []
  for (let i = 0; i < 365; i += 7) { const w = days.slice(i, i + 7); weeks.push({ from: w[0].date, level: w.reduce((s, d) => s + d.score, 0) / w.length }) }
  const smooth = weeks.map((w, i) => { let s = 0, k = 0; for (let j = -2; j <= 2; j++) if (weeks[i + j]) { const g = Math.exp(-j * j / 2.4); s += weeks[i + j].level * g; k += g } return { from: w.from, level: s / k } })
  return { line, weeks: smooth, running, coming }
}
export function lifeReading(ctx, now) {
  const age = e.dates.ageOn(ctx.birth.date, now), i = Math.min(CHAPTERS.length - 1, Math.floor(age / 7)), all = e.milestones.milestones(ctx.chart, ctx.birth.date, now)
  const past = all.filter(m => m.state === 'past').slice(-2), on = all.filter(m => m.state === 'now'), next = all.filter(m => m.state === 'ahead').slice(0, 4)
  return { age, chapter: { from: i * 7, to: i * 7 + 6, ...CHAPTERS[i] }, milestones: [...past, ...on, ...next].map(m => ({ id: m.id, title: MILESTONES[m.kind].title, text: MILESTONES[m.kind][m.state], state: m.state, age: m.age, peak: m.peak, when: m.state === 'past' ? `${m.peak.getFullYear()}, when you were ${m.age}` : m.state === 'now' ? `Now until ${MO[m.end.getMonth()]} ${m.end.getFullYear()}` : `${m.peak.getFullYear()}, when you are ${m.age}` })) }
}

// ---- people ----
const ROLE = { boss: 'Your boss', coworker: 'Coworker', 'co-founder': 'Co-founder', client: 'Client', investor: 'Investor', partner: 'Partner', dating: 'Dating', friend: 'Friend', family: 'Family', other: 'Someone you know' }
const ELEMENT = ['Fire', 'Earth', 'Air', 'Water'], SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'], elementOf = s => ELEMENT[SIGNS.indexOf(s) % 4]
export const chartOf = b => b?.date ? e.astro.natalChart(e.astro.birthInputFrom(b)) : null
const signIn = (c, body) => c?.points.find(p => p.name === body)?.sign ?? null
const need = (ctx, p, now) => {
  const m = ctx.meetings.filter(x => x.attendeeIds.includes(p.id) && new Date(+new Date(x.start) + x.minutes * 6e4) > now).sort((a, b) => a.start < b.start ? -1 : 1)[0], f = p.followUps.filter(x => !x.doneAt).sort((a, b) => (a.due ?? '9') < (b.due ?? '9') ? -1 : 1)[0], b = daysToBirthday(p, now), cold = Math.round((startOfDay(now) - startOfDay(new Date(p.lastContact))) / 864e5)
  const soon = m && isoDate(new Date(m.start)) === isoDate(now), late = f?.due && f.due <= isoDate(now), birth = b === 0 ? 'Birthday today' : b === 1 ? 'Birthday tomorrow' : `Birthday ${dayWord(addDays(now, b), now)}`
  if (soon) return [0, 'meeting', `${m.title}, ${time(new Date(m.start))} today`]
  if (late) return [1, 'follow-up', `${f.text}, was due ${dayWord(parseIsoDate(f.due), now)}`]
  if (b !== null && b <= 14) return [2, 'birthday', birth]
  if (m) return [3, 'meeting', `${m.title} ${dayWord(new Date(m.start), now)}`]
  if (f?.due) return [4, 'follow-up', `${f.text}, due ${dayWord(parseIsoDate(f.due), now)}`]
  if (cold > 30) return [5, 'cold', `${cold} days since you talked`]
  return [6, null, cold < 2 ? 'You talked yesterday' : `You talked ${cold} days ago`]
}
export const markKey = p => p.birth?.date ? KEY[parseIsoDate(p.birth.date).getDay()] : 'blank'
export const initials = n => n.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
export const subOf = p => p.title && p.org ? `${ROLE[p.role]}, ${p.title}` : p.org ? `${ROLE[p.role]}, ${p.org}` : ROLE[p.role]
export function peopleRows(ctx, now) {
  return ctx.people.map(p => { const [rank, why, live] = need(ctx, p, now); return { id: p.id, name: p.name, first: first(p), initials: initials(p.name), sub: subOf(p), key: markKey(p), live, need: why, rank, lens: lensOf(p) } }).sort((a, b) => a.rank - b.rank || (a.name < b.name ? -1 : 1))
}
const SITUATION = { ask: ['Asking for something', 'Mercury'], 'bad-news': ['Giving bad news', 'Mercury'], quiet: ['When {name} goes quiet', 'Moon'], disagree: ['When you disagree', 'Mars'], thanks: ['Saying thank you', 'Venus'], cares: ['What {name} cares about', 'Sun'] }
const LINK_TITLE = { easy: 'What comes easily', hard: 'What needs care' }
export function personReading(ctx, p, now) {
  const chart = chartOf(p.birth), lens = lensOf(p), name = first(p), n = dayNo(now), fill = t => t.replaceAll('{name}', name), ix = dayIndex(ctx.chart, now, ctx.tune), used = new Set()
  const row = k => { const [title, body] = SITUATION[k], sign = signIn(chart, body); return sign ? { id: k, title: fill(title), text: fill(TRAITS[k][sign][lens]) } : null }
  const order = lens === 'work' ? ['ask', 'bad-news', 'quiet', 'cares', 'disagree', 'thanks'] : ['ask', 'disagree', 'cares', 'quiet', 'thanks', 'bad-news'], rows = order.map(row).filter(Boolean)
  const mine = p.manual.map((text, i) => ({ id: `mine-${i}`, title: 'You wrote', text }))
  const m = ctx.meetings.filter(x => x.attendeeIds.includes(p.id) && new Date(+new Date(x.start) + x.minutes * 6e4) > now).sort((a, b) => a.start < b.start ? -1 : 1)[0]
  const { rows: win } = windowsOf(ctx, now, now), cur = win.find(w => w.start <= now && w.end > now), after = win.find(w => w.start > now)
  const nowText = cur ? `${{ best: 'One of your best hours', good: 'A good hour', careful: 'A careful hour' }[cur.kind]} until ${time(cur.end)}` : after ? `An ordinary hour until ${time(after.start)}` : 'An ordinary evening from here'
  const place = p.lives ?? ctx.place, me = { chart: ctx.chart, place: ctx.place }, them = chart ? { chart, place } : null
  const ask = opts => them ? e.together.sharedTimes(me, them, now, 8, opts) : []
  const shared = lens === 'work' ? ask({ hours: ctx.workHours, weekdays: ctx.workdays }) : [...ask({ hours: [18, 21], weekdays: ctx.workdays }), ...ask({ hours: [9, 21], weekdays: [0, 1, 2, 3, 4, 5, 6].filter(d => !ctx.workdays.includes(d)) })]
  const best = []; for (const s of shared.filter(s => s.start > now).sort((a, b) => b.level - a.level)) if (best.length < 3 && !best.some(x => isoDate(x.start) === isoDate(s.start))) best.push(s)
  const b = p.birth?.date ? parseIsoDate(p.birth.date) : null, bd = daysToBirthday(p, now)
  const links = chart ? pairOf(ctx.chart, chart).map(([body, side]) => ({ id: `${body}-${side}`, title: LINK_TITLE[side], text: PAIR[body][side][lens] })) : []
  return {
    id: p.id, name: p.name, first: name, initials: initials(p.name), lens, key: markKey(p), numeral: b ? b.getDate() : null, sub: subOf(p), org: p.org ?? null,
    born: b ? `Born ${b.getDate()} ${MO[b.getMonth()]} ${b.getFullYear()}` : null, countdown: bd === null ? null : bd === 0 ? 'Birthday today' : bd === 1 ? 'Birthday tomorrow' : `Birthday in ${bd} days`,
    next: m ? { id: m.id, title: m.title, when: `${cap(dayWord(new Date(m.start), now)).replace(/^On /, '')}, ${range(new Date(m.start), new Date(+new Date(m.start) + m.minutes * 6e4))}`, until: until(new Date(m.start), now), hour: hourRead(ctx, new Date(m.start), new Date(+new Date(m.start) + m.minutes * 6e4), lens, p.id) } : null,
    open: p.followUps.filter(f => !f.doneAt).map(f => ({ id: f.id, text: f.text, late: !!f.due && f.due < isoDate(now), due: f.due ? `${f.due < isoDate(now) ? 'Was due' : 'Due'} ${dayWord(parseIsoDate(f.due), now)}` : null })),
    today: fill(pick(TODAY_WITH[ix.quality][lens], ctx.seed + p.id, n, { used }).text), nowText,
    shared: best.sort((a, b) => a.start - b.start).map(s => ({ day: s.start.getDate(), key: KEY[s.start.getDay()], when: `${cap(dayWord(s.start, now)).replace(/^On /, '')}, ${range(s.start, s.end)}`, level: s.level })),
    rows: [...mine, ...rows].slice(0, 3), more: [...mine, ...rows].slice(3), pair: links,
    signs: { sun: signIn(chart, 'Sun'), moon: p.birth?.time ? signIn(chart, 'Moon') : null, rising: p.birth?.time ? chart?.points.find(q => q.name === 'Ascendant')?.sign ?? null : null, missing: p.birth?.time ? null : `Without ${name}'s birth time, GURU leaves Moon and Rising out.` },
    notes: p.notes.map(x => ({ id: x.id, text: x.text, when: `${cap(dayWord(new Date(x.at), now)).replace(/^On /, '')}` })), source: p.birthSource, keep: lens === 'work' ? `${name} is ${p.role === 'boss' ? 'your boss' : `a ${p.role}`}, so GURU keeps this to work.` : null,
  }
}
/** The closest links between two charts, at most four, easy and hard in turn. */
function pairOf(a, b) {
  const PTS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Saturn'], out = []
  for (const x of a.points) for (const y of b.points) if (PTS.includes(x.name) && PTS.includes(y.name)) { const r = e.astro.aspectBetween(x.lon, y.lon, .7); if (r) out.push({ body: ['Sun', 'Moon'].includes(x.name) ? y.name : x.name, side: ['square', 'opposition'].includes(r.rule.type) ? 'hard' : 'easy', close: r.orb / r.rule.orb }) }
  const seen = new Set(), res = []; for (const l of out.sort((p, q) => p.close - q.close)) { const k = l.body + l.side; if (!seen.has(k) && res.filter(r => r[1] === l.side).length < 2) { seen.add(k); res.push([l.body, l.side]) } }
  return res.slice(0, 4)
}
export function prepFor(ctx, m, now) {
  const start = new Date(m.start), end = new Date(+start + m.minutes * 6e4), RANK = ['boss', 'investor', 'client', 'co-founder', 'coworker', 'partner', 'dating', 'family', 'friend', 'other'], who = ctx.people.filter(p => m.attendeeIds.includes(p.id)).sort((a, b) => RANK.indexOf(a.role) - RANK.indexOf(b.role)), lens = who.length && who.every(p => lensOf(p) === 'personal') ? 'personal' : 'work'
  return {
    id: m.id, title: m.title, when: range(start, end), day: cap(dayWord(start, now)).replace(/^On /, ''), until: until(start, now), hour: hourRead(ctx, start, end, lens, m.id),
    people: who.map(p => {
      const c = chartOf(p.birth), el = elementOf(signIn(c, 'Sun') ?? 'Libra'), n = dayNo(start), used = new Set(), l = lensOf(p), many = (pool, k, tag) => Array.from({ length: k }, () => pick(pool[el][l], ctx.seed + p.id + tag, n, { used }).text.replaceAll('{name}', first(p)))
      return { id: p.id, name: p.name, first: first(p), initials: initials(p.name), key: markKey(p), openers: many(OPENERS_BY_ELEMENT, 3, 'open'), do: many(PREP_DO, 2, 'do'), skip: many(PREP_SKIP, 2, 'skip'), note: p.notes[0] ? { text: p.notes[0].text, when: cap(dayWord(new Date(p.notes[0].at), now)).replace(/^On /, '') } : null, open: p.followUps.filter(f => !f.doneAt).map(f => ({ text: f.text, due: f.due ? `${f.due < isoDate(now) ? 'Was due' : 'Due'} ${dayWord(parseIsoDate(f.due), now)}` : '' })) }
    }),
  }
}
export function someoneToReach(ctx, now, not = []) {
  const rows = ctx.people.filter(p => !not.includes(p.id)).map(p => { const b = daysToBirthday(p, now), f = p.followUps.find(x => !x.doneAt && x.due && x.due < isoDate(now)), cold = Math.round((startOfDay(now) - startOfDay(new Date(p.lastContact))) / 864e5); return b !== null && b <= 7 ? [b, p, 'birthday'] : f ? [20, p, 'follow-up'] : cold > 30 ? [100 - cold, p, 'cold'] : null }).filter(Boolean).sort((a, b) => a[0] - b[0])
  if (!rows.length) return null
  const [, p, reason] = rows[0], l = lensOf(p), used = new Set(), bd = daysToBirthday(p, now), cold = Math.round((startOfDay(now) - startOfDay(new Date(p.lastContact))) / 864e5)
  const line = reason === 'birthday' ? (bd === 0 ? 'Birthday today.' : bd === 1 ? 'Birthday tomorrow.' : `Birthday ${dayWord(addDays(now, bd), now)}.`) : reason === 'follow-up' ? p.followUps[0].text : `${cold} days since you talked.`
  return { id: p.id, name: p.name, first: first(p), initials: initials(p.name), key: markKey(p), sub: subOf(p), reason, line, note: p.notes[0]?.text ?? null, messages: Array.from({ length: 3 }, () => pick(MESSAGES[reason === 'birthday' ? 'birthday' : 'reach-out'][l], ctx.seed + p.id, dayNo(now), { used }).text.replaceAll('{name}', first(p))) }
}
export function record(ctx, now) {
  const days = Array.from({ length: 14 }, (_, i) => { const d = addDays(now, i - 14), iso = isoDate(d), p = ctx.pulses.find(x => x.date === iso && !x.meetingId); return { date: iso, numeral: d.getDate(), weekday: WD[d.getDay()][0], rating: p?.rating ?? null } }), rated = days.filter(d => d.rating), points = rated.reduce((s, d) => s + ({ spot_on: 1, mixed: .5, off: 0 })[d.rating], 0)
  return { days, line: rated.length < 5 ? `Rate ${5 - rated.length} more days and GURU starts to adjust to you.` : `GURU matched ${Math.floor(points)} of your last ${rated.length} days.` }
}
export const signCopy = SIGN, tomorrowLines = TOMORROW

export function sampleContext(now) {
  const s = e.sample, birth = s.SAMPLE_BIRTH, x = s.sampleExtras(now)
  return { chart: chartOf(birth), birth, seed: birth.date, place: { lat: 34.0522, lon: -118.2437, tz: 'America/Los_Angeles' }, hours: [7, 22], workHours: [9, 17], workdays: [1, 2, 3, 4, 5], people: s.samplePeople(now), meetings: s.sampleMeetings(now), goals: x.goals, pulses: x.pulses, dates: x.dates, now }
}
if (process.argv[2] === 'people') {
  const now = new Date(2027, 0, 7, 14, 8), ctx = sampleContext(now)
  console.log(JSON.stringify({ list: peopleRows(ctx, now), pages: ctx.people.map(p => personReading(ctx, p, now)), prep: ctx.meetings.filter(m => new Date(m.start) > now).map(m => prepFor(ctx, m, now)), reach: someoneToReach(ctx, now, ['sample-dana', 'sample-minh']) }, null, 1))
}
if (process.argv[2] === 'days') {
  const now = new Date(2027, 0, 7, 14, 8), ctx = sampleContext(now)
  for (let i = 0; i < +(process.argv[3] ?? 14); i++) { const r = dayReading(ctx, new Date(2027, 0, 1 + i, 12), now); console.log(`\n${r.weekday} ${r.numeral} ${r.kind} ${r.score} L${r.level} (${r.lunar}, moon ${Math.round(r.moon.lit * 100)}%)  ${r.say}\n   DO ${r.do.join(' / ')}\n   SKIP ${r.skip.join(' / ')}\n   ${r.windows.map(w => `${range(w.start, w.end)} ${w.kind}: ${w.title}`).join(' | ')}`) }
}
