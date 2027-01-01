import { afterEach, describe, expect, it, vi } from 'vitest'
import { browserWord, deviceWord, isIos, isStandalone, keepNote } from '../../../src/lib/device'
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
  it('warns where a browser deletes after seven days, and nowhere else', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) ', phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
    for (const [userAgent, platform, title, word] of [
      [phone + 'Version/26.0 Mobile/15E148 Safari/604.1', 'iPhone', 'Put GURU on your home screen', 'Safari'],
      [phone + 'CriOS/143.0 Mobile/15E148 Safari/604.1', 'iPhone', 'Put GURU on your home screen', 'This browser'],
      [mac + 'Version/26.0 Safari/605.1.15', 'MacIntel', 'Put GURU in your Dock', 'Safari'],
      [mac + 'Chrome/143.0.0.0 Safari/537.36', 'MacIntel', null, 'Safari'],
      ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:146.0) Gecko/20100101 Firefox/146.0', 'MacIntel', null, 'Safari'],
      ['Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', 'Linux armv81', null, 'Safari'],
    ] as const) for (const atHome of [false, true]) {
      vi.stubGlobal('navigator', { userAgent, platform, maxTouchPoints: 0 }); vi.stubGlobal('window', { matchMedia: () => ({ matches: atHome }) })
      expect(browserWord()).toBe(word)
      expect(keepNote()).toEqual(title && !atHome ? { title, text: `${word} deletes what is saved here when you stay away for seven days.` } : null)
    }
  })
  it('recognises both Safari and display-mode home screens', () => {
    vi.stubGlobal('navigator', { standalone: true }); vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) })
    expect(isStandalone()).toBe(true)
    vi.stubGlobal('navigator', {}); vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) })
    expect(isStandalone()).toBe(true)
  })
})
