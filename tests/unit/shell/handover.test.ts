import { afterEach, describe, expect, it, vi } from 'vitest'
import { leaveCode, takeCode } from '../../../src/lib/handover'

/** A cookie jar that keeps what was written and drops what was deleted, and remembers every text it was given */
function jar(blocked = false) {
  const kept = new Map<string, string>(), written: string[] = []
  vi.stubGlobal('document', {
    get cookie() { if (blocked) throw new DOMException('no', 'SecurityError'); return [...kept].map(([k, v]) => `${k}=${v}`).join('; ') },
    set cookie(text: string) {
      if (blocked) throw new DOMException('no', 'SecurityError')
      written.push(text)
      const [pair, ...rest] = text.split('; '), [name, value] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)]
      if (rest.includes('max-age=0')) kept.delete(name); else kept.set(name, value)
    },
  })
  return { kept, written }
}
afterEach(() => vi.unstubAllGlobals())

describe('the invite code travels in one cookie', () => {
  it('is written with the code alone, once read it is gone', () => {
    const { written } = jar()
    leaveCode(' lotus-7 ')
    expect(written).toEqual(['guru-invite=LOTUS-7; path=/; Secure; SameSite=Lax; max-age=604800'])
    expect(takeCode()).toBe('LOTUS-7')
    expect(takeCode()).toBeNull()
    expect(written.at(-1)).toMatch(/^guru-invite=; path=\/; Secure; SameSite=Lax; max-age=0$/)
  })
  it('holds nothing but the code, and nothing for an empty one', () => {
    const { written } = jar()
    leaveCode('   '); expect(written).toEqual([])
    leaveCode('LOTUS-7')
    expect(written[0].split('; ')[0]).toBe('guru-invite=LOTUS-7')
  })
  it('stays quiet when cookies are blocked', () => {
    jar(true)
    expect(() => leaveCode('LOTUS-7')).not.toThrow()
    expect(takeCode()).toBeNull()
  })
  it('ignores other cookies', () => {
    const { kept } = jar(); kept.set('other', 'x')
    expect(takeCode()).toBeNull(); expect(kept.get('other')).toBe('x')
  })
})
