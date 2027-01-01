import { lazy, type ComponentType } from 'react'

const loaded = new Set<string>()
function entry<T extends ComponentType<any>>(name: string, load: () => Promise<{ default: T }>) {
  let pending: Promise<{ default: T }> | undefined
  const preload = () => pending ??= load().then(module => { loaded.add(name); return module })
  return { component: lazy(preload), preload }
}
export const screens = {
  today: entry('today', () => import('../screens/today/Today')),
  plan: entry('plan', () => import('../screens/plan/Plan')),
  people: entry('people', () => import('../screens/people/People')),
  ask: entry('ask', () => import('../screens/ask/Ask')),
  me: entry('me', () => import('../screens/me/Me')),
  welcome: entry('welcome', () => import('../screens/welcome/Welcome')),
  gate: entry('gate', () => import('../screens/welcome/Gate')),
  gatehome: entry('gatehome', () => import('../screens/welcome/GateHome')),
}
export function screenReady(name: keyof typeof screens): boolean { return loaded.has(name) }
export function warmScreens(): void {
  const warm = () => { for (const screen of Object.values(screens)) void screen.preload().catch(() => {}) }
  if (window.requestIdleCallback) window.requestIdleCallback(warm)
  else setTimeout(warm, 1)
}
