import { afterEach, describe, expect, it, vi } from 'vitest'
import { browserWord, deviceWord, insideApp, isIos, isStandalone, keepNote } from '../../../src/lib/device'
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

const instagram = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_5_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23F84 Instagram 444.0.0.31.65 (iPhone18,3; iOS 26_5_2; en_US; en; scale=3.00; 1206x2622; IABMV/1; 1047335181) NW/7 Safari/604.1'
const facebookIphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23C55 Safari/604.1 [FBAN/FBIOS;FBAV/575.0.0.30.70;FBDV/iPhone17,1]'
const facebookAndroid = 'Mozilla/5.0 (Linux; Android 16; Pixel 10 Build/BP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/575.1.0.55.73;IABMV/1;]'
const zaloIphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Zalo iOS/625 ZaloTheme/light ZaloLanguage/vn'
const zaloAndroid = 'Mozilla/5.0 (Linux; Android 15; SM-A556E) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/142.0.0.0 Mobile Safari/537.36 Zalo android/12100668 ZaloTheme/dark ZaloLanguage/vi'
const telegram = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
const droid = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 '
const browser = (userAgent: string, platform: string, home = false) => {
  vi.stubGlobal('navigator', { userAgent, platform, maxTouchPoints: /iPhone|iPad/.test(userAgent) ? 5 : 0 })
  vi.stubGlobal('window', { matchMedia: () => ({ matches: home }) })
}
describe('GURU inside the small browser of another app', () => {
  it.each([
    ['Instagram', instagram, 'closed'], ['Facebook on an iPhone', facebookIphone, 'closed'], ['Facebook on Android', facebookAndroid, 'open'],
    ['Zalo on an iPhone', zaloIphone, 'open'], ['Zalo on Android', zaloAndroid, 'open'], ['Telegram on an iPhone, which has no name', telegram, 'open'],
  ] as const)('%s', (_name, userAgent, way) => {
    browser(userAgent, /iPhone/.test(userAgent) ? 'iPhone' : 'Linux armv81')
    expect(insideApp()).toBe(way)
  })
  it('is null in every browser of its own, and on the home screen', () => {
    for (const [userAgent, platform] of [
      [ios + 'Version/18.6 Mobile/15E148 Safari/604.1', 'iPhone'], [ios + 'CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1', 'iPhone'],
      [ios + 'FxiOS/144.0 Mobile/15E148 Safari/605.1.15', 'iPhone'], [ios + 'Version/18.6 EdgiOS/143.0.3650.96 Mobile/15E148 Safari/605.1.15', 'iPhone'],
      [ios + 'Version/18.6 Mobile/15E148 Safari/604.1 DuckDuckGo/7', 'iPhone'],
      [droid + 'Mobile Safari/537.36', 'Linux armv81'], ['Mozilla/5.0 (Android 16; Mobile; rv:144.0) Gecko/144.0 Firefox/144.0', 'Linux armv81'],
      ['Mozilla/5.0 (Linux; Android 16; SAMSUNG SM-S938B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36', 'Linux armv81'],
      ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', 'Win32'],
      ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15', 'MacIntel'],
      ['Mozilla/5.0 (X11; Linux x86_64; rv:144.0) Gecko/20100101 Firefox/144.0', 'Linux x86_64'],
    ]) { browser(userAgent, platform); expect(insideApp(), userAgent).toBeNull() }
    for (const userAgent of [instagram, zaloAndroid, telegram, ios + 'Mobile/15E148']) { browser(userAgent, 'iPhone', true); expect(insideApp(), userAgent).toBeNull() }
  })
  it('warns the person who goes on there, for every device', () => {
    const text = 'It is open inside another app, which may not keep what you write.'
    for (const [userAgent, platform, title] of [[instagram, 'iPhone', 'Open GURU in Safari'], [telegram, 'iPhone', 'Open GURU in Safari'], [zaloAndroid, 'Linux armv81', 'Open GURU in your browser'], [facebookAndroid, 'Linux armv81', 'Open GURU in your browser']] as const) {
      browser(userAgent, platform)
      expect(keepNote()).toEqual({ title, text })
      browser(userAgent, platform, true)
      expect(keepNote()).toBeNull()
    }
  })
})
