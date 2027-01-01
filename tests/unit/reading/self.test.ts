import { describe, expect, it } from 'vitest'
import { SAMPLE_BIRTH } from '../../../src/engine/sample'
import { selfReading } from '../../../src/reading/self'
import { checkText, sampleData } from './check'

describe('reading your own birth details', () => {
  it('shows the sample person in plain words, with source lines kept separate', () => {
    const data = sampleData(SAMPLE_BIRTH), r = selfReading(data)!
    expect(r.numeral).toBe(14); expect(r.key).toBe('wed')
    expect(r.rows.map(x => x.id)).toEqual(['sun', 'moon', 'rising'])
    expect(r.rows[0].source).toBe('Sun in Pisces')
    expect(r.rows[0].text).toContain('Kindness')
    expect(r.line).toBe('You notice moods that others miss. Check which ones are really yours.')
    r.rows.forEach(row => { checkText(row.title); checkText(row.text); checkText(row.source, true) })
    expect(r.born).toMatch(/about 8:30\s+am/); expect(r.missing).toBeNull()
    data.settings.clock = '24'; expect(selfReading(data)!.born).toContain('about 08:30')
  })
  it('withholds a hidden birthday and never infers Rising from a time with an unknown zone', () => {
    const data = sampleData({ ...SAMPLE_BIRTH, dateTier: 'not_public' })
    expect(selfReading(data)).toBeNull()
    data.profile.birth = { ...SAMPLE_BIRTH, utcOffset: undefined, zone: undefined, place: { name: 'Unknown clock', lat: 10.8, lon: 106.7 } }
    const reading = selfReading(data)!
    expect(reading.rows.map(r => r.id)).not.toContain('rising')
    expect(reading.born).not.toMatch(/8:30|08:30/)
    expect(reading.missing).not.toBeNull()
  })
  it('has no reading without a birthday and never adds a rising row without a usable time and place', () => {
    const data = sampleData(); delete data.profile.birth; expect(selfReading(data)).toBeNull()
    data.profile.birth = { ...SAMPLE_BIRTH, time: undefined, timeTier: 'not_public' }
    const r = selfReading(data)!
    expect(r.rows.some(x => x.id === 'rising')).toBe(false)
    expect(r.missing).toBe('Add your birth time to see how people meet you.')
    delete data.profile.birth.place
    expect(selfReading(data)!.rows.some(x => x.id === 'rising')).toBe(false)
    expect(selfReading(data)!.born).not.toContain('8:30')
  })
})
