import { describe, expect, it } from 'vitest'
import { copyAdvice, dialable, mailLink, nextRound, smsLink, startRound, telLink } from '../../../src/screens/people/ways'

describe('the links a message leaves by', () => {
  it('reads numbers with spaces, brackets and dashes as they are dialled', () => {
    expect(dialable('(213) 555-0142')).toBe('2135550142')
    expect(dialable('+84 912 345 678')).toBe('+84912345678')
    expect(dialable('555-0142 ext. 12')).toBe('5550142')
    expect(dialable('12')).toBeNull()
    expect(dialable(undefined)).toBeNull()
    expect(telLink('(213) 555-0142')).toBe('tel:2135550142')
  })

  it('keeps & # line breaks, emoji and Vietnamese letters in the body of a text message', () => {
    const text = 'Lunch at 12 & then #plan?\nCảm ơn chị Linh 🙂'
    const link = smsLink('(213) 555-0119', text)!
    expect(link.startsWith('sms:2135550119?&body=')).toBe(true)
    const body = link.slice(link.indexOf('body=') + 5)
    expect(body).not.toMatch(/[&#\n ]/)
    expect(decodeURIComponent(body)).toBe(text)
  })

  it('gives no text link where there is no number, and none for the wrong kind of address', () => {
    expect(smsLink(undefined, 'Hi')).toBeNull()
    expect(mailLink(undefined, 'Hi')).toBeNull()
    expect(mailLink('not an address', 'Hi')).toBeNull()
  })

  it('sends a plus in an address as a plus and breaks lines for mail', () => {
    const link = mailLink('kim+work@example.com', 'One & two\nThree #4')!
    expect(link.startsWith('mailto:kim%2Bwork@example.com?body=')).toBe(true)
    expect(decodeURIComponent(link.slice(link.indexOf('body=') + 5))).toBe('One & two\r\nThree #4')
  })

  it('says how to copy when the browser forbids it, for the device in hand', () => {
    expect(copyAdvice('computer', false)).toContain('Ctrl')
    expect(copyAdvice('computer', true)).toContain('Command')
    expect(copyAdvice('phone', false)).toContain('Touch and hold')
  })
})

describe('Try another', () => {
  const m = ['one', 'two', 'three'] as const
  it('goes through the three messages in turn', () => {
    let r = startRound(m)
    const seen = [r.text]
    for (let i = 0; i < 4; i++) { r = nextRound(r, m); seen.push(r.text) }
    expect(seen).toEqual(['one', 'two', 'three', 'one', 'two'])
  })
  it('keeps what the person wrote first, and going round brings it back', () => {
    let r = { ...startRound(m), text: 'my own words' }
    r = nextRound(r, m)
    expect(r.text).toBe('two')
    const seen = [r.text]
    for (let i = 0; i < 4; i++) { r = nextRound(r, m); seen.push(r.text) }
    expect(seen).toEqual(['two', 'three', 'my own words', 'one', 'two'])
  })
  it('never stands still when the last message was changed', () => {
    const r = nextRound({ at: 2, kept: null, text: 'changed three' }, m)
    expect(r.text).toBe('one')
    expect(r.kept).toBe('changed three')
  })
  it('keeps the latest words of the kept text', () => {
    const r = nextRound({ at: 3, kept: 'old', text: 'newer' }, m)
    expect(r).toEqual({ at: 0, kept: 'newer', text: 'one' })
  })
})
