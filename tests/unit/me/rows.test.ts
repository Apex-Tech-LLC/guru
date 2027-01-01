import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MorningRow } from '../../../src/screens/me/Mornings'
import { cleanCode, hostOf, originOf, validCode, validEmail } from '../../../src/screens/me/server'
import { installRow, staysText } from '../../../src/screens/me/say'
import type { Device } from '../../../src/screens/me/say'

const render = (props: Partial<Parameters<typeof MorningRow>[0]>) =>
  renderToStaticMarkup(h(MorningRow, { way: 'push', on: false, blocked: false, device: 'phone', onChange: () => {}, ...props }))
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

describe('the morning row', () => {
  it('is a switch with the server line when notes come from the server', () => {
    const html = render({ way: 'push' })
    expect(html).toContain('role="switch"')
    expect(html).toContain('aria-checked="false"')
    expect(text(html)).toBe('A note every morning From your GURU server, on this phone')
  })
  it('shows the browser line when the browser picks the time', () => {
    expect(text(render({ way: 'browser' }))).toBe('A note every morning Each morning, at a time your browser picks')
  })
  it('shows the switch on', () => {
    expect(render({ way: 'browser', on: true })).toContain('aria-checked="true"')
  })
  it('says what to do when the browser blocks notes, whichever way it is', () => {
    for (const way of ['push', 'browser'] as const)
      expect(text(render({ way, blocked: true }))).toContain('Your browser blocks notes from GURU. Allow them in its settings.')
  })
  it('is not there at all when mornings come through the calendar', () => {
    expect(render({ way: 'calendar' })).toBe('')
  })
})

describe('the sentences that name the device', () => {
  const devices: Device[] = ['phone', 'tablet', 'computer']
  it('names the device in the morning line and in where the data stays', () => {
    for (const device of devices) {
      expect(text(render({ way: 'push', device }))).toContain(`on this ${device}`)
      expect(staysText(device, false)).toContain(`stays on this ${device}.`)
    }
  })
  it('offers the home screen on a phone or tablet and an install on a computer', () => {
    expect(installRow('phone')).toEqual({ title: 'Put GURU on your home screen', sub: 'It opens like an app' })
    expect(installRow('tablet').title).toBe('Put GURU on your home screen')
    expect(installRow('computer')).toEqual({ title: 'Install GURU on this computer', sub: 'It opens like an app' })
  })
})

describe('what the server sheet checks before it sends', () => {
  it('keeps only the origin and adds https when it is left off', () => {
    expect(originOf('guru.example.com')).toBe('https://guru.example.com')
    expect(originOf('  https://guru.example.com/app/me?x=1  ')).toBe('https://guru.example.com')
    expect(originOf('https://guru.example.com:8443/x')).toBe('https://guru.example.com:8443')
  })
  it('refuses plain http, other schemes and nothing', () => {
    expect(originOf('http://guru.example.com')).toBeNull()
    expect(originOf('ftp://guru.example.com')).toBeNull()
    expect(originOf('   ')).toBeNull()
    expect(originOf('https://')).toBeNull()
  })
  it('shows the host of an address', () => {
    expect(hostOf('https://guru.example.com')).toBe('guru.example.com')
  })
  it('accepts an email with a dot in the domain and nothing else', () => {
    expect(validEmail(' sam@example.com ')).toBe(true)
    expect(validEmail('sam@example')).toBe(false)
    expect(validEmail('sam example@x.com')).toBe(false)
  })
  it('keeps the digits of a code, at most eight, and wants six to eight', () => {
    expect(cleanCode('123 456')).toBe('123456')
    expect(cleanCode('12-34-56-78-90')).toBe('12345678')
    expect(validCode('123456')).toBe(true)
    expect(validCode('12345')).toBe(false)
    expect(validCode('123456789')).toBe(false)
  })
})
