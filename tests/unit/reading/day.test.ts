import { describe, expect, it, vi } from 'vitest'
import { dayReading, dayWords, hourNow, hourRead, hoursOf, lunarDay, tomorrowOf, whyDay } from '../../../src/reading/day'
import { readerOf, sumsOf } from '../../../src/reading/shared'
import { addDays, isoDate } from '../../../src/engine/dates'
import { MOVES, SKIPS, OPENERS } from '../../../src/content/day'
import { WHY_HOUR } from '../../../src/content/why'
import * as shared from '../../../src/reading/shared'
import * as tideEngine from '../../../src/engine/tide'
import { checkText, sampleData } from './check'

describe('a day leaf and its hour sheets', () => {
  it('reads 8 birthdays for 60 days with usable, distinct, context-aware copy', () => {
    for (let chart = 0; chart < 8; chart++) {
      const data = sampleData(); data.profile.birth!.date = `${1980 + chart}-0${chart % 8 + 1}-1${chart}`
      data.settings.workdays = [0, 1, 4, 5]
      const seen: string[] = [], moves: string[] = []
      for (let i = 0; i < 60; i++) {
        const day = new Date(2027, 0, 1 + i, 12), r = dayReading(data, day, day)
        expect(r.say.length).toBeLessThanOrEqual(68)
        expect(seen.slice(-6)).not.toContain(r.say); seen.push(r.say)
        expect(moves.slice(-6)).not.toContain(r.line); moves.push(r.line)
        const lines = [r.line, ...r.do, ...r.skip, ...r.windows.map(w => w.title)]
        expect(new Set(lines).size).toBe(lines.length)
        ;[r.say, ...lines, ...r.windows.flatMap(w => w.why.map(x => x.text))].forEach(t => checkText(t))
        const wrong = data.settings.workdays.includes(day.getDay()) ? 'home' : 'work'
        const banned = Object.values(MOVES).flatMap(m => [...m.lean, ...m.ease]).concat(Object.values(SKIPS).flat()).filter(l => l.when === wrong).map(l => l.text)
        for (const line of [r.line, ...r.do, ...r.skip]) expect(banned).not.toContain(line)
        expect(r.do).toHaveLength(2); expect(r.skip).toHaveLength(2)
        expect(r.windows.map(w => w.start.getTime())).toEqual(r.windows.map(w => w.start.getTime()).sort((a, b) => a - b))
        for (const w of r.windows) {
          expect(w.why.length).toBeGreaterThan(0)
          expect(w.why.every(why => w.kind === 'careful' ? why.value < 0 : why.value > 0)).toBe(true)
        }
      }
    }
  }, 30000)

  it('keeps words all day, including after rating yesterday and adding a person', () => {
    const data = sampleData(), day = new Date(2027, 0, 7)
    for (let i = 2; i <= 6; i++) data.pulses.push({ id: `${i}`, date: isoDate(addDays(day, -i)), at: day.toISOString(), rating: 'spot_on' })
    const words = (h: number) => { const r = dayReading(data, day, new Date(2027, 0, 7, h)); return [r.say, ...r.do, ...r.skip, ...r.windows.map(w => w.title)] }
    const before = words(7)
    data.pulses.push({ id: 'yesterday', date: isoDate(addDays(day, -1)), at: new Date(2027, 0, 7, 9).toISOString(), rating: 'off' })
    expect(words(13)).toEqual(before); expect(words(21)).toEqual(before)
    expect(readerOf(data, day).tuneFor(day)).toEqual(readerOf({ ...data, pulses: data.pulses.slice(0, -1) }, day).tuneFor(day))
  })

  it('nets competing parts before picking a theme and omits the retrograde pseudo-point', () => {
    const data = sampleData(), day = new Date(2027, 0, 7), parts = [
      { from: 'Venus', to: 'Mercury', aspect: 'trine', value: 3 }, { from: 'Saturn', to: 'Mercury', aspect: 'square', value: -10 },
      { from: 'Moon', to: 'Venus', aspect: 'trine', value: 5 }, { from: 'Mercury', to: 'retrograde', aspect: 'retrograde', value: -2.5 }]
    expect(sumsOf(parts, MOVES)).toEqual([['Mercury', -7], ['Venus', 5]])
    const words = dayWords(readerOf(data, day), day, { date: isoDate(day), score: 70, quality: 'strong', parts })
    expect(MOVES.Venus.lean.map(l => l.text)).toContain(words.line)
  })

  it('honours missing data, waking hours, polar places, lunar switch and the chosen clock', () => {
    const data = sampleData(), day = new Date(2027, 5, 10, 13)
    data.profile.currentPlace = { name: 'Oslo', lat: 59.91, lon: 10.75, tz: 'Europe/Oslo' }
    data.settings.waking = [6.5, 23.5]; data.settings.clock = '24'
    const full = dayReading(data, day, day)
    expect(full.basis).toBe('full'); expect(full.windows.every(w => !/am|pm/.test(w.when))).toBe(true)
    expect(hourNow(data, new Date(2027, 5, 10, 3))).toBeNull()
    expect(whyDay(data, day, day)?.around).toHaveLength(61)
    expect(lunarDay(data, day, day)?.hours.every(h => h.state !== 'past')).toBe(true)
    expect(tomorrowOf(data, new Date(2027, 11, 31), day).date).toBe('2028-01-01')
    expect(hourRead(data, day, new Date(day.getTime() + 1800000), 'work')).not.toBeNull()
    delete data.profile.birth!.time
    expect(dayReading(data, day, day).basis).toBe('date')
    delete data.profile.birth; data.settings.lunar = false
    const none = dayReading(data, day, day)
    expect([none.basis, none.score, none.kind, none.tide, none.lunar]).toEqual(['none', null, null, null, null])
    expect(none.windows).toEqual([]); expect(none.do).toHaveLength(2)
    expect(hoursOf(data, day, day).tide).toBeNull(); expect(lunarDay(data, day, day)).toBeNull()
    expect(whyDay(data, day, day)).toBeNull()
  })

  it('reads the reported all-day Sunday without exhausting its morning pool', () => {
    const data = sampleData(); data.profile.birth!.date = '1996-02-11'
    data.profile.currentPlace = { name: 'Los Angeles', lat: 34.05, lon: -118.24, tz: 'America/Los_Angeles' }
    data.settings.waking = [0, 24]
    const day = new Date(2027, 2, 7, 9), r = dayReading(data, day, day)
    const titles = r.windows.map(w => w.title)
    expect(new Set(titles).size).toBe(titles.length)
    expect(titles).not.toContain('taking a new way to work')
    expect(r.do).toHaveLength(2); expect(r.skip).toHaveLength(2)
  })

  it('uses the shortest non-clashing opener, then the shortest opener, when no pair fits', () => {
    const data = sampleData(), day = new Date(2027, 0, 7), r = readerOf(data, day), pool = OPENERS.steady, original = [...pool]
    const move = dayWords(r, day, null).line
    try {
      pool.splice(0, pool.length, { id: 'clash', text: `${move} ${'extra '.repeat(15)}` }, { id: 'no-clash', text: 'Zebra '.repeat(30) })
      expect(dayWords(r, day, null).say).toMatch(/^Zebra /)
      pool.splice(0, pool.length, { id: 'shortest', text: `${move} ${'extra '.repeat(15)}` }, { id: 'longer', text: `${move} ${'extra '.repeat(25)}` })
      expect(dayWords(r, day, null).say).toBe(`${pool[0].text} ${move}`)
    } finally { pool.splice(0, pool.length, ...original) }
  })

  it('keeps user meeting titles literal and returns nothing for broken hour dates', () => {
    const data = sampleData(), now = new Date(2027, 0, 7, 9)
    data.people.push({ id: 'love', name: 'Love', role: 'coworker', circle: 'inner', manual: [], notes: [], followUps: [], createdAt: now.toISOString() })
    const title = 'Date night planning $& {name}'
    data.meetings.push({ id: 'm', title, attendeeIds: ['love'], start: now.toISOString(), minutes: 30 })
    expect(dayReading(data, now, now).meetings[0].title).toBe(title)
    expect(hourRead(data, new Date(NaN), now, 'work')).toBeNull()
    expect(hourRead(data, now, new Date(NaN), 'work')).toBeNull()
    expect(() => checkText('At 3 pm')).toThrow()
    checkText('At 3\u00a0pm')
  })

  it('freezes evidence by recording time so an old correction changes neither today nor tomorrow', () => {
    const data = sampleData(), day = new Date(2027, 0, 7), before = new Date(2027, 0, 6, 20), now = new Date(2027, 0, 7, 9)
    for (let i = 0; i < 6; i++) data.pulses.push({ id: `${i}`, date: isoDate(addDays(day, -i - 4)), at: new Date(2027, 0, 4, 18, i).toISOString(), rating: 'spot_on' })
    const yesterdayTomorrow = tomorrowOf(data, addDays(day, -1), before), today = dayReading(data, day, now), tomorrow = tomorrowOf(data, day, now)
    expect(today.quality).toBe(yesterdayTomorrow.quality)
    expect(today.windows.find(w => w.kind === 'best')?.when ?? null).toBe(yesterdayTomorrow.window?.when ?? null)
    const r = readerOf(data, now), oldTune = r.tuneFor(day), futureTune = r.tuneFor(addDays(now, 2))
    expect(r.tuneFor(addDays(now, 80))).toBe(futureTune)
    data.pulses.push(...data.pulses.map(p => ({ ...p, id: `correction-${p.id}`, at: now.toISOString(), rating: 'off' as const })))
    expect(readerOf(data, now).tuneFor(day)).toEqual(oldTune)
    expect(dayReading(data, day, now).say).toBe(today.say)
    expect(tomorrowOf(data, day, now)).toEqual(tomorrow)
    expect(readerOf(data, now).tuneFor(addDays(now, 2))).not.toEqual(futureTune)
  })

  it('uses a helping ruler reason when a good window has no helping contribution', () => {
    const data = sampleData(), now = new Date(2027, 0, 7, 9)
    const why = vi.spyOn(shared, 'whyRows').mockReturnValue([{ id: 'Saturn', text: WHY_HOUR.Saturn.down, value: -100 }])
    try {
      const good = hoursOf(data, now, now).windows.filter(w => w.kind !== 'careful')
      expect(good.length).toBeGreaterThan(0)
      for (const w of good) {
        expect(w.why).toHaveLength(1)
        expect(w.why[0].value).toBe(100)
        expect(w.why[0].text).toBe(WHY_HOUR[w.why[0].id as keyof typeof WHY_HOUR].up)
      }
    } finally { why.mockRestore() }
  })

  it('stops at an ordinary day or evening when there are no later windows', () => {
    const data = sampleData(); data.profile.birth!.date = '2001-02-02'; data.settings.waking = [0, 24]
    const tide = vi.spyOn(tideEngine, 'dayTide').mockReturnValue({ date: '2027-04-01', from: 0, to: 24, points: [], mean: 50, good: [], careful: [], sun: null, sharp: false })
    try {
      expect(hourNow(data, new Date(2027, 3, 1, 10))?.text).toBe('An ordinary day from here')
      expect(hourNow(data, new Date(2027, 3, 1, 20))?.text).toBe('An ordinary evening from here')
    } finally { tide.mockRestore() }
  })

  it('rotates hour lines over eight birthdays and 120 days without next-day repetition', () => {
    let total = 0, repeated = 0, maximum = 0, worst = ''
    for (let chart = 0; chart < 8; chart++) {
      const data = sampleData(); data.profile.birth!.date = `${1980 + chart}-0${chart % 8 + 1}-1${chart}`
      data.profile.currentPlace = { name: 'Los Angeles', lat: 34.05, lon: -118.24, tz: 'America/Los_Angeles' }
      const counts = new Map<string, number>(); let previous = new Set<string>()
      for (let i = 0; i < 120; i++) {
        const day = new Date(2027, 0, i + 1, 9), titles = hoursOf(data, day, day).windows.map(w => w.title)
        for (const title of titles) { total++; if (previous.has(title)) repeated++; counts.set(title, (counts.get(title) ?? 0) + 1) }
        previous = new Set(titles)
      }
      for (const [text, count] of counts) if (count > maximum) { maximum = count; worst = `${data.profile.birth!.date}: ${text}` }
    }
    expect(repeated / total).toBeLessThan(.01)
    expect(maximum, worst).toBeLessThanOrEqual(15)
  }, 30000)
})

it.each([[7, 1], [22, 6], [9, 17]] as [number, number][])('reads a meeting in the waking span %s to %s', (from, to) => {
  const data = sampleData(); data.settings.waking = [from, to]
  data.profile.birth!.date = '1986-04-22'
  const day = new Date(2027, 1, 8), overnight = to < from
  // A real window on either side of midnight gives the meeting its actual reading.
  const windows = hoursOf(data, day, day).windows
  expect(windows.length).toBeGreaterThan(0)
  for (const w of windows) {
    expect(hourRead(data, w.start, w.end, 'work')?.kind).toBe(w.kind)
  }
  if (overnight) {
    const start = new Date(2027, 1, 9, 0, 30), end = new Date(2027, 1, 9, 0, 50)
    const window = { start, end, peak: start, level: 90, kind: 'good' as const, slot: 'work' as const, ruler: 'Venus' as const, parts: [] }
    const engine = vi.spyOn(tideEngine, 'dayTide').mockImplementation((_chart, d) => ({ date: isoDate(d), from, to: to+24, points: [], mean: 50, good: d.getDate() === 8 ? [window] : [], careful: [], sun: null, sharp: false }))
    // Use a distinct birthday to bypass the already-warm tide cache.
    data.profile.birth!.date = from === 7 ? '1991-05-19' : '1992-05-19'
    try {
      expect(hourRead(data, start, end, 'work')?.kind).toBe('best')
      expect(hourNow(data, start)?.kind).toBe('best')
      data.meetings = [{ id: 'night', title: 'Night shift', start: start.toISOString(), minutes: 20, attendeeIds: [] }]
      expect(dayReading(data, start, start).meetings[0].hour?.kind).toBe('best')
    } finally { engine.mockRestore() }
  }
})
