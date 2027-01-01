import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const clock = vi.hoisted(() => ({ dispose: undefined as undefined | (() => void), value: new Date() }))
vi.mock('react', () => ({ useSyncExternalStore: (subscribe: (l: () => void) => () => void, get: () => Date) => { clock.dispose = subscribe(() => { clock.value = get() }); clock.value = get(); return clock.value } }))
let events: EventTarget, doc: EventTarget & { visibilityState: string }
beforeEach(() => {
  vi.resetModules(); vi.useFakeTimers(); vi.setSystemTime(new Date('2027-01-08T07:59:40Z'))
  events = new EventTarget(); doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  vi.stubGlobal('window', events); vi.stubGlobal('document', doc)
})
afterEach(() => { clock.dispose?.(); vi.useRealTimers(); vi.unstubAllGlobals() })
describe('one shared real clock', () => {
  it('reads midnight on the minute, stops asleep, and catches up when the phone wakes', async () => {
    const { useNow, readNow } = await import('../../../src/lib/now')
    useNow()
    await vi.advanceTimersByTimeAsync(20000)
    expect(clock.value.toISOString()).toBe('2027-01-08T08:00:00.000Z')
    doc.visibilityState = 'hidden'; doc.dispatchEvent(new Event('visibilitychange'))
    expect(vi.getTimerCount()).toBe(0)
    vi.setSystemTime(new Date('2027-01-09T17:00:00Z'))
    doc.visibilityState = 'visible'; doc.dispatchEvent(new Event('visibilitychange'))
    expect(clock.value.toISOString()).toBe('2027-01-09T17:00:00.000Z')
    expect(vi.getTimerCount()).toBe(1)
    vi.setSystemTime(new Date('2027-01-09T17:00:12Z'))
    expect(readNow().toISOString()).toBe('2027-01-09T17:00:12.000Z')
  })
  it('reads the real instant across clock changes and pages restored from sleep', async () => {
    const { useNow } = await import('../../../src/lib/now')
    useNow()
    for (const time of ['2027-03-14T09:59:59Z', '2027-03-14T10:00:00Z', '2027-11-07T08:59:59Z', '2027-11-07T09:00:00Z']) {
      vi.setSystemTime(new Date(time)); events.dispatchEvent(new Event('pageshow'))
      expect(clock.value.toISOString()).toBe(new Date(time).toISOString())
      expect(vi.getTimerCount()).toBe(1)
    }
  })
})
