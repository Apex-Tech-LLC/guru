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
    expect(sun.title).toBe('What drives you'); expect(sun.source).toBe('Sun in Pisces, 11th house: friends and groups')
    expect(sun.text).toBe('You notice moods that others miss. Check which ones are really yours.')
    expect(r.houses).toHaveLength(12); expect(r.rising).not.toBeNull(); expect(r.top).not.toBeNull()
    expect(r.links).toEqual([{ a: 'Sun', b: 'Saturn', side: 'easy' }, { a: 'Moon', b: 'Saturn', side: 'hard' }, { a: 'Mercury', b: 'Pluto', side: 'easy' }])
    ;[...r.rows, ...r.slow.rows].forEach(row => { checkText(row.title); checkText(row.source, true); checkText(row.text) })
  })
  it('reads what is personal first, every row with its own words, and the three slow planets apart', () => {
    const data = sampleData(SAMPLE_BIRTH), r = westernView(data)!
    expect(r.rows.map(p => p.id)).toEqual(['Sun', 'Moon', 'Ascendant', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Midheaven'])
    expect(r.rows.find(p => p.id === 'Ascendant')!.source).toBe('Taurus Rising, 1st house: first impressions')
    expect(r.slow.rows.map(p => p.id)).toEqual(['Uranus', 'Neptune', 'Pluto'])
    expect(r.slow.note).toBe('These move so slowly that people your age have them in the same signs. The part of life they touch is your own.')
    const first = [...r.rows, ...r.slow.rows].map(p => p.text.split('. ')[0])
    expect(new Set(first).size).toBe(12)
    const unknown = westernView(sampleData({ ...SAMPLE_BIRTH, time: undefined, timeTier: 'not_public' }))!
    expect(unknown.rows.map(p => p.id)).not.toContain('Ascendant')
    expect(unknown.slow.note).toBe('These move so slowly that people your age have them in the same signs.')
  })
  it('keeps Tử Vi branches, stars and BaZi pillars on the existing engine values, with short square names', () => {
    const data = sampleData(SAMPLE_BIRTH), birth = data.profile.birth!, t = tuVi(birth.date, birth.time)!, z = baZi(birth.date, birth.time, personChart({ birth })!.utcOffset)
    const tv = tuviView(data)!, bz = baziView(data)!
    expect(tv.animal).toBe(t.animal); expect(tv.year).toBe(t.yearName); expect(tv.cuc).toBe(t.cuc); expect(tv.when).toBe('18 tháng 2, hour of the Dragon')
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
    expect([...w.rows, ...w.slow.rows].every(p => !p.source.includes('house'))).toBe(true)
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
    expect(views.map(p => p.title)).toEqual(['London', 'Hồ Chí Minh City, where you were born', 'Chicago, where you live now'])
    data.profile.currentPlace = { ...data.profile.birth!.place! }
    expect(placeViews(data, data.profile.currentPlace).map(p => p.title)).toEqual(['Hồ Chí Minh City, where you were born and live now'])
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
    expect([...w.rows, ...w.slow.rows].every(r => !r.source.includes('house'))).toBe(true); expect(placeViews(data)).toEqual([])
  })

  it('reads stars in plain words and names the opposite square when there is no main star', () => {
    const data = sampleData(SAMPLE_BIRTH), view = tuviView(data)!
    const own = view.rows.find(r => r.title === 'You')!
    expect(own.source).toBe('Mệnh: Liêm Trinh, Tham Lang')
    expect(own.text).toBe('Principle and drive, appetite and charm.')
    const empty = view.palaces.filter(p => !p.stars.length)
    expect(empty.length).toBeGreaterThan(0)
    for (const palace of empty) {
      const opposite = view.palaces.find(p => p.branch === (palace.branch + 6) % 12)!
      const row = view.rows.find(r => r.id === `palace-${palace.branch}`)!
      expect(row.text).toBe(`Open. Read it with “${opposite.title}”, the square across from it.`)
      expect(row.source).toBe(`${palace.name}: no main star`)
    }
    expect(view.rows.find(r => r.title === 'Travel')).toMatchObject({ text: 'Open. Read it with “You”, the square across from it.', source: 'Thiên Di: no main star' })
  })

  it('names the part of life with every house, in the source and not in the reading', () => {
    const parts = [
      'first impressions', 'money and things you own', 'talking, learning, brothers and sisters', 'home and family',
      'fun, children and making things', 'daily work and health', 'life with a partner', 'shared money and big changes',
      'travel, study and beliefs', 'career', 'friends and groups', 'rest and time alone',
    ]
    const seen = new Set<number>()
    for (let hour = 0; hour < 24; hour += 2) {
      const data = sampleData({ ...SAMPLE_BIRTH, time: `${String(hour).padStart(2, '0')}:30` })
      const view = westernView(data)!
      for (const row of [...view.rows, ...view.slow.rows]) {
        const house = parseInt(row.source.split(', ')[1])
        expect(row.source.endsWith(` house: ${parts[house - 1]}`)).toBe(true); checkText(row.source, true)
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
      const view = placeViews(data, city)[0]
      const a = signOf(r.asc).element, b = signOf(r.mc).element
      expect(view.text).toBe(`${rising[a]} ${top[b]}`); expect(view.title).toBe(city.name)
      seen.add(a); seen.add(b)
    }
    expect(seen.size).toBe(4)
  })
})
