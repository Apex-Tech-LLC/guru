import { lazy, type ComponentType } from 'react'

const loaded = new Set<string>()
function entry<T extends ComponentType<any>>(name: string, load: () => Promise<{ default: T }>) {
  type Module = { default: T }
  let pending: Promise<Module> | undefined, ready: Module | undefined
  const preload = () => pending ??= load().then(module => { loaded.add(name); ready = module; return module })
  // A warm file resolves synchronously, so React does not delay the first tap.
  const component = lazy(() => ready ? { then: (resolve: (module: Module) => void) => resolve(ready!) } as unknown as Promise<Module> : preload())
  return { component, preload }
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
