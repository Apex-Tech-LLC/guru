import { describe, expect, it } from 'vitest'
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
