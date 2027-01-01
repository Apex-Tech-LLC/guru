import { afterEach, describe, expect, it, vi } from 'vitest'
const hooks = vi.hoisted(() => ({ cleanup: [] as (() => void)[] }))
vi.mock('react', () => ({
  useSyncExternalStore: (_s: unknown, get: () => unknown) => get(),
  useRef: (current: unknown) => ({ current }),
  useLayoutEffect: (effect: () => undefined | (() => void)) => { const cleanup = effect(); if (cleanup) hooks.cleanup.push(cleanup) },
}))
afterEach(() => { for (const cleanup of hooks.cleanup.splice(0).reverse()) cleanup(); vi.unstubAllGlobals() })
async function app(saved: string | null = null) {
  vi.resetModules()
  const values = new Map(saved ? [['guru.theme', saved]] : []), media = Object.assign(new EventTarget(), { matches: false })
  const html = { dataset: { theme: '', day: '' } }, meta = { content: '', setAttribute(_key: string, value: string) { this.content = value } }
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) })
  vi.stubGlobal('window', Object.assign(new EventTarget(), { matchMedia: (query: string) => query.includes('prefers-color') ? media : { matches: true } }))
  vi.stubGlobal('document', { documentElement: html, querySelector: () => meta })
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: (key: string) => key === '--ink-deep' ? html.dataset.day : 'paper' }))
  return { theme: await import('../../../src/lib/theme'), media, html, meta }
}
describe('look and day ink', () => {
  it('starts like the device, follows its changes, and keeps explicit choices', async () => {
    const { theme, media, html } = await app()
    expect(theme.useTheme()).toBe('system')
    theme.setTheme('system'); media.matches = true; media.dispatchEvent(new Event('change'))
    expect(html.dataset.theme).toBe('dark')
    theme.setTheme('light'); media.dispatchEvent(new Event('change'))
    expect(html.dataset.theme).toBe('light')
    theme.setTheme('dark'); expect(html.dataset.theme).toBe('dark')
  })
  it('reads old saved light and dark choices', async () => {
    for (const old of ['"light"', '"dark"', 'light', 'dark']) {
      const { theme } = await app(old)
      expect(theme.useTheme()).toBe(old.replaceAll('"', ''))
    }
  })
  it('gives the last ink request the top and restores the screen below', async () => {
    const { theme, html, meta } = await app()
    theme.useInk('wed', { top: 'ink' })
    theme.useInk('fri', { top: 'paper' })
    expect(html.dataset.day).toBe('fri'); expect(meta.content).toBe('paper')
    hooks.cleanup.pop()!()
    expect(html.dataset.day).toBe('wed'); expect(meta.content).toBe('wed')
  })
})
