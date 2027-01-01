import { describe, expect, it } from 'vitest'
import { homeNote, type HomeNoteInput } from '../../../src/shell/notes'
import type { AppData } from '../../../src/types'

const at = (month: number, day: number, hour = 10) => new Date(2027, month - 1, day, hour)
const NOW = at(1, 20)
interface Own { seen?: Record<string, string>; rev?: number; backup?: { at: string; rev: number }; sample?: boolean; morning?: boolean }
const data = ({ seen = {}, rev = 5, backup, sample, morning }: Own = {}) =>
  ({ rev, profile: { sampleBirth: sample }, settings: { clock: '12', seen, backup, morning: { on: !!morning, kinds: [] } } }) as unknown as AppData
/** Nothing is due: opened today, nothing to keep, no backup is old, no file ends. */
const quiet = (own: Own = {}, more: Partial<HomeNoteInput> = {}): HomeNoteInput => ({
  data: data({ ...own, seen: { opened: at(1, 20, 8).toISOString(), ...own.seen } }), now: NOW, keep: null, install: 'manual', device: 'phone', today: true, banner: false, ...more,
})
const keep = { title: 'Put GURU on your home screen', text: 'Safari deletes what is saved here when you stay away for seven days.' }
const opened = (month: number, day: number) => ({ opened: at(month, day, 8).toISOString() })

describe('the keep note: what you wrote stands on this phone only', () => {
  it('waits for the second day, then comes on its first day', () => {
    expect(homeNote(quiet({}, { keep }))).toBeNull()
    expect(homeNote(quiet({ seen: opened(1, 19) }, { keep }))).toMatchObject({ kind: 'keep', ...keep, button: 'Show me how', seen: { key: 'home-screen', value: NOW.toISOString() } })
  })
  it('stays away for two weeks after "Not now", then comes back', () => {
    const said = (day: number) => ({ ...opened(1, 1), 'home-screen': at(1, day).toISOString() })
    expect(homeNote(quiet({ seen: said(7) }, { keep }))).toBeNull()
    expect(homeNote(quiet({ seen: said(6) }, { keep }))?.kind).toBe('keep')
  })
  it('is not there where nothing is deleted', () => { expect(homeNote(quiet({ seen: opened(1, 1) }))).toBeNull() })
})

describe('the 30-day calendar file runs out', () => {
  const file = (first: string, more: Record<string, string> = {}) => ({ 'thirty-days': first, ...more })
  it('starts 25 days after the first day and says when the last one is', () => {
    expect(homeNote({ ...quiet({ seen: file('2027-01-01') }), now: at(1, 25) })).toBeNull()
    const note = homeNote({ ...quiet({ seen: file('2027-01-01') }), now: at(1, 26) })
    expect(note).toMatchObject({ kind: 'calendar', title: 'Your calendar runs out of mornings', button: 'Add the next 30', seen: { key: 'thirty-note', value: '2027-01-01' } })
    expect(note?.text).toMatch(/^The 30 days you added end on (30 January|January 30)\.$/)
  })
  it('speaks in the past after the last day and goes 30 days later', () => {
    expect(homeNote({ ...quiet({ seen: file('2027-01-01') }), now: at(1, 31) })?.text).toMatch(/^The 30 days you added ended on (30 January|January 30)\.$/)
    expect(homeNote({ ...quiet({ seen: file('2027-01-01') }), now: at(3, 1) })?.kind).toBe('calendar')
    expect(homeNote({ ...quiet({ seen: file('2027-01-01') }), now: at(3, 2) })).toBeNull()
  })
  it('rests until the next file, and not while mornings run in GURU itself', () => {
    const now = at(1, 28)
    expect(homeNote({ ...quiet({ seen: file('2027-01-01', { 'thirty-note': '2027-01-01' }) }), now })).toBeNull()
    expect(homeNote({ ...quiet({ seen: file('2027-01-01', { 'thirty-note': '2026-12-01' }) }), now })?.kind).toBe('calendar')
    expect(homeNote({ ...quiet({ seen: file('2027-01-01'), morning: true }), now })).toBeNull()
  })
})

describe('time for a backup', () => {
  const many = { rev: 60 }
  it('without one: 14 days after the first opening, and only with 10 changes', () => {
    expect(homeNote(quiet({ ...many, seen: opened(1, 7) }))).toBeNull()
    expect(homeNote(quiet({ rev: 9, seen: opened(1, 6) }))).toBeNull()
    expect(homeNote(quiet({ rev: 10, seen: opened(1, 6) }))).toMatchObject({ kind: 'backup', title: 'Time for a backup', text: 'You have not saved one yet. Everything stands only on this phone.', button: 'Save a backup' })
  })
  it('with one: when it is 30 days old, with the number of changes since', () => {
    const backup = (day: number, rev = 19) => ({ ...opened(1, 1), backup: { at: new Date(2026, 11, day, 9).toISOString(), rev } })
    expect(homeNote(quiet({ ...many, backup: backup(22).backup, seen: opened(1, 1) }))).toBeNull()
    const note = homeNote(quiet({ ...many, backup: backup(21, 19).backup, seen: opened(1, 1) }))
    expect(note?.text).toMatch(/^The last one is from (21 December|December 21)\. 41 changes since then\.$/)
    expect(homeNote(quiet({ rev: 28, backup: backup(21, 19).backup, seen: opened(1, 1) }))).toBeNull()
  })
  it('is not for the sample person, and rests two weeks after "Not now"', () => {
    expect(homeNote(quiet({ ...many, sample: true, seen: opened(1, 1) }))).toBeNull()
    expect(homeNote(quiet({ ...many, seen: { ...opened(1, 1), 'backup-note': at(1, 7).toISOString() } }))).toBeNull()
    expect(homeNote(quiet({ ...many, seen: { ...opened(1, 1), 'backup-note': at(1, 6).toISOString() } }))?.kind).toBe('backup')
  })
  it('says tablet or computer where it is', () => { expect(homeNote(quiet({ ...many, seen: opened(1, 1) }, { device: 'computer' }))?.text).toMatch(/this computer\.$/) })
})

describe('install', () => {
  it('comes from the second day on, when the browser offers it', () => {
    expect(homeNote(quiet({}, { install: 'available' }))).toBeNull()
    expect(homeNote(quiet({ seen: opened(1, 19) }, { install: 'available' }))).toMatchObject({ kind: 'install', title: 'Put GURU on your home screen', text: 'It opens like an app and works without internet.', button: 'Install', seen: { key: 'home-note', value: NOW.toISOString() } })
    expect(homeNote(quiet({ seen: opened(1, 19) }, { install: 'available', device: 'computer' }))?.title).toBe('Open GURU like an app')
  })
  it('is gone for good after "Not now", and where the browser does not offer it', () => {
    expect(homeNote(quiet({ seen: { ...opened(1, 1), 'home-note': at(1, 2).toISOString() } }, { install: 'available' }))).toBeNull()
    for (const install of ['manual', 'installed'] as const) expect(homeNote(quiet({ seen: opened(1, 1) }, { install }))).toBeNull()
  })
})

describe('one note at a time', () => {
  const all = { rev: 60, seen: { ...opened(1, 1), 'thirty-days': '2027-01-01' } }
  it('takes the first that applies, in order', () => {
    const now = at(1, 28), input = (more: Partial<HomeNoteInput>, own: Own = all) => ({ ...quiet(own, { install: 'available', ...more }), now })
    expect(homeNote(input({ keep }))?.kind).toBe('keep')
    expect(homeNote(input({}))?.kind).toBe('calendar')
    expect(homeNote(input({}, { ...all, seen: { ...all.seen, 'thirty-note': '2027-01-01' } }))?.kind).toBe('backup')
    expect(homeNote(input({}, { ...all, sample: true, seen: { ...all.seen, 'thirty-note': '2027-01-01' } }))?.kind).toBe('install')
  })
  it('stands back on another day\'s page and while the save banner stands', () => {
    const due = quiet({ seen: opened(1, 1), rev: 60 })
    expect(homeNote(due)?.kind).toBe('backup')
    expect(homeNote({ ...due, today: false })).toBeNull()
    expect(homeNote({ ...due, banner: true })).toBeNull()
  })
})
