import { describe, expect, it } from 'vitest'
import { INVITE_HASH, checkInvite, inviteFromUrl, normaliseCode, sha256Hex, stripInvite } from '../../src/engine/betaGate'

// The real invite code is shared privately, so it is not written in this
// public repo. These tests use a stand-in code and its hash; set GURU_INVITE
// to also check the real one.
const CODE = 'TEST-CODE-2026'

describe('beta gate', () => {
  it('accepts the code in any case and with stray spaces', async () => {
    const hash = await sha256Hex(CODE)
    expect(await checkInvite('test-code-2026', hash)).toBe(true)
    expect(await checkInvite('  Test-Code-2026 ', hash)).toBe(true)
  })

  it('rejects a wrong or empty code', async () => {
    const hash = await sha256Hex(CODE)
    expect(await checkInvite('TEST-CODE-2025', hash)).toBe(false)
    expect(await checkInvite('', hash)).toBe(false)
    expect(await checkInvite('   ', hash)).toBe(false)
  })

  it('stores only a hash, not the code', () => {
    expect(INVITE_HASH).toMatch(/^[0-9a-f]{64}$/)
  })

  it.runIf(Boolean(process.env.GURU_INVITE))('accepts the real invite code in small letters', async () => {
    expect(await checkInvite(process.env.GURU_INVITE!.toLowerCase())).toBe(true)
  })

  it('reads the code from ?invite= or from inside the hash', () => {
    expect(inviteFromUrl('?invite=abc', '')).toBe('abc')
    expect(inviteFromUrl('', '#/signin?invite=xyz')).toBe('xyz')
    expect(inviteFromUrl('', '#/signin')).toBeNull()
  })

  it('removes the code from the address after unlocking', () => {
    const out = stripInvite('https://example.com/guru/?invite=abc#/signin?invite=abc')
    expect(out).not.toContain('invite=')
  })

  it('normalises codes', () => {
    expect(normaliseCode(' ab c ')).toBe('ABC')
  })
})
