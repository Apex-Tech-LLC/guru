import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BirthData, Place, Profile } from '../../../src/types'
import { MemoryStorage } from '../data/helpers'

beforeEach(() => { vi.resetModules(); vi.stubGlobal('localStorage', new MemoryStorage()) })
afterEach(() => vi.unstubAllGlobals())
const place: Place = { name: 'Huế, Vietnam', lat: 16.46, lon: 107.59, tz: 'Asia/Ho_Chi_Minh' }
const birth: BirthData = { date: '1990-03-14', dateTier: 'verified', timeTier: 'not_public', placeTier: 'not_public', zone: 'Asia/Ho_Chi_Minh' }
const profile: Profile = { name: 'Sam', birth }
async function setup() { return { b: await import('../../../src/screens/welcome/birth'), a: await import('../../../src/state/actions'), s: await import('../../../src/state/store') } }

describe('entering a birthday and its time', () => {
  it('saves a nameless leap-day birthday, one fixed birth zone, and a separate paper date', async () => {
    const { b, a, s } = await setup(), form = b.birthdayForm(s.getData().profile)
    expect(a.updateProfile(b.birthdayPatch({ ...form, date: '2000-02-29', paper: '2000-03-01' }, 'Asia/Bangkok')).ok).toBe(true)
    expect(s.getData().profile).toMatchObject({ name: '', sampleBirth: false, paperBirthDate: '2000-03-01', birth: { date: '2000-02-29', zone: 'Asia/Bangkok', timeTier: 'not_public' } })
    const again = b.birthdayForm(s.getData().profile)
    a.updateProfile(b.birthdayPatch({ ...again, name: 'Sam', paper: again.date }, 'America/Los_Angeles'))
    expect(s.getData().profile.paperBirthDate).toBe('2000-02-29')
    expect(s.getData().profile.birth?.zone).toBe('Asia/Bangkok')
  })
  it('starts sample fields empty and removes sample goals even for the exact same birthday', async () => {
    const { b, a, s } = await setup()
    expect(a.loadSampleAt(new Date('2027-01-07T12:00Z')).ok).toBe(true)
    const sample = s.getData().profile.birth!.date, first = b.birthdayForm(s.getData().profile)
    expect(first.date).toBeNull(); expect(b.timeForm(s.getData().profile)).toMatchObject({ date: null, time: null, place: null })
    expect(a.updateProfile(b.birthdayPatch({ ...first, date: sample }, 'UTC')).ok).toBe(true)
    expect(s.getData().profile.sampleBirth).toBe(false)
    expect(s.getData().goals.some(g => g.sample)).toBe(false)
    expect(s.getData().pulses.some(g => g.sample)).toBe(false)
    expect(s.getData().profile.birth?.time).toBeUndefined()
  })
  it('saves confirmed time, a rough span, no time, and a found span without borrowing the current city', async () => {
    const { b } = await setup(), form = b.timeForm(profile)
    expect(b.savedBirth({ ...form, knows: 'yes', time: '08:13', place }, birth)).toMatchObject({ time: '08:13', timeTier: 'verified', place, zone: place.tz })
    const rough = b.savedBirth({ ...form, knows: 'roughly', part: 'morning', place }, birth)
    expect(rough).toMatchObject({ timeTier: 'not_public', timeWindow: { from: '07:00', to: '11:00' }, place })
    expect(rough.time).toBeUndefined()
    for (const knows of ['no', 'roughly'] as const) {
      const unknown = b.savedBirth({ ...form, knows, time: '08:00' }, birth)
      expect(unknown.time).toBeUndefined(); expect(unknown.timeWindow).toBeUndefined(); expect(unknown.place).toBeUndefined()
      expect(unknown.zone).toBe(birth.zone)
    }
    const found = b.savedBirth({ ...form, place }, birth, { mid: '08:00', from: '07:10', to: '08:50' })
    expect(found).toMatchObject({ time: '08:00', timeTier: 'estimated', timeWindow: { from: '07:10', to: '08:50' } })
    expect(b.savedBirth(b.timeForm({ ...profile, birth: found }), found)).toEqual(found)
    expect(b.savedBirth({ ...form, knows: 'roughly', part: 'night' }, birth).timeWindow).toEqual({ from: '22:00', to: '04:00' })
  })
  it('turns the lunar calendar on when the first birth city is entered on the second step', async () => {
    const { b, a, s } = await setup()
    const form = { ...b.birthdayForm(s.getData().profile), date: birth.date }
    a.updateProfile(b.birthdayPatch(form, 'Asia/Ho_Chi_Minh'))
    expect(s.getData().settings.lunar).toBe(false)
    a.updateProfile({ birth: { place } })
    expect(s.getData().settings.lunar).toBe(true)
    a.updateSettings({ lunar: false })
    a.updateProfile({ birth: { time: '08:00', timeTier: 'verified' } })
    expect(s.getData().settings.lunar).toBe(false)
  })
  it('drops a found time and its discovery when the real date changes', async () => {
    const { b, a, s } = await setup()
    a.updateProfile({ ...profile, birth: { ...birth, time: '08:00', timeTier: 'estimated', timeWindow: { from: '07:10', to: '08:50' } }, discovery: { at: '2027-01-07T12:00Z', confidence: 'leaning' } })
    const form = b.birthdayForm(s.getData().profile)
    a.updateProfile(b.birthdayPatch({ ...form, date: '1990-03-15' }, 'UTC'))
    expect(s.getData().profile.birth).toMatchObject({ date: '1990-03-15', timeTier: 'not_public', zone: birth.zone })
    expect(s.getData().profile.birth?.time).toBeUndefined(); expect(s.getData().profile.birth?.timeWindow).toBeUndefined(); expect(s.getData().profile.discovery).toBeUndefined()
  })
  it('converts a lunar leap month and refuses a thirtieth day in a short lunar month', async () => {
    const { b } = await setup(), { solarToLunar, lunarMonthLength } = await import('../../../src/engine/lunar')
    const solar = b.westernBirthday(1, 2, 2023, true)!
    const [year, month, day] = solar.split('-').map(Number)
    expect(solarToLunar(day, month, year)).toEqual({ day: 1, month: 2, year: 2023, leap: true })
    expect(b.westernBirthday(1, 3, 2023, true)).toBeNull()
    const short = Array.from({ length: 12 }, (_, i) => i + 1).find(m => lunarMonthLength(m, 1990, false) === 29)!
    expect(b.westernBirthday(30, short, 1990, false)).toBeNull()
    expect(b.westernBirthday(18, 2, 1990, false)).toBe('1990-03-14')
  })
  it('explains the southern clock only for a known time, before the change on 13 June 1975', async () => {
    const { b } = await setup()
    for (const [date, note] of [['1959-12-31', false], ['1960-01-01', true], ['1975-06-12', true], ['1975-06-13', false]] as const) {
      expect(!!b.clockNote(date, place, '08:00')).toBe(note)
      expect(b.clockNote(date, { name: 'Hà Nội, Vietnam', lat: 21.03, lon: 105.85, tz: 'Asia/Bangkok' }, '08:00')).toBeNull()
      expect(b.clockNote(date, place, null)).toBeNull()
    }
    const saved = b.savedBirth({ ...b.timeForm({ ...profile, birth: { ...birth, date: '1960-01-01' } }), knows: 'yes', time: '08:00', place }, { ...birth, date: '1960-01-01' })
    expect(saved.utcOffset).toBeUndefined()
    expect(saved.time).toBe('08:00')
  })
  it('keeps a bedtime after midnight and produces usable hours into the next day', async () => {
    const { a, s } = await setup()
    expect(a.updateSettings({ waking: [7, 1], workHours: [22, 6] }).ok).toBe(true)
    expect(s.getData().settings.waking).toEqual([7, 1])
    const { natalChart } = await import('../../../src/engine/astro'), { dayTide } = await import('../../../src/engine/tide')
    const tide = dayTide(natalChart({ date: birth.date }), new Date(2027, 0, 7), undefined, { from: 7, to: 1, workHours: [22, 6] })
    expect(tide.to).toBe(25); expect(new Date(tide.points.at(-1)!.t).getDate()).toBe(8)
    expect(a.updateSettings({ waking: [7 + 10 / 60, 1] }).ok).toBe(true)
  })
})
