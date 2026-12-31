import { describe, expect, it } from 'vitest'
import type { AppData, Person } from '../../src/types'
import { natalChart } from '../../src/engine/astro'
import { framingFor, guardSections, guardText, hasRomanceWording, pronouns } from '../../src/engine/framing'
import { coachReply } from '../../src/engine/guruCoach'
import { reading } from '../../src/engine/synastry'
import { emptyData } from '../../src/state/store'

const me = natalChart({ date: '1990-03-14', time: '08:30', utcOffset: 7, lat: 10.8, lon: 106.7, dateTier: 'verified', timeTier: 'verified' })

function person(role: Person['role'], extra: Partial<Person> = {}): Person {
  return {
    id: `p-${role}`,
    name: role === 'boss' ? 'Dana Reyes' : 'Minh Tran',
    role,
    circle: 'active',
    birth: { date: '1979-01-08', dateTier: 'verified', timeTier: 'not_public', placeTier: 'not_public' },
    followUps: [],
    notes: [],
    manual: [],
    createdAt: '2026-01-01T00:00:00Z',
    ...extra,
  }
}

describe('workplace guard', () => {
  it('treats every work role as workplace and unknown roles as platonic', () => {
    for (const r of ['boss', 'coworker', 'co-founder', 'client', 'investor']) expect(framingFor(r)).toBe('workplace')
    expect(framingFor('stranger')).toBe('platonic')
    expect(framingFor(undefined)).toBe('platonic')
    expect(framingFor('partner')).toBe('romantic')
  })

  for (const role of ['boss', 'client'] as const) {
    it(`gives a ${role} work advice only: no score, no couple view, no romance`, () => {
      const r = reading(me, person(role))
      expect(r.framing).toBe('workplace')
      expect(r.score).toBeUndefined()
      expect(r.coupleView).toBe(false)
      expect(r.sections.some((s) => s.kind === 'romance')).toBe(false)
      for (const s of r.sections) expect(hasRomanceWording(`${s.title} ${s.text}`)).toBe(false)
      expect(r.lensNote).toContain('work advice only')
    })
  }

  it('strips romance sections and wording that slip through', () => {
    const out = guardSections(
      [
        { title: 'Romance', text: 'Love and attraction.', kind: 'romance' },
        { title: 'Pace', text: 'A romantic spark at work.', kind: 'work', score: 80 },
      ],
      'workplace',
    )
    expect(out).toHaveLength(1)
    expect(out[0].score).toBeUndefined()
    expect(hasRomanceWording(out[0].text)).toBe(false)
    expect(guardText('You two are soulmates', 'workplace')).not.toMatch(/soulmate/i)
    expect(hasRomanceWording('She loves the plan')).toBe(true)
    expect(hasRomanceWording('A clear deadline')).toBe(false)
    expect(guardText('You two are soulmates', 'romantic')).toMatch(/soulmate/i)
  })

  it('refuses a romance question about a boss in Chat', () => {
    const data: AppData = { ...emptyData(), people: [person('boss')] }
    const reply = coachReply('Is Dana attracted to me?', data, new Date('2026-11-26T09:00:00'))
    expect(reply.text).toMatch(/keep this to work/i)
    expect(hasRomanceWording(reply.text)).toBe(false)
  })

  it('says "they" and "their" when no pronoun is set', () => {
    expect(pronouns(undefined).poss).toBe('their')
    expect(pronouns(undefined).subj).toBe('they')
  })
})
