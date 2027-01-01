import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'

let entries: { url: URL; state: any }[], at: number, events: EventTarget
beforeEach(() => {
  vi.resetModules(); vi.useFakeTimers()
  entries = [{ url: new URL('https://guru.test/guru/#/today'), state: null }]; at = 0; events = new EventTarget()
  const location = { get hash() { return entries[at].url.hash } }
  const history = {
    scrollRestoration: 'auto', get state() { return entries[at].state },
    pushState(state: unknown, _unused: string, hash: string) { entries.splice(++at); entries.push({ url: new URL(hash, entries[at - 1].url), state }) },
    replaceState(state: unknown, _unused: string, hash: string) { entries[at] = { url: new URL(hash, entries[at].url), state } },
    back() { setTimeout(() => { if (at) at--; events.dispatchEvent(new Event('popstate')) }, 1) },
  }
  vi.stubGlobal('window', events); vi.stubGlobal('location', location); vi.stubGlobal('history', history)
})
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })
describe('sheet history', () => {
  it('keeps route identity, encodes values, replaces nested sheets, and closes once', async () => {
    const router = await import('../../../src/router'), sheets = await import('../../../src/lib/sheet')
    const route = router.readRoute()
    sheets.openSheet('meeting', 'm:1', { title: 'A & B', with: 'p1,p2', sheet: 'wrong' })
    expect(sheets.readSheet()).toEqual({ name: 'meeting', id: 'm:1', values: { title: 'A & B', with: 'p1,p2' } })
    expect(router.readRoute()).toBe(route)
    sheets.openSheet('prep', 'm1')
    expect(entries).toHaveLength(2)
    sheets.closeSheet(); sheets.closeSheet(); await vi.runAllTimersAsync()
    expect(at).toBe(0); expect(location.hash).toBe('#/today')
  })
  it('closes a link without leaving the app and preserves screen query values', async () => {
    const router = await import('../../../src/router'), sheets = await import('../../../src/lib/sheet')
    router.writeAddress('#/ask?about=p1&sheet=note:n1&with=p2', { replace: true })
    sheets.closeSheet()
    expect(entries).toHaveLength(1); expect(location.hash).toBe('#/ask?about=p1')
  })
  for (const order of ['go', 'close-go', 'await-go', 'close-open', 'await-open']) it('leaves clean Back history after ' + order, async () => {
    const router = await import('../../../src/router'), sheets = await import('../../../src/lib/sheet')
    router.goTo({ name: 'plan', span: 'month', at: null })
    sheets.openSheet('why')
    if (order !== 'go') sheets.closeSheet()
    if (order.startsWith('await')) await vi.runAllTimersAsync()
    if (order.endsWith('open')) sheets.openSheet('share')
    else router.goTo({ name: 'me' })
    await vi.runAllTimersAsync()
    expect(location.hash).toBe(order.endsWith('open') ? '#/plan/month?sheet=share' : '#/me')
    expect(entries.slice(0, at + 1).map(x => x.url.hash)).toEqual(['#/today', '#/plan/month', order.endsWith('open') ? '#/plan/month?sheet=share' : '#/me'])
    if (order.endsWith('open')) sheets.closeSheet()
    else history.back()
    await vi.runAllTimersAsync()
    expect(location.hash).toBe('#/plan/month'); expect(sheets.readSheet()).toBe(null)
  })
})
