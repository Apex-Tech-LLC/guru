// The user's own notes and reminders: about nobody, kept beside the people.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryStorage, fakePerson } from './helpers'

let storage: MemoryStorage
beforeEach(() => { vi.resetModules(); storage = new MemoryStorage(); vi.stubGlobal('localStorage', storage) })
afterEach(() => vi.unstubAllGlobals())
async function setup() {
  const store = await import('../../../src/state/store'), a = await import('../../../src/state/actions')
  store.commit(d => { d.people.push(fakePerson('ari')) })
  return { store, a }
}
const value = <T>(saved: { ok: true; value: T } | { ok: false }): T => { if (!saved.ok) throw Error('This was not saved'); return saved.value }

describe('notes without a person', () => {
  it('adds, changes and deletes them, each with a way back', async () => {
    const { store, a } = await setup(), id = value(a.addNote(null, '  The suitcase is at my sister’s '))
    expect(store.getData().notes).toMatchObject([{ id, text: 'The suitcase is at my sister’s', kind: 'note' }])
    expect(store.getData().people[0].notes, 'nobody else gets it').toEqual([])
    expect(a.updateNote(null, id, { text: 'The suitcase is at home' }).ok).toBe(true)
    expect(a.addNote(null, '   ')).toMatchObject({ ok: false, why: 'invalid' })
    const gone = a.deleteNote(null, id)
    expect(store.getData().notes).toEqual([])
    expect(gone.ok && gone.undo?.().ok).toBe(true)
    expect(store.getData().notes[0].text).toBe('The suitcase is at home')
    expect(a.updateNote(null, 'nothing', { text: 'X' })).toMatchObject({ ok: false, why: 'gone' })
    expect(a.deleteNote('ari', id), 'a note of the user is not a note of a person').toMatchObject({ ok: false, why: 'gone' })
  })

  it('shows a note again on a day, for the user and for people, in one step', async () => {
    const { store, a } = await setup()
    for (const who of [null, 'ari']) {
      const own = () => who === null ? { notes: store.getData().notes, todo: store.getData().reminders } : { notes: store.getData().people[0].notes, todo: store.getData().people[0].followUps }
      const saved = a.addNote(who, ' Keys on the 28th', '2027-01-28')
      expect(own().notes).toMatchObject([{ text: 'Keys on the 28th' }])
      expect(own().todo).toMatchObject([{ text: 'Keys on the 28th', due: '2027-01-28' }])
      expect(saved.ok && saved.undo?.().ok).toBe(true)
      expect(own()).toEqual({ notes: [], todo: [] })
      expect(a.addNote(who, 'Keys', '2027-02-30')).toMatchObject({ ok: false, why: 'invalid' })
      expect(own().notes, 'half of it is never saved').toEqual([])
    }
  })
})

describe('reminders without a person', () => {
  it('adds, changes, ticks and deletes them, each with a way back', async () => {
    const { store, a } = await setup(), id = value(a.addFollowUp(null, { text: 'Call the bank', due: '2027-01-08', at: '09:00' }))
    expect(store.getData().reminders).toMatchObject([{ id, text: 'Call the bank', due: '2027-01-08', at: '09:00' }])
    expect(store.getData().people[0].followUps).toEqual([])
    const ticked = a.tickFollowUp(null, id)
    expect(store.getData().reminders[0].doneAt).toBeTruthy()
    expect(ticked.ok && ticked.undo?.().ok).toBe(true)
    expect(store.getData().reminders[0].doneAt).toBeUndefined()
    expect(a.updateFollowUp(null, id, { text: 'Call the bank again' }).ok).toBe(true)
    expect(store.getData().reminders[0]).toMatchObject({ text: 'Call the bank again', due: '2027-01-08', at: '09:00' })
    const gone = a.deleteFollowUp(null, id)
    expect(store.getData().reminders).toEqual([])
    expect(gone.ok && gone.undo?.().ok).toBe(true)
    expect(store.getData().reminders).toHaveLength(1)
    expect(a.tickFollowUp('ari', id)).toMatchObject({ ok: false, why: 'gone' })
  })

  it('keeps an hour only together with its day, for the user and for people', async () => {
    const { store, a } = await setup()
    for (const who of [null, 'ari']) {
      const items = () => who === null ? store.getData().reminders : store.getData().people[0].followUps
      const id = value(a.addFollowUp(who, { text: 'Water the plants', at: '09:00' }))
      expect(items()[0].at, 'an hour of no day says nothing').toBeUndefined()
      a.updateFollowUp(who, id, { due: '2027-01-08', at: '18:30' })
      expect(items()[0]).toMatchObject({ due: '2027-01-08', at: '18:30' })
      a.updateFollowUp(who, id, { due: undefined })
      expect(items()[0].at).toBeUndefined()
      for (const at of ['24:00', '9:00', '9 am', '']) expect(a.updateFollowUp(who, id, { due: '2027-01-08', at }), at).toMatchObject({ ok: false, why: 'invalid', message: 'Enter a real time and try saving again.' })
      expect(a.addFollowUp(who, { text: 'Wrong day', due: '2027-02-30' })).toMatchObject({ ok: false, why: 'invalid' })
      expect(items()).toHaveLength(1)
      expect(items()[0].due, 'a refused change changes nothing').toBeUndefined()
    }
  })
})

describe('the two lists in saved data', () => {
  it('start empty for somebody new and for somebody whose data is older', async () => {
    const { store } = await setup()
    expect(store.emptyData()).toMatchObject({ notes: [], reminders: [] })
    const { notes: _notes, reminders: _reminders, ...older } = store.emptyData()
    expect(store.normalise(older)).toMatchObject({ notes: [], reminders: [] })
  })

  it('are repaired row by row when a file is damaged', async () => {
    const { store } = await setup()
    const read = store.normalise({
      ...store.emptyData(), notes: [{ id: 'n', text: 7, at: 'yesterday' }, null, 'text'],
      reminders: [{ id: 'r1', text: 'Call', due: '2027-02-30', at: '09:00', createdAt: 'x', doneAt: 'x' }, { id: 'r2', text: 'Walk', due: '2027-01-08', at: '9', createdAt: '2027-01-01T12:00:00.000Z' }, 4],
    })
    expect(read.notes.filter(n => n.id === 'n')).toMatchObject([{ id: 'n', at: '1970-01-01T00:00:00.000Z' }])
    expect(typeof read.notes[0].text).toBe('string')
    const [call, walk] = ['r1', 'r2'].map(id => read.reminders.find(r => r.id === id)!)
    expect([call.due, call.at, call.doneAt]).toEqual([undefined, undefined, undefined])
    expect([walk.due, walk.at]).toEqual(['2027-01-08', undefined])
  })

  it('travel with a backup and come back with it', async () => {
    const { store, a } = await setup()
    a.addNote(null, 'The blue suitcase'); a.addFollowUp(null, { text: 'Call the bank', due: '2027-01-08', at: '09:00' })
    const file = store.exportJson(), before = structuredClone({ notes: store.getData().notes, reminders: store.getData().reminders })
    store.commit(d => { d.notes = []; d.reminders = [] })
    expect(store.restoreBackup(store.previewBackup(file)).ok).toBe(true)
    expect({ notes: store.getData().notes, reminders: store.getData().reminders }).toEqual(before)
  })
})
