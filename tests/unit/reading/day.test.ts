import { describe, expect, it } from 'vitest'
import { dayReading, dayWords, hourNow, hourRead, hoursOf, lunarDay, tomorrowOf, whyDay } from '../../../src/reading/day'
import { readerOf, sumsOf } from '../../../src/reading/shared'
import { addDays, isoDate } from '../../../src/engine/dates'
import { MOVES, SKIPS } from '../../../src/content/day'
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
})
