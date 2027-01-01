import { describe, expect, it } from 'vitest'
import { toTT, type CelestialBody } from 'celestine'
import { findAspectTimes } from 'celestine/events'
import { jdFromDate, natalChart } from '../../src/engine/astro'
import { addDays, isoDate, parseIsoDate } from '../../src/engine/dates'
import { milestones } from '../../src/engine/milestones'
import { sampleChart, withDeviceZone } from '../fixtures/leaf/chart'

describe('looking back and ahead in Life', () => {
  it('dates real returns from birth to 90 and updates their state without recomputing the life', () => withDeviceZone('America/Los_Angeles', () => {
    const chart = sampleChart(), start = performance.now()
    const list = milestones(chart, '1988-07-20', new Date(2027, 0, 1))
    const elapsed = performance.now() - start
    console.info(`leaf milestones: ${elapsed.toFixed(2)} ms`)
    expect(elapsed).toBeLessThan(1200)
    expect(list).toHaveLength(29)
    expect(list.every(m => m.age > 0 && m.age <= 90 && m.start <= m.peak && m.peak <= m.end)).toBe(true)
    expect(new Set(list.map(m => m.id)).size).toBe(list.length)
    expect(new Set(list.map(m => m.kind)).size).toBe(10)
    const firstJupiter = list.find(m => m.kind === 'jupiter-return')!
    expect(firstJupiter.age).toBeGreaterThanOrEqual(10); expect(firstJupiter.age).toBeLessThanOrEqual(13)
    const firstReturn = list.find(m => m.kind === 'saturn-return')!
    expect(firstReturn.age).toBeGreaterThanOrEqual(28); expect(firstReturn.age).toBeLessThanOrEqual(30)
    expect(isoDate(firstReturn.peak)).toBe('2017-05-02')
    expect(list.filter(m => m.kind === 'saturn-return')[1].age).toBeGreaterThan(57)
    expect(list.filter(m => m.kind === 'saturn-return')[1].age).toBeLessThan(60)
    const allPasses = findAspectTimes('Saturn' as CelestialBody, chart.points.find(p => p.name === 'Saturn')!.lon,
      toTT(jdFromDate(new Date(2016, 0, 1))), toTT(jdFromDate(new Date(2020, 0, 1))), { angles: [0] })
    expect(allPasses.map(p => isoDate(new Date((p.jdUT - 2440587.5) * 86400000)))).toContain(isoDate(firstReturn.peak))
    for (const milestone of list.filter(m => m.kind === 'jupiter-return')) {
      const exact = findAspectTimes('Jupiter' as CelestialBody, chart.points.find(p => p.name === 'Jupiter')!.lon,
        toTT(jdFromDate(milestone.peak)), toTT(jdFromDate(addDays(milestone.peak, 1))), { angles: [0] })
      expect(exact.length).toBeGreaterThan(0)
    }
    expect(milestones(chart, '1988-07-20', firstReturn.peak).find(m => m.id === firstReturn.id)!.state).toBe('now')
    expect(milestones(chart, '1988-07-20', addDays(firstReturn.end, 1)).find(m => m.id === firstReturn.id)!.state).toBe('past')
    expect(milestones(chart, '1988-07-20', addDays(firstReturn.start, -1)).find(m => m.id === firstReturn.id)!.state).toBe('ahead')
    const untimed = natalChart({ date: '1988-07-20', utcOffset: 7 })
    expect(milestones(untimed, '1988-07-20', parseIsoDate('2027-01-01')).every(m => Number.isFinite(m.peak.getTime()))).toBe(true)
    expect(milestones(chart, '07-20', new Date(2027, 0, 1))).toEqual([])
    const winterChart = natalChart({ date: '1975-01-11', utcOffset: 0 })
    for (const zone of ['America/New_York', 'America/Lima']) withDeviceZone(zone, () => {
      const life = milestones(winterChart, '1975-01-11', new Date(2027, 0, 1))
      expect(life.every(m => m.peak.getHours() === 0 && m.start.getHours() === 0 && m.end.getHours() === 0)).toBe(true)
    })
  }))
  it('keeps repeated passes together across ten synthetic lives', () => {
    let seed = 42
    const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296 }
    for (let i = 0; i < 10; i++) {
      const date = `${1950 + Math.floor(random() * 50)}-${String(1 + Math.floor(random() * 12)).padStart(2, '0')}-${String(1 + Math.floor(random() * 28)).padStart(2, '0')}`
      const chart = natalChart({ date, utcOffset: 0 }), life = milestones(chart, date, new Date(2027, 0, 1))
      for (const kind of new Set(life.map(m => m.kind))) {
        const group = life.filter(m => m.kind === kind)
        for (let j = 1; j < group.length; j++) expect(group[j].age - group[j - 1].age, `${date} ${kind}`).toBeGreaterThanOrEqual(5)
      }
    }
  })

})
