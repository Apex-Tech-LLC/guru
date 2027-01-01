import { describe, it, expect } from 'vitest'
import { createStore, emptyData, classify, normalise, DATA_KEY, LEGACY_KEY } from '../../../src/state/store'
import { MemoryStorage, fakePerson } from './helpers'
describe('reading and repair', () => {
  it('classifies recovery files without overwriting them and repairs independently', () => {
    const s = new MemoryStorage()
    for (const raw of ['{"version":2,', '{"version":9,"precious":"keep"}']) {
      s.values.set(DATA_KEY, raw); const store = createStore(s); const before = s.writes
      expect(store.commit(d => { d.profile.name = 'Changed' }).ok).toBe(false)
      expect(s.getItem(DATA_KEY)).toBe(raw); expect(s.writes).toBe(before)
      expect(store.raw()).toBe(raw)
    }
    expect(classify(null).kind).toBe('empty')
    const raw = JSON.stringify({ ...emptyData(), people: [null, { ...fakePerson(), notes: null, manual: 4, followUps: 'bad' }] })
    s.values.set(DATA_KEY, raw); const store = createStore(s)
    expect(store.getData().people[0].notes).toEqual([])
    expect(store.commit(d => { d.profile.name = 'Ari' }).ok).toBe(true)
    expect([...s.values].some(([k,v]) => k.startsWith('guru.recovery.') && v === raw)).toBe(true)
    expect(normalise(normalise(JSON.parse(raw)))).toEqual(normalise(JSON.parse(raw)))
  })
  it('moves v1 once, verifies it and leaves every original byte alone', () => {
    const s = new MemoryStorage(), raw = JSON.stringify({ ...emptyData(), version: 1, people: [fakePerson()], chat: Array.from({ length: 251 }, (_,i) => ({ id: `chat-${i}`, at: '2026-01-01T12:00:00Z', from: 'user', text: `Keep ${i}` })) }, null, 2)
    s.values.set(LEGACY_KEY, raw); s.failAt = 1
    expect(createStore(s).getHealth().write).toBe('full'); expect(s.getItem(LEGACY_KEY)).toBe(raw)
    s.failAt = Infinity; const store = createStore(s), text = s.getItem(DATA_KEY)
    expect(store.getData().chat).toHaveLength(251); expect(createStore(s).getData()).toEqual(store.getData()); expect(s.getItem(DATA_KEY)).toBe(text)
    s.values.set(LEGACY_KEY, raw + ' '); store.refresh(LEGACY_KEY); expect(store.getHealth().olderCopy).toBe(true)
    expect(s.getItem(DATA_KEY)).toBe(text)
  })
})


it('starts calendar files without a separate best time and preserves all six stored choices', () => {
  expect(emptyData().settings.morning.kinds).toEqual(['brief', 'prep', 'birthday', 'follow-up', 'date'])
  const data = emptyData(); data.settings.morning.kinds = ['brief', 'window', 'prep', 'birthday', 'follow-up', 'date']
  expect(normalise(data).settings.morning.kinds).toEqual(data.settings.morning.kinds)
})
