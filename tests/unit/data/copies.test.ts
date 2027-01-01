import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { dropCopy, keptCopies, readCopy } from '../../../src/state/copies'
import { MemoryStorage } from './helpers'

let storage: MemoryStorage
beforeEach(() => {
  storage = new MemoryStorage()
  vi.stubGlobal('localStorage', storage)
  storage.setItem('guru.data.v2', '{}')
  storage.setItem('guru.recovery.1767830400000.2', 'second')
  storage.setItem('guru.recovery.1767830400000.1', 'first')
  storage.setItem('guru.backup.1767916800000.3', 'older data')
  storage.setItem('guru.import.1767744000000.1', '')
  storage.setItem('guru.recovery.note', 'not a copy')
})
afterEach(() => { vi.unstubAllGlobals() })

test('only GURU\'s own copies are listed, newest first', () => {
  expect(keptCopies().map(copy => copy.key)).toEqual(['guru.backup.1767916800000.3', 'guru.recovery.1767830400000.2', 'guru.recovery.1767830400000.1'])
  expect(keptCopies()[0]).toEqual({ key: 'guru.backup.1767916800000.3', kind: 'backup', at: '2026-01-09T00:00:00.000Z', bytes: 20 })
})

test('a copy can be read, removed and brought back, and nothing else can', () => {
  const key = 'guru.backup.1767916800000.3'
  expect(readCopy(key)).toBe('older data')
  const dropped = dropCopy(key)
  expect(dropped.ok && readCopy(key)).toBe(null)
  expect(dropCopy(key)).toMatchObject({ ok: false, why: 'gone' })
  expect(dropped.ok && dropped.undo!().ok).toBe(true)
  expect(readCopy(key)).toBe('older data')
  expect(readCopy('guru.data.v2')).toBe(null)
  expect(dropCopy('guru.data.v2').ok).toBe(false)
  expect(storage.getItem('guru.data.v2')).toBe('{}')
})

test('a browser without storage has no copies', () => {
  vi.stubGlobal('localStorage', undefined)
  expect(keptCopies()).toEqual([])
  expect(readCopy('guru.backup.1767916800000.3')).toBe(null)
})
