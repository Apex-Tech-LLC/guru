import { describe, expect, it } from 'vitest'
import { installSteps } from '../../../src/shell/installSteps'

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15'
const chrome = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 '
const android = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) ' + chrome + 'Mobile Safari/537.36'
type Device = 'phone' | 'tablet' | 'computer'
const plan = (userAgent: string, platform: string, device: Device, more: Partial<Parameters<typeof installSteps>[0]> = {}) =>
  installSteps({ userAgent, platform, touch: device === 'computer' ? 0 : 5, install: 'manual', device, ...more })
const titles = (p: ReturnType<typeof plan>) => p.steps.map(s => s.title)

describe('an iPhone or iPad: take the data along', () => {
  const share = [
    ['Safari', iphone + 'Version/18.6 Mobile/15E148 Safari/604.1', 'In Safari. Some phones hide it behind the three dots.'],
    ['Chrome', iphone + 'CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1', 'Tap Share beside the address, or open the three dots and choose Share.'],
    ['Edge', iphone + 'Version/18.6 EdgiOS/143.0.3650.96 Mobile/15E148 Safari/605.1.15', 'Open the menu at the bottom and tap Share.'],
    ['Firefox', iphone + 'FxiOS/144.0 Mobile/15E148 Safari/605.1.15', 'Open the menu and tap Share.'],
  ] as const
  it.each(share)('%s on an iPhone is Safari inside and says where Share is', (_name, userAgent, hint) => {
    const p = plan(userAgent, 'iPhone', 'phone', { code: 'LOTUS-7' })
    expect(p).toMatchObject({ title: 'Take GURU to your home screen', backup: true, foot: 'backup', code: { value: 'LOTUS-7' },
      text: 'It opens like an app and works without internet. What you entered here does not move by itself, so take it along.' })
    expect(p.steps).toEqual([
      { icon: 'save', title: 'Save a backup', text: 'One file, on this phone.' }, { icon: 'share', title: 'Tap Share', text: hint },
      { icon: 'home', title: 'Choose “Add to Home Screen”', text: 'Leave “Open as Web App” on, then tap Add.' },
      { icon: 'star', title: 'Open GURU there and tap “Restore a backup”', text: 'It may ask for your invite code first. Then choose the file you saved.' },
    ])
  })
  it('an iPad that calls itself a Mac gets the same steps, with its own word for the file', () => {
    const p = plan(mac, 'MacIntel', 'tablet')
    expect(p).toMatchObject({ title: 'Take GURU to your home screen', backup: true, home: true })
    expect(p.steps[0]).toEqual({ icon: 'save', title: 'Save a backup', text: 'One file, on this tablet.' })
  })
  it('says where the code stands when GURU does not know it', () => {
    expect(plan(iphone + 'Version/18.6 Mobile/15E148 Safari/604.1', 'iPhone', 'phone').code).toEqual({ text: 'You need your invite code once. It stands in your invitation.' })
    expect(plan(iphone + 'Version/18.6 Mobile/15E148 Safari/604.1', 'iPhone', 'phone', { code: '' }).code).toHaveProperty('text')
  })
})

describe('Safari on a Mac puts GURU in the Dock', () => {
  it('saves a backup first and restores from the Dock', () => {
    const p = plan(mac, 'MacIntel', 'computer', { code: 'LOTUS-7' })
    expect(p).toMatchObject({ title: 'Put GURU in your Dock', foot: 'backup', backup: true, code: { value: 'LOTUS-7' },
      text: 'It gets its own window and works without internet. What you entered here does not move by itself, so take it along.' })
    expect(p.steps).toEqual([
      { icon: 'save', title: 'Save a backup', text: 'One file, in your downloads.' },
      { icon: 'home', title: 'Choose “File”, then “Add to Dock”', text: 'In the menu at the top of the screen. It needs macOS Sonoma or newer.' },
      { icon: 'star', title: 'Open GURU from the Dock and tap “Restore a backup”', text: 'It may ask for your invite code first. Then choose the file you saved.' },
    ])
  })
})

describe('everywhere else the steps are those of the browser, and the last one is always the same', () => {
  const there = { icon: 'star', title: 'Open GURU from there', text: 'Everything you entered is there too.' }
  const phone = { title: 'Put GURU on your home screen', text: 'It opens like an app and works without internet. Everything you entered stays.' }
  const computer = { title: 'Open GURU like an app', text: 'It gets its own window and works without internet. Everything you entered stays.' }
  const rows: [string, string, string, Device, { title: string; text: string }, string[]][] = [
    ['Chrome on Android', android, 'Linux armv81', 'phone', phone, ['Open the menu', 'Tap “Install and create shortcut”']],
    ['Samsung Internet', 'Mozilla/5.0 (Linux; Android 16; SAMSUNG SM-S938B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36', 'Linux armv81', 'phone', phone, ['Open the menu', 'Tap “Add page to”']],
    ['Firefox on Android', 'Mozilla/5.0 (Android 16; Mobile; rv:144.0) Gecko/144.0 Firefox/144.0', 'Linux armv81', 'phone', phone, ['Open the menu', 'Tap “Install”']],
    ['Edge on Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ' + chrome + 'Safari/537.36 Edg/143.0.0.0', 'Win32', 'computer', computer, ['Open the menu', 'Choose “More tools”, then “Apps”']],
    ['Chrome on Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ' + chrome + 'Safari/537.36', 'Win32', 'computer', computer, ['Open the menu', 'Choose “Cast, save, and share”']],
    ['Chrome on a Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ' + chrome + 'Safari/537.36', 'MacIntel', 'computer', computer, ['Open the menu', 'Choose “Cast, save, and share”']],
    ['Firefox on Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:144.0) Gecko/20100101 Firefox/144.0', 'Win32', 'computer', computer, ['Press “Add tab to taskbar”']],
    ['Edge on Android', android + ' EdgA/143.0.0.0', 'Linux armv81', 'phone', phone, ['Open the menu of your browser', 'Choose “Install” or “Add to home screen”']],
    ['Opera on Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ' + chrome + 'Safari/537.36 OPR/120.0.0.0', 'Win32', 'computer', computer, ['Open the menu of your browser', 'Choose “Install” or “Add to home screen”']],
  ]
  it.each(rows)('%s', (_name, userAgent, platform, device, words, first) => {
    const p = plan(userAgent, platform, device)
    expect(p).toMatchObject({ ...words, backup: false, code: null, foot: 'close' })
    expect(titles(p)).toEqual([...first, 'Open GURU from there'])
    expect(p.steps.at(-1)).toEqual(there)
  })
  it('keeps the wrong word out: Android Chrome says three dots beside the address, a computer says at the top right', () => {
    expect(plan(android, 'Linux armv81', 'phone').steps[0].text).toBe('The three dots beside the address.')
    expect(plan(rows[4][1], 'Win32', 'computer').steps[0].text).toBe('The three dots at the top right.')
    expect(plan(rows[1][1], 'Linux armv81', 'phone').steps[0].text).toBe('The three lines at the bottom.')
  })
  it.each([['Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:144.0) Gecko/20100101 Firefox/144.0', 'MacIntel'], ['Linux', 'Mozilla/5.0 (X11; Linux x86_64; rv:144.0) Gecko/20100101 Firefox/144.0', 'Linux x86_64']])('Firefox on %s cannot do it and says so', (_name, userAgent, platform) => {
    expect(plan(userAgent, platform, 'computer')).toMatchObject({ steps: [], foot: 'close', text: 'Firefox cannot do this on your computer. A bookmark works just as well, and GURU works without internet there too.' })
  })
})

describe('the browser\'s own question and an installed GURU go before the name of the browser', () => {
  it('offers one button where the browser asks by itself', () => {
    for (const [userAgent, platform, device] of [[iphone + 'Version/18.6 Mobile/15E148 Safari/604.1', 'iPhone', 'phone'], [android, 'Linux armv81', 'phone'], [mac, 'MacIntel', 'computer']] as const)
      expect(plan(userAgent, platform, device, { install: 'available' })).toMatchObject({ steps: [], backup: false, code: null, foot: 'install' })
    expect(plan(android, 'Linux armv81', 'phone', { install: 'available' })).toMatchObject({ title: 'Put GURU on your home screen', text: 'It opens like an app and works without internet. Everything you entered stays.' })
    expect(plan(mac, 'MacIntel', 'computer', { install: 'available' })).toMatchObject({ title: 'Open GURU like an app', text: 'It gets its own window and works without internet. Everything you entered stays.' })
  })
  it('says it is there, and says so again right after the install', () => {
    const firefoxMac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:144.0) Gecko/20100101 Firefox/144.0'
    expect(plan(iphone + 'Version/18.6 Mobile/15E148 Safari/604.1', 'iPhone', 'phone', { install: 'installed' })).toMatchObject({ title: 'GURU is on your home screen', text: 'It opens like an app and works without internet.', steps: [], foot: 'close' })
    expect(plan(firefoxMac, 'MacIntel', 'computer', { install: 'installed' })).toMatchObject({ title: 'GURU is installed', text: 'It opens like an app and works without internet.', foot: 'close' })
    const now = plan(android, 'Linux armv81', 'phone', { install: 'installed', fresh: true })
    expect(now).toMatchObject({ title: 'GURU is on your home screen', text: 'Open it from there. Everything you entered is there too.' })
    expect(plan(firefoxMac, 'MacIntel', 'computer', { install: 'installed', fresh: true })).toMatchObject({ title: 'GURU is installed', text: 'Open it like any other app. Everything you entered is there too.' })
  })
})

describe('GURU inside another app', () => {
  const why = 'GURU is open inside another app, which may not keep what you write here.'
  it('on an iPhone or iPad the way out to Safari comes between the backup and the restore', () => {
    for (const [device, file] of [['phone', 'phone'], ['tablet', 'tablet']] as const) {
      const p = plan(iphone + 'Mobile/15E148 Instagram 444.0.0.31.65 Safari/604.1', 'iPhone', device, { inside: 'closed', code: 'LOTUS-7' })
      expect(p).toMatchObject({ title: 'Open GURU in Safari', text: `${why} What you entered does not move by itself, so take it along.`, backup: true, home: false, foot: 'backup', code: { open: 'Safari' } })
      expect(p.steps).toEqual([
        { icon: 'save', title: 'Save a backup', text: `One file, on this ${file}.` },
        { icon: 'web', title: 'Open GURU in Safari', text: 'Tap the three dots, then “Open in browser”. Or copy the link below.' },
        { icon: 'star', title: 'Tap “Restore a backup” there', text: 'It may ask for your invite code first. Then choose the file you saved.' },
      ])
    }
  })
  it('on Android what was entered stays in that app, so the sooner the better', () => {
    const p = plan(android + ' [FB_IAB/FB4A;FBAV/575.1.0.55.73;IABMV/1;]', 'Linux armv81', 'phone', { inside: 'open' })
    expect(p).toMatchObject({ title: 'Open GURU in your browser', text: `${why} What you entered stays in this app. The sooner you change, the less you write twice.`, backup: false, home: false, foot: 'close', code: { open: 'your browser' } })
    expect(p.steps).toEqual([
      { icon: 'web', title: 'Open GURU in your browser', text: 'Tap the three dots, then “Open in browser”. Or copy the link below.' },
      { icon: 'star', title: 'Go on there', text: 'GURU starts empty there.' },
    ])
  })
  it('only the steps that end in a place of its own leave the code behind', () => {
    for (const [userAgent, platform, device, home] of [[iphone + 'Version/18.6 Mobile/15E148 Safari/604.1', 'iPhone', 'phone', true], [mac, 'MacIntel', 'computer', true], [android, 'Linux armv81', 'phone', false]] as const)
      expect(plan(userAgent, platform, device).home).toBe(home)
  })
})
