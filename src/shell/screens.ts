import { lazyPart } from './lazy'

export const screens = {
  today: lazyPart(() => import('../screens/today/Today')),
  plan: lazyPart(() => import('../screens/plan/Plan')),
  people: lazyPart(() => import('../screens/people/People')),
  ask: lazyPart(() => import('../screens/ask/Ask')),
  me: lazyPart(() => import('../screens/me/Me')),
  welcome: lazyPart(() => import('../screens/welcome/Welcome')),
  gate: lazyPart(() => import('../screens/welcome/Gate')),
  gatehome: lazyPart(() => import('../screens/welcome/GateHome')),
}
export function screenReady(name: keyof typeof screens): boolean { return screens[name].ready() }
export function warmScreens(): void {
  const warm = () => { for (const screen of Object.values(screens)) void screen.preload().catch(() => {}) }
  if (window.requestIdleCallback) window.requestIdleCallback(warm)
  else setTimeout(warm, 1)
}
