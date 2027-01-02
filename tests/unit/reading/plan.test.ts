import { describe, expect, it, vi } from 'vitest'
import { execFileSync } from 'node:child_process'
import { buildSync } from 'esbuild'
import { resolve } from 'node:path'
import { datePicks, datesAhead, goalRows, lifeReading, monthReading, planDay, weekReading, yearReading } from '../../../src/reading/plan'
import { dayReading } from '../../../src/reading/day'
import { readerOf, levelOf } from '../../../src/reading/shared'
import { dayIndex } from '../../../src/engine/day'
import { addDays, isoDate } from '../../../src/engine/dates'
import { lunarToSolar } from '../../../src/engine/lunar'
import * as dayEngine from '../../../src/engine/day'
import * as tideEngine from '../../../src/engine/tide'
import * as dateEngine from '../../../src/engine/finddate'
import * as cycleEngine from '../../../src/engine/cycles'
import * as milestoneEngine from '../../../src/engine/milestones'
import { YEAR } from '../../../src/content/turning'
import { checkText, sampleData } from './check'
import { NOW, sam } from '../ask/check'
import { takenTimes } from '../../../src/reading/times'
import { withDeviceZone } from '../../fixtures/leaf/chart'

describe('planning from the same day leaf', () => {
  it('keeps monthly activity picks inside their hours before comparing the days', () => withDeviceZone('America/Los_Angeles', () => {
    const data = sam()
    for (const hours of [[11.5, 14], [18, 21]] as [number, number][]) {
      const picks = datePicks(data, { from: NOW, days: 24, hours }, NOW)
      expect(picks.length).toBeGreaterThan(0)
      expect(picks.every(p => p.window)).toBe(true)
      for (const pick of picks) {
        expect(pick.window!.start.getHours() + pick.window!.start.getMinutes() / 60).toBeGreaterThanOrEqual(hours[0])
        expect(pick.window!.end.getHours() + pick.window!.end.getMinutes() / 60).toBeLessThanOrEqual(hours[1])
      }
    }
  }))
  it('offers free hours in Find a good day over an explicit range, with the same certain chart as People', () => {
    withDeviceZone('America/Los_Angeles', () => {
      const data = sam()
      for (const personId of [undefined, 'dana', 'linh']) {
        const picks = datePicks(data, { purpose: 'sign', personId, days: 7, from: new Date('2027-01-10T00:00:00-08:00') }, NOW)
        expect(picks.length).toBeGreaterThan(0)
        for (const p of picks) {
          expect(p.date >= '2027-01-10' && p.date <= '2027-01-16').toBe(true)
          if (!p.window) continue
          const w = p.window
          expect(+w.end - +w.start).toBeGreaterThanOrEqual(1800000)
          expect(takenTimes(data).some(b => w.start < b.end && w.end > b.start)).toBe(false)
          if (personId !== 'linh') { expect(w.start.getHours()).toBeGreaterThanOrEqual(personId ? 9 : 8); expect(w.end.getHours()).toBeLessThanOrEqual(personId ? 17 : 20) }
          else expect(w.start.getHours()).toBeGreaterThanOrEqual(data.settings.workdays.includes(w.start.getDay()) ? 18 : 9)
        }
      }
    })
  })
  it('keeps the day line, score and level identical for 60 dates', () => {
    const data = sampleData(), now = new Date(2027, 0, 7, 13)
    for (let i = 0; i < 60; i++) {
      const day = addDays(now, i), leaf = dayReading(data, day, now), plan = planDay(data, day, now)
      expect([plan.line, plan.score, plan.level]).toEqual([leaf.line, leaf.score, leaf.level])
      checkText(plan.line)
    }
    const week = weekReading(data, now, now)
    expect(new Set(week.days.map(d => d.line)).size).toBe(7)
    expect(week.line.toLowerCase()).toContain(['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][week.days.filter(d => d.quality === 'strong').length])
  })

  it.each([0, 1, 2, 7])('counts %i strong days and uses singular grammar', count => {
    const data = sampleData(), now = new Date(2027, 0, 7, 13), original = dayEngine.dayIndex
    const spy = vi.spyOn(dayEngine, 'dayIndex').mockImplementation((chart, day, tune) => {
      const ix = original(chart, day, tune), strong = (day.getDate() - 7 + 31) % 31 < count
      return { ...ix, score: strong ? 70 : 50, quality: strong ? 'strong' : 'steady' }
    })
    try {
      const week = weekReading(data, now, now)
      expect(week.days.filter(d => d.quality === 'strong')).toHaveLength(count)
      expect(week.line).toMatch(count === 0 ? /^No strong day/ : count === 1 ? /^One strong day this week:/ : new RegExp(`^${count === 2 ? 'Two' : 'Seven'} strong days this week:`))
      checkText(week.line)
      expect(weekReading(data, addDays(now, 14), now).line).not.toContain('this week')
    } finally { spy.mockRestore() }
  })

  it.each([
    ['two left', [3, 7, 9], 7, 'Two strong days left this week: today and Saturday.'],
    ['one left', [3, 4, 8], 7, 'One strong day left this week: Friday.'],
    ['none left', [3, 4], 7, /^No strong day left this week\. The best is (today|Friday|Saturday)\.$/],
    ['the last day is strong', [3, 9], 9, 'One strong day left this week: today.'],
    ['the last day is not', [3, 4], 9, 'Today is the last day of this week.'],
    ['the first day counts all seven', [3, 4], 3, 'Two strong days this week: today and Monday.'],
  ] as [string, number[], number, string | RegExp][])('speaks only of the days that are left: %s', (_, strongDays, today, line) => {
    const data = sampleData(), sunday = new Date(2027, 0, 3, 12), original = dayEngine.dayIndex
    const spy = vi.spyOn(dayEngine, 'dayIndex').mockImplementation((chart, day, tune) => {
      const strong = strongDays.includes(day.getDate())
      return { ...original(chart, day, tune), score: strong ? 70 : 50, quality: strong ? 'strong' : 'steady' }
    })
    try {
      const week = weekReading(data, sunday, new Date(2027, 0, today, 13))
      expect(week.days).toHaveLength(7)
      if (typeof line === 'string') expect(week.line).toBe(line)
      else expect(week.line).toMatch(line)
      checkText(week.line)
    } finally { spy.mockRestore() }
  })

  it('names a birthday the way people are called', () => {
    const data = sampleData(), now = new Date(2027, 0, 7, 13)
    const names = ['Nguyễn Văn Minh', 'Thomas Lee', 'Anh Tuan', 'Dana Smith']
    names.forEach((name, i) => data.people.push({ id: `p${i}`, name, role: 'friend', circle: 'inner', birth: { monthDay: '01-08' }, notes: [], manual: [], followUps: [], createdAt: now.toISOString() }))
    const titles = ["Minh's birthday", "Thomas' birthday", "Anh Tuan's birthday", "Dana's birthday"].sort()
    expect(datesAhead(data, now).filter(d => d.kind === 'birthday').map(d => d.title).sort()).toEqual(titles)
    expect(planDay(data, addDays(now, 1), now).marks.filter(m => m.kind === 'birthday').map(m => m.text).sort()).toEqual(titles)
  })

  it('builds month levels without an hour curve and handles marks and lunar dates', () => {
    const data = sampleData(), now = new Date(2027, 0, 7, 13), reader = readerOf(data, now)
    data.people.push({ id: 'dana', name: 'Dana Smith', role: 'boss', circle: 'inner', birth: { monthDay: '01-08' }, notes: [], manual: [], followUps: [{ id: 'f', text: 'Send the dates', due: '2027-01-08', createdAt: now.toISOString() }], createdAt: now.toISOString() })
    data.meetings.push({ id: 'm', title: 'One to one with Dana', start: new Date(2027, 0, 8, 15).toISOString(), minutes: 30, attendeeIds: ['dana'] })
    data.meetings.push({ ...data.meetings[0], id: 'cancelled', cancelled: true })
    data.dates.push({ id: 'kept', title: 'Remember Grandfather', calendar: 'lunar', month: 12, day: 10, createdAt: now.toISOString() })
    const tide = vi.spyOn(tideEngine, 'dayTide'), month = monthReading(data, 2027, 0, now)
    expect(tide).not.toHaveBeenCalled(); tide.mockRestore()
    for (const day of month.days) {
      const date = new Date(2027, 0, day.numeral), ix = dayIndex(reader.chart!, date, reader.tuneFor(date))
      expect(day.level).toBe(levelOf(ix)); checkText(day.label)
    }
    const eighth = month.days[7]
    expect(eighth.marks.map(m => m.kind)).toEqual(['meeting', 'birthday', 'follow-up'])
    expect(eighth.label).toContain('One to one with Dana, 3 pm')
    expect(datesAhead(data, now).map(d => d.title)).toContain("Dana's birthday")
    expect(month.turning.length).toBeLessThanOrEqual(6)
    expect(month.turning.map(t => t.date)).toEqual(month.turning.map(t => t.date).sort())
    expect(month.turning.some(t => t.id.startsWith('kept'))).toBe(true)
    data.settings.lunar = false
    const plain = monthReading(data, 2027, 1, now)
    expect(plain.turning.some(t => t.kind === 'lunar')).toBe(false)
    expect(plain.days.every(d => d.lunar === null)).toBe(true)
    expect(monthReading(data, 2028, 1, now).days).toHaveLength(29)
    expect(monthReading(data, 2027, 11, now).days.at(-1)?.date).toBe('2027-12-31')
  })

  it('replaces the moon with its eclipse and keeps holidays out of leap months', () => {
    const data = sampleData(), now = new Date(2027, 0, 7)
    delete data.profile.birth
    const feb = monthReading(data, 2027, 1, now)
    expect(feb.turning.filter(t => t.kind === 'eclipse').map(t => t.sky)).toEqual(['Solar eclipse'])
    for (const e of feb.turning.filter(t => t.kind === 'eclipse')) expect(feb.turning.some(t => t.kind === 'moon' && t.date === e.date)).toBe(false)
    expect(feb.turning.some(t => t.title === 'Tết, the lunar new year')).toBe(true)
    expect(lunarToSolar(5, 5, 2009, true, 7)).not.toBeNull()
    expect(monthReading(data, 2009, 5, now).turning.some(t => t.title === 'Tết Đoan Ngọ')).toBe(false)
    expect(weekReading(data, now, now).line).toBe('Add your birthday to see which days are strong.')
    expect(yearReading(data, 2027, now)).toBeNull(); expect(lifeReading(data, now)).toBeNull()
    expect(datePicks(data, { purpose: 'ask', days: 14 }, now)).toEqual([])
  })

  it('reads complete cycles the same in adjacent years and has a leap-year curve', () => {
    const data = sampleData(), now = new Date(2027, 0, 7), y = yearReading(data, 2027, now)!, next = yearReading(data, 2028, now)!
    const rows = [...y.running, ...y.coming]
    expect(rows.length).toBeLessThanOrEqual(7); expect(new Set(rows.map(c => c.title)).size).toBe(rows.length)
    ;[y.line, ...rows.flatMap(c => [c.title, c.text, c.when])].forEach(t => checkText(t))
    const common = rows.filter(c => [...next.running, ...next.coming].some(other => other.id === c.id))
    expect(common.length).toBeGreaterThan(0)
    for (const c of common) {
      const other = [...next.running, ...next.coming].find(x => x.id === c.id)
      expect([other!.title, other!.text, other!.start, other!.end, other!.peaks, other!.curve]).toEqual([c.title, c.text, c.start, c.end, c.peaks, c.curve])
    }
    expect(next.weeks.at(-1)?.from).toBe('2028-12-30')
    const life = lifeReading(data, now)!
    expect(life.age).toBe(38); expect(life.chapter.from).toBe(35)
    expect(life.milestones.filter(m => m.state === 'past').length).toBeLessThanOrEqual(2)
    expect(life.milestones.filter(m => m.state === 'ahead').length).toBeLessThanOrEqual(4)
  }, 10000)

  it.each(['ask', 'sign', 'start', 'finish'] as const)('offers three distinct dates and explanations for %s', purpose => {
    const data = sampleData(), now = new Date(2027, 0, 7, 13)
    const picks = datePicks(data, { purpose, days: 30, personId: 'deleted' }, now)
    expect(picks).toHaveLength(3); expect(new Set(picks.map(p => p.date)).size).toBe(3); expect(new Set(picks.map(p => p.text)).size).toBe(3)
    expect(picks.map(p => p.fit)).toEqual(picks.map(p => p.fit).sort((a, b) => b - a))
    for (const p of picks) { expect(p.text).not.toMatch(/name|deleted/); expect(p.window === null || p.window.start >= now).toBe(true) }
  })

  it('does not call an above-average steady date a strong day', () => {
    const data = sampleData(), now = new Date(2027, 0, 7)
    const find = vi.spyOn(dateEngine, 'findDates').mockReturnValue(Array.from({ length: 3 }, (_, i) => ({
      date: isoDate(addDays(now, i * 2)), index: { date: isoDate(addDays(now, i * 2)), quality: 'steady', score: 55, parts: [] },
      fit: 60 - i, window: null, retrograde: false, reasons: [{ body: ['Venus', 'Mercury', 'Jupiter'][i], value: 10 }, { body: 'Day', value: 5 }],
    })))
    try {
      const picks = datePicks(data, { purpose: 'ask', days: 14 }, now)
      expect(picks).toHaveLength(3)
      for (const p of picks) {
        expect(p.sub).toMatch(/^Steady day(, best |$)/); expect(p.text).not.toContain('Your whole day is strong')
        checkText(p.text)
      }
      expect(picks[0].text).toContain('though the day itself is ordinary')
    } finally { find.mockRestore() }
  })

  it('counts repeating goals by the regional week and uses one time', () => {
    const data = sampleData(), now = new Date(2027, 0, 7)
    data.goals.push({ id: 'g', title: 'Walk after lunch', horizon: 'week', status: 'active', perWeek: 1, ticks: [isoDate(now)], createdAt: now.toISOString() })
    expect(goalRows(data, 'week', now)[0]).toMatchObject({ done: true, times: { done: 1, of: 1, text: '1\u00a0of\u00a01 time' } })
  })

  it('starts the month grid with the regional weekday and adds seasons only in astrology mode', () => {
    const original = Intl.DateTimeFormat.prototype.resolvedOptions
    const locale = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (this: Intl.DateTimeFormat) {
      return { ...original.call(this), locale: 'de-DE' }
    })
    try {
      const data = sampleData(); delete data.profile.birth
      const now = new Date(2027, 2, 1), plain = monthReading(data, 2027, 2, now)
      expect(plain.blanks).toBe(0); expect(plain.weekdays[0]).toBe('Mon')
      expect(plain.turning.some(t => t.kind === 'season')).toBe(false)
      data.settings.readingStyle = 'astro'
      expect(monthReading(data, 2027, 2, now).turning.some(t => t.kind === 'season')).toBe(true)
      expect(dayReading(data, now, now).dayName).toBe("Moon's day")
    } finally { locale.mockRestore() }
  })

  it('opens each planning span cold within the reading budget', () => {
    const data = sampleData(); data.profile.currentPlace = { name: 'Los Angeles', lat: 34.05, lon: -118.24, tz: 'America/Los_Angeles' }
    const source = `import { dayReading, hoursOf } from './src/reading/day'; import { weekReading, monthReading, yearReading, lifeReading } from './src/reading/plan'; import { formatOf } from './src/lib/format';
      const data=${JSON.stringify(data)}, now=new Date(2027,0,7,13), name=process.argv[2];
      if(name==='zones') {
        data.settings.waking=[0,24];
        for(const [month,number] of [[2,14],[10,7],[2,28],[9,31],[1,28],[11,31]]) {
          const day=new Date(2027,month,number,0), next=new Date(2027,month,number+1,0), leaf=dayReading(data,day,day), tide=hoursOf(data,day,day).tide;
          if(formatOf(data.settings).relative(next,day)!=='tomorrow'||!leaf.say||tide.points.length!==(next-day)/600000+1)throw Error('Calendar-day or clock-change error');
        }
        process.stdout.write(JSON.stringify({ready:true}));
      } else {
      const run={day:()=>dayReading(data,now,now),week:()=>weekReading(data,now,now),month:()=>monthReading(data,2027,0,now),year:()=>yearReading(data,2027,now),life:()=>lifeReading(data,now)};
      const start=performance.now(); const result=run[name](); process.stdout.write(JSON.stringify({ms:performance.now()-start,ready:!!result})); }`
    const bundle = buildSync({ stdin: { contents: source, resolveDir: resolve('.'), loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', write: false }).outputFiles[0].text
    for (const [name, budget] of Object.entries({ day: 300, week: 1500, month: 1200, year: 2500, life: 4500 })) {
      const result = JSON.parse(execFileSync(process.execPath, ['-', name], { input: bundle, encoding: 'utf8', windowsHide: true, timeout: 30000, env: { ...process.env, TZ: 'America/Los_Angeles' } }))
      console.info(`R1 ${name} cold: ${result.ms.toFixed(1)} ms`)
      expect(result.ready).toBe(true); expect(result.ms, `${name} cold`).toBeLessThan(budget)
    }
    for (const TZ of ['America/Los_Angeles', 'Asia/Ho_Chi_Minh', 'Europe/London'])
      expect(JSON.parse(execFileSync(process.execPath, ['-', 'zones'], { input: bundle, encoding: 'utf8', windowsHide: true, timeout: 30000, env: { ...process.env, TZ } })).ready).toBe(true)
  }, 15000)

  it('keeps user titles and names literal and returns person IDs instead of addresses', () => {
    const data = sampleData(), now = new Date(2027, 0, 8, 9), title = 'Date night planning $& {name}'
    data.people.push({ id: 'love', name: 'Love', role: 'coworker', circle: 'inner', birth: { monthDay: '01-08' }, notes: [], manual: [],
      followUps: [{ id: 'f', text: title, due: '2027-01-08', createdAt: now.toISOString() }], createdAt: now.toISOString() })
    data.meetings.push({ id: 'm', title, start: now.toISOString(), minutes: 30, attendeeIds: ['love'] })
    data.dates.push({ id: 'd', title, personId: 'love', calendar: 'solar', month: 1, day: 8, createdAt: now.toISOString() })
    const marks = planDay(data, now, now).marks
    expect(marks.map(m => [m.kind, m.personId])).toEqual([['meeting', null], ['birthday', 'love'], ['follow-up', 'love'], ['date', 'love']])
    expect(marks.every(m => !('link' in m))).toBe(true)
    expect(marks.map(m => m.text)).toEqual([`${title}, 9\u00a0am`, "Love's birthday", `${title}, Love`, title])
    expect(datesAhead(data, now).map(d => d.title)).toContain(title)
    expect(monthReading(data, 2027, 0, now).turning.find(t => t.id.startsWith('d-'))?.title).toBe(title)
  })

  it('shows your own reminders of a day, and ends the text with the hour, also for a person\'s', () => {
    const data = sampleData(), now = new Date(2027, 0, 8, 7)
    data.settings.clock = '12'
    data.reminders = [{ id: 'bank', text: 'Call the bank', due: '2027-01-08', at: '10:00', createdAt: now.toISOString() }, { id: 'paper', text: 'Buy rice paper', due: '2027-01-08', createdAt: now.toISOString() },
      { id: 'done', text: 'Done', due: '2027-01-08', doneAt: now.toISOString(), createdAt: now.toISOString() }]
    data.people.push({ id: 'dana2', name: 'Dana Whitfield', role: 'coworker', circle: 'active', notes: [], manual: [], createdAt: now.toISOString(), followUps: [
      { id: 'dates', text: 'Send the revised dates', due: '2027-01-08', at: '10:00', createdAt: now.toISOString() }, { id: 'plain', text: 'Send the deck', due: '2027-01-08', createdAt: now.toISOString() }] })
    const marks = planDay(data, now, now).marks.filter(m => m.kind === 'follow-up')
    expect(marks.map(m => [m.id, m.personId, m.text.replace(/\u00a0/g, ' ')])).toEqual([
      ['bank', null, 'Call the bank, 10 am'], ['paper', null, 'Buy rice paper'], ['dates', 'dana2', 'Send the revised dates, Dana, 10 am'], ['plain', 'dana2', 'Send the deck, Dana']])
  })

  it('guards person templates before literal name insertion and adds too only to a strong day', () => {
    const now = new Date(2027, 0, 7)
    const quality = ['strong', 'steady', 'slow'] as const
    const find = vi.spyOn(dateEngine, 'findDates').mockReturnValue(quality.map((quality, i) => ({
      date: isoDate(addDays(now, i * 2)), index: { date: isoDate(addDays(now, i * 2)), score: [65, 55, 35][i], quality, parts: [] },
      fit: 70 - i, window: null, retrograde: false, reasons: [{ body: 'Person', value: 20 }, { body: 'Day', value: [15, 5, -15][i] }],
    })))
    try {
      for (const name of ['Love', '$&']) {
        const data = sampleData()
        data.people.push({ id: 'p', name, role: 'coworker', circle: 'inner', birth: { ...data.profile.birth }, manual: [], notes: [], followUps: [], createdAt: now.toISOString() })
        const picks = datePicks(data, { purpose: 'ask', personId: 'p', days: 14 }, now)
        expect(picks[0].text).toContain(`It is a good day for ${name} too`)
        expect(picks[1].text).toContain(`It is a good day for ${name}`)
        expect(picks[1].text).not.toContain(' too')
        expect(picks.some(p => p.text.includes('{name}'))).toBe(false)
        expect(find.mock.lastCall![0].tune).toEqual(readerOf(data, now).tuneFor(addDays(now, 2)))
      }
    } finally { find.mockRestore() }
  })

  it('uses distinct true reasons, helping first, including the grammatical check sentence', () => {
    const data = sampleData(), now = new Date(2027, 0, 7)
    const find = vi.spyOn(dateEngine, 'findDates').mockReturnValue(Array.from({ length: 3 }, (_, i) => ({
      date: isoDate(addDays(now, i * 2)), index: { date: isoDate(addDays(now, i * 2)), quality: 'strong', score: 65, parts: [
        { from: 'Venus', to: 'Venus', aspect: 'trine', value: 4 }, { from: 'Sun', to: 'Sun', aspect: 'trine', value: 2 },
      ] }, fit: 65 - i, window: null, retrograde: true, reasons: [{ body: 'Check', value: -10 }, { body: 'Day', value: 15 }, { body: 'Day', value: 15 }],
    })))
    try {
      const picks = datePicks(data, { purpose: 'sign', days: 14 }, now)
      expect(new Set(picks.map(p => p.text)).size).toBe(3)
      expect(picks[0].text).toBe('Your whole day is strong, though mistakes slip in more easily that week.')
      for (const p of picks) {
        const rows = p.text.replace(/\.$/, '').split(/\. |, though /).map(t => t.toLowerCase())
        expect(new Set(rows).size).toBe(rows.length); expect(rows.length).toBeLessThanOrEqual(2)
        expect(p.text).not.toMatch(/though read|strong\. Your whole day/); checkText(p.text)
      }
      expect(picks[1].text).not.toContain('Your whole day is strong')
      find.mockReturnValue(Array.from({ length: 3 }, (_, i) => ({ date: isoDate(addDays(now, i * 2)), index: { date: isoDate(addDays(now, i * 2)), quality: 'steady', score: 50, parts: [] }, fit: 50, window: null, retrograde: false, reasons: [{ body: 'Day', value: 0 }] })))
      expect(new Set(datePicks(data, { purpose: 'ask', days: 14 }, now).map(p => p.text)).size).toBe(3)
    } finally { find.mockRestore() }
  })

  it('keeps identical own dates and both full moons of one month, without raw sky terms', () => {
    const data = sampleData(), now = new Date(2027, 0, 7); delete data.profile.birth
    data.dates = ['one', 'two'].map(id => ({ id, title: 'Same name', calendar: 'solar', month: 1, day: 17, createdAt: now.toISOString() }))
    expect(monthReading(data, 2027, 0, now).turning.filter(t => t.kind === 'date').map(t => t.id)).toEqual(['one-2027-01-17', 'two-2027-01-17'])
    data.settings.readingStyle = 'astro'
    const moons = monthReading(data, 2026, 4, now).turning.filter(t => t.id.startsWith('full-moon'))
    expect(moons).toHaveLength(2)
    expect(new Set(moons.map(t => t.title)).size).toBe(2)
    for (const m of moons) expect(m.title).toContain(readerOf(data, now).f.day(m.at))
    for (const month of [1, 2, 4]) for (const t of monthReading(data, 2027, month, now).turning.filter(t => ['moon', 'check', 'season'].includes(t.kind))) expect(t.term).toBeUndefined()
  })

  it('bases the year sentence on shown cycles and later calendar months', () => {
    const data = sampleData(), now = new Date(2027, 0, 7)
    const make = (id: string, point: cycleEngine.CyclePoint, tone: 'open' | 'test', start: Date, end: Date, weight: number): cycleEngine.Cycle => ({ id, body: 'Saturn', point, aspect: 'trine', tone, start, end, peaks: [new Date(2027, 5, 1)], curve: [], weight })
    const shown = (['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Ascendant', 'Midheaven'] as const).map((p, i) => make(p, p, 'test', new Date(2026, 0, 1), new Date(2028, 11, 1), 10 - i))
    const spy = vi.spyOn(cycleEngine, 'cycles').mockReturnValue([...shown, make('hidden', 'Sun', 'open', new Date(2027, 2, 1), new Date(2027, 9, 1), 1)])
    try {
      expect(YEAR.quiet.map(l => l.text)).toContain(yearReading(data, 2027, now)!.line)
      spy.mockReturnValue([make('open', 'Sun', 'open', new Date(2026, 0, 1), new Date(2027, 0, 20), 10), make('test', 'Moon', 'test', new Date(2027, 2, 1), new Date(2028, 0, 1), 9)])
      expect(yearReading(data, 2027, now)!.line).toContain('March')
      spy.mockReturnValue([make('open', 'Sun', 'open', new Date(2026, 0, 1), new Date(2027, 2, 2), 10), make('test', 'Moon', 'test', new Date(2027, 2, 10), new Date(2028, 0, 1), 9)])
      const open = yearReading(data, 2027, now)!.line
      expect(open).toContain('March'); expect(open).not.toContain('From March')
      spy.mockReturnValue([make('open', 'Sun', 'open', new Date(2026, 0, 1), new Date(2027, 2, 2), 10), make('test', 'Moon', 'test', new Date(2027, 3, 10), new Date(2028, 0, 1), 9)])
      const mixed = yearReading(data, 2027, now)!.line
      expect(mixed).toContain('March'); expect(mixed).toContain('April')
    } finally { spy.mockRestore() }
  })

  it('shows four different upcoming milestone kinds and names a returning one again', () => {
    const data = sampleData(), now = new Date(2027, 0, 7); data.settings.readingStyle = 'astro'
    const make = (kind: milestoneEngine.MilestoneKind, year: number, state: 'past' | 'now' | 'ahead'): milestoneEngine.Milestone => ({ id: `${kind}-${year}`, kind, nth: 1, age: year - 1988, start: new Date(year, 0, 1), peak: new Date(year, 1, 1), end: new Date(year, 11, 1), state })
    const spy = vi.spyOn(milestoneEngine, 'milestones').mockReturnValue([make('saturn-return', 2017, 'past'), make('jupiter-return', 2027, 'now'), make('saturn-return', 2030, 'ahead'), make('node-return', 2031, 'ahead'), make('neptune-square', 2032, 'ahead'), make('jupiter-return', 2038, 'ahead'), make('saturn-return', 2047, 'ahead')])
    try {
      const rows = lifeReading(data, now)!.milestones
      expect(rows.filter(m => m.state === 'ahead')).toHaveLength(4)
      expect(rows.find(m => m.id === 'saturn-return-2030')?.title).toBe('The big review, again')
      expect(rows.find(m => m.id === 'jupiter-return-2038')?.title).toBe('A new round of chances, again')
      expect(rows.some(m => m.id === 'saturn-return-2047')).toBe(false)
      expect(rows.find(m => m.id === 'saturn-return-2030')?.term).toBe('Saturn return')
    } finally { spy.mockRestore() }
  })
})
