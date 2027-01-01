import { afterEach, describe, expect, it, vi } from 'vitest'
import { hrefOf, parseHash, type Route } from '../../../src/router'

const routes: Route[] = [
  { name: 'today', date: null }, { name: 'today', date: '2028-02-29' },
  ...(['week', 'month', 'year', 'life'] as const).map(span => ({ name: 'plan' as const, span, at: null })),
  { name: 'plan', span: 'week', at: '2027-01-14' }, { name: 'plan', span: 'month', at: '2027-02' }, { name: 'plan', span: 'year', at: '2028' },
  { name: 'people', id: null }, { name: 'people', id: 'a/b ?&é' },
  { name: 'ask', about: null }, { name: 'ask', about: 'p&with space' }, { name: 'me' },
  ...([1, 2, 3, 4, 5, 6, 'find'] as const).flatMap(step => [false, true].map(edit => ({ name: 'welcome' as const, step, edit }))),
]
describe('addresses', () => {
  it('takes every screen there and back, including a sheet address', () => {
    for (const route of routes) {
      const href = hrefOf(route)
      expect(parseHash(href)).toEqual(route)
      expect(parseHash(href + (href.includes('?') ? '&' : '?') + 'sheet=prep:m1&title=Hello')).toEqual(route)
    }
  })
  it('keeps old links and rejects impossible dates and broken addresses', () => {
    expect(parseHash('#/chat?about=p1')).toEqual({ name: 'ask', about: 'p1' })
    expect(parseHash('#/signin')).toEqual({ name: 'welcome', step: 1, edit: false })
    expect(parseHash('#/plan')).toEqual({ name: 'plan', span: 'week', at: null })
    for (const hash of ['', '#/rubbish', '#/%E0%A4', '#/today/2027-02-29', '#/today/2027-04-31', '#/today/2027-01-08/extra', '#/plan/month/2027-13', '#/plan/year/27', '#/plan/life/2027', '#/welcome/7', '#/me/extra']) expect(parseHash(hash)).toEqual({ name: 'today', date: null })
  })
})

async function browserRouter() {
  vi.resetModules()
  const events = new EventTarget(), entries = [{ hash: '#/today', state: null as any }]
  let index = 0
  const location = { get hash() { return entries[index].hash } }
  const history = {
    scrollRestoration: 'auto', get state() { return entries[index].state },
    pushState(state: unknown, _title: string, hash: string) { entries.splice(index + 1); entries.push({ hash, state }); index++ },
    replaceState(state: unknown, _title: string, hash: string) { entries[index] = { hash, state } },
    back() { index--; events.dispatchEvent(new Event('popstate')) },
  }
  vi.stubGlobal('window', events); vi.stubGlobal('location', location); vi.stubGlobal('history', history)
  const router = await import('../../../src/router')
  return { router, entries, events, history,
    forward() { index++; events.dispatchEvent(new Event('popstate')) },
    link(hash: string) { history.pushState(null, '', hash); events.dispatchEvent(new Event('popstate')); events.dispatchEvent(new Event('hashchange')) },
  }
}
afterEach(() => vi.unstubAllGlobals())
describe('how an address was opened', () => {
  it('marks an initial entry and distinguishes new visits, replacement, Back, Forward and tab returns', async () => {
    const { router, history, forward } = await browserRouter()
    expect(typeof history.state.guruPage).toBe('string')
    router.goTo({ name: 'people', id: 'p1' })
    const personEntry = history.state.guruPage
    expect(router.readMovement().kind).toBe('new')
    router.goTo({ name: 'people', id: 'p2' }, { replace: true })
    expect(router.readMovement().kind).toBe('replace')
    expect(history.state.guruPage).toBe(personEntry)
    router.goTo({ name: 'today', date: null })
    history.back()
    expect(router.readMovement()).toMatchObject({ kind: 'restore', to: personEntry })
    forward()
    expect(router.readMovement().kind).toBe('restore')
    router.goTo({ name: 'people', id: 'p2' }, { restore: true })
    expect(router.readMovement().kind).toBe('restore')
    expect(history.state.guruPage).not.toBe(personEntry)
  })
  it('marks a tapped link immediately as new, and never reclassifies its following hash event as Back', async () => {
    const { router, history, link, events } = await browserRouter()
    link('#/people/p1')
    const movement = router.readMovement()
    expect(movement.kind).toBe('new'); expect(history.state.guruPage).toBe(movement.to)
    events.dispatchEvent(new Event('hashchange'))
    expect(router.readMovement()).toBe(movement)
    router.goTo({ name: 'me' }); history.back()
    expect(router.readMovement().kind).toBe('restore')
    router.goTo({ name: 'me' }); router.goTo({ name: 'people', id: 'p1' })
    expect(router.readMovement().kind).toBe('new')
  })
  it('keeps the page identity and movement when only a sheet changes', async () => {
    const { router, history } = await browserRouter()
    const route = router.readRoute(), movement = router.readMovement(), id = history.state.guruPage
    router.writeAddress('#/today?sheet=why', { sheet: true })
    expect(history.state.guruPage).toBe(id)
    expect(router.readMovement()).toBe(movement); expect(router.readRoute()).toBe(route)
  })
})
