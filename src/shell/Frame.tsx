import { Suspense, useLayoutEffect, type MouseEvent } from 'react'
import { Tabs, Wave } from '../parts'
import { goTo, hrefOf, subscribeRouteChange, useMovement, type Route, type Tab } from '../router'
import { screens } from './screens'
import Boundary from './Boundary'

const starts: Record<Tab, Route> = {
  today: { name: 'today', date: null }, plan: { name: 'plan', span: 'week', at: null },
  people: { name: 'people', id: null }, ask: { name: 'ask', about: null }, me: { name: 'me' },
}
const remembered = { plan: starts.plan, people: starts.people }
const positions = new Map<string, number>()
const tabPositions = new Map<string, number>()
subscribeRouteChange((before, _after, movement) => {
  positions.set(movement.from, window.scrollY)
  tabPositions.set(hrefOf(before), window.scrollY)
})
export function Screen({ route }: { route: Route }) {
  const page = hrefOf(route), movement = useMovement()
  useLayoutEffect(() => {
    const y = movement.kind === 'new' ? 0 : movement.kind === 'replace'
      ? positions.get(movement.from) ?? window.scrollY
      : positions.get(movement.to) ?? tabPositions.get(page) ?? 0
    window.scrollTo(0, y)
    if (!document.activeElement || document.activeElement === document.body || !document.activeElement.isConnected) document.querySelector<HTMLElement>('.g-main')?.focus({ preventScroll: true })
  }, [page, movement])
  switch (route.name) {
    case 'today': { const Screen = screens.today.component; return <Screen route={route} /> }
    case 'plan': { const Screen = screens.plan.component; return <Screen route={route} /> }
    case 'people': { const Screen = screens.people.component; return <Screen route={route} /> }
    case 'ask': { const Screen = screens.ask.component; return <Screen route={route} /> }
    case 'me': { const Screen = screens.me.component; return <Screen route={route} /> }
    case 'welcome': { const Screen = screens.welcome.component; return <Screen route={route} /> }
  }
}
export const Loading = () => <div className="g-loading" role="status" aria-label="Loading"><Wave /></div>
export default function Frame({ route, number, covered }: { route: Exclude<Route, { name: 'welcome' }>; number: number; covered: boolean }) {
  if (route.name === 'plan' || route.name === 'people') remembered[route.name] = route
  const hrefs = Object.fromEntries(Object.entries(starts).map(([name, start]) => [name, hrefOf(name === route.name ? start : name === 'plan' || name === 'people' ? remembered[name] : start)])) as Record<Tab, string>
  const tabClick = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const link = (event.target as Element).closest<HTMLAnchorElement>('a.g-tab')
    if (!link) return
    event.preventDefault()
    const name = new URL(link.href).hash.split('/')[1] as Tab
    const next = name === route.name ? starts[name] : name === 'plan' || name === 'people' ? remembered[name] : starts[name]
    if (name === route.name) window.scrollTo(0, 0)
    goTo(next, { restore: name !== route.name && (name === 'plan' || name === 'people') })
  }
  return <div className="g-shell" inert={covered} onClick={tabClick}>
    <Tabs current={route.name} number={number} hrefs={hrefs} />
    <main className="g-main" tabIndex={-1}>
      <Boundary name={route.name} key={route.name} at={hrefOf(route)}><Suspense fallback={<Loading />}><Screen route={route} /></Suspense></Boundary>
    </main>
  </div>
}
