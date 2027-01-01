import { afterEach, describe, expect, it, vi } from 'vitest'
import { deviceWord, isIos, isStandalone } from '../../../src/lib/device'
afterEach(() => vi.unstubAllGlobals())
describe('the device in a sentence', () => {
  it('knows iPhone, iPad calling itself a Mac, Android phones and tablets, and Windows', () => {
    for (const [userAgent, platform, touch, word, ios] of [
      ['iPhone', 'iPhone', 5, 'phone', true], ['Macintosh', 'MacIntel', 5, 'tablet', true],
      ['iPad', 'iPad', 5, 'tablet', true], ['Linux; Android 16; Mobile', 'Linux', 5, 'phone', false],
      ['Linux; Android 16', 'Linux', 5, 'tablet', false], ['Windows NT 10.0', 'Win32', 0, 'computer', false],
    ] as const) {
      vi.stubGlobal('navigator', { userAgent, platform, maxTouchPoints: touch })
      expect(deviceWord()).toBe(word); expect(isIos()).toBe(ios)
    }
  })
  it('recognises both Safari and display-mode home screens', () => {
    vi.stubGlobal('navigator', { standalone: true }); vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
    expect(isStandalone()).toBe(true)
    vi.stubGlobal('navigator', {}); vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
    expect(isStandalone()).toBe(true)
  })
})
