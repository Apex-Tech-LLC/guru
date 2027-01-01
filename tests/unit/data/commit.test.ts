import { describe, it, expect, afterEach, vi } from 'vitest'
import { createStore, emptyData, DATA_KEY } from '../../../src/state/store'
import { MemoryStorage, fakePerson } from './helpers'
afterEach(() => vi.unstubAllGlobals())
describe('verified commits', () => {
  it('keeps the last saved memory and draft when writes fail at any stage', async () => {
    for (const mode of ['nth', 'full', 'blocked', 'mismatch']) {
      const s = new MemoryStorage(); vi.stubGlobal('localStorage', s)
      const { writeDraft, openDrafts, clearDrafts } = await import('../../../src/state/drafts')
      clearDrafts(); const store = createStore(s)
      expect(store.commit(d => { d.people.push(fakePerson()) }).ok).toBe(true)
      const before = JSON.stringify(store.getData()), saved = s.getItem(DATA_KEY)
      writeDraft('edit-a', { name: 'Unsaved name' })
      s.mode = mode; if (mode === 'nth') s.failAt = s.writes + 1
      const answer = store.commit(d => { d.people[0].name = 'Unsaved name' })
      expect(answer.ok).toBe(false); if (!answer.ok) expect(answer.message).toMatch(/[.!]$/)
      expect(JSON.stringify(store.getData())).toBe(before)
      expect(openDrafts()).toContainEqual({ key: 'edit-a', value: { name: 'Unsaved name' } })
      if (mode !== 'blocked' && mode !== 'mismatch') expect(s.getItem(DATA_KEY)).toBe(saved)
      s.mode = 'ok'; clearDrafts()
    }
  })
  it('runs from memory when storage does not exist', () => {
    vi.stubGlobal('localStorage', undefined)
    const store = createStore(); expect(store.getData()).toEqual(emptyData()); expect(store.getHealth().write).toBe('blocked')
    expect(store.commit(d => { d.profile.name = 'Ari' })).toMatchObject({ ok: false, why: 'blocked' })
  })
  it('merges two tabs and only reads foreign text when the text changed', () => {
    const s = new MemoryStorage(), a = createStore(s)
    a.commit(d => { d.people.push(fakePerson('a'), fakePerson('b')) })
    const b = createStore(s)
    a.commit(d => { d.people[0].name = 'Ari' }); b.commit(d => { d.people[1].name = 'Bo' })
    a.commit(d => { d.people[0].phone = '5550101' }); b.commit(d => { d.people[0].email = 'ari@example.invalid' })
    expect(b.getData().people[0]).toMatchObject({ name: 'Ari', phone: '5550101', email: 'ari@example.invalid' })
    expect(b.getData().people[1].name).toBe('Bo')
    const writes = s.writes; a.refresh(DATA_KEY); expect(s.writes).toBe(writes)
    expect(a.getData()).toEqual(b.getData()); expect(a.getData().rev).toBe(5)
  })
  it('undoes fields and deleted references while retaining later edits', () => {
    const s = new MemoryStorage(), store = createStore(s)
    store.commit(d => { d.people.push(fakePerson('a'), fakePerson('b')); d.meetings.push({ id: 'meeting', title: 'Review', start: '2026-01-01T12:00:00Z', minutes: 30, attendeeIds: ['a'] }) })
    const edit = store.commit(d => { d.people[0].name = 'Ari' })
    store.commit(d => { d.people[0].phone = '5550101' })
    expect(edit.ok && edit.undo?.().ok).toBe(true)
    expect(store.getData().people[0]).toMatchObject({ name: 'Ari Example', phone: '5550101' })
    const removed = store.commit(d => { d.people = d.people.filter(p => p.id !== 'a'); d.meetings[0].attendeeIds = [] })
    store.commit(d => { d.meetings[0].title = 'New title'; d.meetings[0].attendeeIds.push('b') })
    expect(removed.ok && removed.undo?.().ok).toBe(true)
    expect(store.getData().people.map(p => p.id)).toContain('a')
    expect(store.getData().meetings[0]).toMatchObject({ title: 'New title', attendeeIds: ['b', 'a'] })
  })
})
