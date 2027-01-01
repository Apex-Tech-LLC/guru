import { describe, expect, it } from 'vitest'
import { SAMPLE_BIRTH } from '../../../src/engine/sample'
import { baZi, tuVi } from '../../../src/engine/eastern'
import { personChart } from '../../../src/engine/synastry'
import { baziView, placeViews, tuviView, westernView } from '../../../src/reading/charts'
import { checkText, sampleData } from './check'

describe('opening the full chart', () => {
  it('reads the western sample Sun in Pisces in the 11th house, with angles and unambiguous links', () => {
    const data = sampleData(SAMPLE_BIRTH), r = westernView(data)!, sun = r.rows.find(p => p.id === 'Sun')!
    expect(sun.title).toBe('Sun in Pisces'); expect(sun.house).toBe('11th house')
    expect(sun.sub).toBe('What drives you'); expect(sun.text).toContain('You show it most with friends and groups.')
    expect(r.houses).toHaveLength(12); expect(r.rising).not.toBeNull(); expect(r.top).not.toBeNull()
    expect(r.links.some(l => l.side === 'easy')).toBe(true); expect(r.links.some(l => l.side === 'hard')).toBe(true)
    r.rows.forEach(row => { checkText(row.title, true); checkText(row.sub, true); checkText(row.text, true) })
  })
  it('keeps Tử Vi branches, stars and BaZi pillars on the existing engine values, with short square names', () => {
    const data = sampleData(SAMPLE_BIRTH), birth = data.profile.birth!, t = tuVi(birth.date, birth.time)!, z = baZi(birth.date, birth.time, personChart({ birth })!.utcOffset)
    const tv = tuviView(data)!, bz = baziView(data)!
    expect(tv.animal).toBe(t.animal); expect(tv.year).toBe(t.yearName)
    expect(tv.palaces.map(p => [p.branch, p.stars])).toEqual(t.palaces.map(p => [p.branch, p.stars]))
    expect(tv.palaces.map(p => p.title)).toEqual(['You', 'Parents', 'Inner peace', 'Home', 'Career', 'Friends', 'Travel', 'Health', 'Money', 'Children', 'Partner', 'Siblings'])
    expect(tv.palaces.find(p => p.own)?.branch).toBe(t.menhBranch); expect(tv.palaces.find(p => p.later)?.branch).toBe(t.thanBranch)
    expect(bz.pillars).toHaveLength(4); expect(bz.pillars.find(p => p.mine)?.element).toBe(z.dayMaster)
    expect(bz.units).toEqual(Object.entries(z.counts).map(([element, count]) => ({ element, count })))
    expect(bz.text).toContain(`You are ${z.dayMaster}:`); expect(bz.text).toContain(`Most ${z.strongest}, least ${z.weakest}.`)
    expect(bz.missing).toBeNull()
  })
  it('leaves houses, rising, Tử Vi, relocation and the hour pillar out without a time', () => {
    const data = sampleData({ ...SAMPLE_BIRTH, time: undefined, timeTier: 'not_public' })
    const w = westernView(data)!
    expect(w.rising).toBeNull(); expect(w.houses).toBeNull(); expect(w.top).toBeNull()
    expect(w.rows.every(p => p.house === null)).toBe(true)
    expect(tuviView(data)).toBeNull(); expect(placeViews(data)).toEqual([])
    expect(baziView(data)!.pillars.map(p => p.id)).toEqual(['year', 'month', 'day']); expect(baziView(data)!.missing).toContain('birth time')
    delete data.profile.birth
    expect(westernView(data)).toBeNull(); expect(tuviView(data)).toBeNull(); expect(baziView(data)).toBeNull(); expect(placeViews(data)).toEqual([])
  })
  it('shows birth, current and tried cities once, using one birth instant', () => {
    const data = sampleData(SAMPLE_BIRTH)
    data.profile.currentPlace = { name: 'Chicago', lat: 41.88, lon: -87.63, tz: 'America/Chicago' }
    const london = { name: 'London', lat: 51.51, lon: -0.13, tz: 'Europe/London' }
    const views = placeViews(data, london)
    expect(views).toHaveLength(3); expect(new Set(views.map(p => p.source)).size).toBeGreaterThan(1)
    expect(placeViews(data, data.profile.currentPlace)).toHaveLength(2)
    views.forEach(p => { checkText(p.text); checkText(p.source, true) })
  })
})
