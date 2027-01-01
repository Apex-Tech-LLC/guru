import { describe, expect, it } from 'vitest'
import { SAMPLE_BIRTH } from '../../../src/engine/sample'
import { baZi, tuVi, relocate } from '../../../src/engine/eastern'
import { birthInputFrom, knownOffset, resolveOffset, signOf } from '../../../src/engine/astro'
import { personChart } from '../../../src/engine/synastry'
import { baziView, placeViews, tuviView, westernView } from '../../../src/reading/charts'
import { checkText, sampleData } from './check'

describe('opening the full chart', () => {
  it('reads the western sample Sun in Pisces in the 11th house, with angles and unambiguous links', () => {
    const data = sampleData(SAMPLE_BIRTH), r = westernView(data)!, sun = r.rows.find(p => p.id === 'Sun')!
    expect(sun.title).toBe('Sun in Pisces'); expect(sun.house).toBe('11th house')
    expect(sun.sub).toBe('What drives you'); expect(sun.text).toContain('It shows most with friends and groups.')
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
    const data = sampleData({ ...SAMPLE_BIRTH, place: { ...SAMPLE_BIRTH.place!, name: 'Hồ Chí Minh City' } })
    data.profile.currentPlace = { name: 'Chicago', lat: 41.88, lon: -87.63, tz: 'America/Chicago' }
    const london = { name: 'London', lat: 51.51, lon: -0.13, tz: 'Europe/London' }
    const views = placeViews(data, london)
    expect(views).toHaveLength(3); expect(new Set(views.map(p => p.source)).size).toBeGreaterThan(1)
    expect(placeViews(data, data.profile.currentPlace)).toHaveLength(2)
    expect(views.map(p => p.place)).toEqual(['Hồ Chí Minh City, where you were born', 'Chicago, where you live now', 'London'])
    data.profile.currentPlace = { ...data.profile.birth!.place! }
    expect(placeViews(data, data.profile.currentPlace).map(p => p.place)).toEqual(['Hồ Chí Minh City, where you were born and live now'])
    views.forEach(p => { checkText(p.text); checkText(p.source, true) })
  })

  it('withholds all charts for a hidden birth date', () => {
    const data = sampleData({ ...SAMPLE_BIRTH, dateTier: 'not_public' })
    expect(tuviView(data)).toBeNull(); expect(baziView(data)).toBeNull(); expect(westernView(data)).toBeNull(); expect(placeViews(data)).toEqual([])
  })

  it('uses a manual offset before the historical zone and withholds a Moon that changes sign that day', () => {
    const data = sampleData({ ...SAMPLE_BIRTH, date: '1960-05-07', time: undefined, timeTier: 'not_public', utcOffset: 7, utcOffsetManual: true })
    const input = birthInputFrom(data.profile.birth)!
    expect(knownOffset(input)).toBe(7); expect(resolveOffset(input)).toBe(7)
    expect(knownOffset({ ...input, utcOffsetManual: false })).toBe(8)
    expect(westernView(data)!.rows.map(r => r.id)).not.toContain('Moon')
    data.profile.birth = { ...SAMPLE_BIRTH, place: { ...SAMPLE_BIRTH.place!, tz: undefined }, utcOffset: undefined, zone: undefined }
    const unknown = birthInputFrom(data.profile.birth)!
    expect(knownOffset(unknown)).toBeUndefined(); expect(resolveOffset(unknown)).toBe(0)
    const w = westernView(data)!
    expect(w.rising).toBeNull(); expect(w.top).toBeNull(); expect(w.houses).toBeNull()
    expect(w.rows.every(r => r.house === null)).toBe(true); expect(placeViews(data)).toEqual([])
  })

  it('reads stars in plain words and names the opposite square when there is no main star', () => {
    const data = sampleData(SAMPLE_BIRTH), view = tuviView(data)!
    const own = view.rows.find(r => r.title === 'You')!
    expect(own.sub).toBe('Mệnh: Liêm Trinh, Tham Lang')
    expect(own.text).toBe('Principle and drive, appetite and charm.')
    const empty = view.palaces.filter(p => !p.stars.length)
    expect(empty.length).toBeGreaterThan(0)
    for (const palace of empty) {
      const opposite = view.palaces.find(p => p.branch === (palace.branch + 6) % 12)!
      const row = view.rows.find(r => r.id === `palace-${palace.branch}`)!
      expect(row.text).toBe(`Open. Read it with “${opposite.title}”, the square across from it.`)
      expect(row.sub).toBe(`${palace.name}: no main star`)
    }
    expect(view.rows.find(r => r.title === 'Travel')).toMatchObject({ text: 'Open. Read it with “You”, the square across from it.', sub: 'Thiên Di: no main star' })
  })

  it('uses each complete house sentence when that house is shown', () => {
    const endings = [
      'It shows in how you walk into a room.', 'It shows most in money and the things you own.',
      'It shows most when you talk and learn, and with brothers and sisters.', 'It shows most at home and with family.',
      'It shows most in fun, with children, and when you make things.', 'It shows most in daily work and in how you look after your health.',
      'It shows most with a partner.', 'It shows most when money is shared, and when life changes.',
      'It shows most when you travel, study or ask what you believe.', 'It shows most in your career.',
      'It shows most with friends and groups.', 'It shows most when you rest or are alone.',
    ]
    const seen = new Set<number>()
    for (let hour = 0; hour < 24; hour += 2) {
      const data = sampleData({ ...SAMPLE_BIRTH, time: `${String(hour).padStart(2, '0')}:30` })
      for (const row of westernView(data)!.rows) {
        const house = parseInt(row.house!)
        expect(row.text.endsWith(endings[house - 1])).toBe(true)
        seen.add(house)
      }
    }
    expect(seen.size).toBe(12)
  })

  it('uses two element sentences at places while preserving the written city names', () => {
    const data = sampleData(SAMPLE_BIRTH), chart = personChart({ birth: data.profile.birth })!
    const rising = { Earth: 'You come across as steady and practical.', Fire: 'People meet a more direct, lively you.', Air: 'People meet a more curious, talkative you.', Water: 'You come across as calm and kind.' }
    const top = { Air: 'Work rewards ideas, writing and knowing people.', Earth: 'Work rewards being reliable and building slowly.', Fire: 'Work rewards going first and showing what you can do.', Water: 'Work rewards patience and understanding people.' }
    const seen = new Set<string>()
    for (let lon = -180; lon < 180; lon += 30) {
      const city = { name: '  Love City $&  ', lat: 30, lon }, r = relocate(chart.jd, city)
      const view = placeViews(data, city).at(-1)!
      const a = signOf(r.asc).element, b = signOf(r.mc).element
      expect(view.text).toBe(`${rising[a]} ${top[b]}`); expect(view.place).toBe(city.name)
      seen.add(a); seen.add(b)
    }
    expect(seen.size).toBe(4)
  })
})
