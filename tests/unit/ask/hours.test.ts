import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { offerHours, ownHours } from '../../../src/ask/answers/shared'
import type { Understood } from '../../../src/ask/types'
import { inLosAngeles, sam } from './check'

beforeEach(() => inLosAngeles())
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs() })

describe('the hours in which GURU recommends a time', () => {
  const data = sam(), person = (id: string) => data.people.find(p => p.id === id)
  const asked = (u: Partial<Understood>): Understood => ({ intent: 'best-time', people: [], unknown: [], unsure: [], ...u })
  it('are those of what takes place, whoever comes', () => {
    for (const id of ['linh', 'dana', undefined]) expect(offerHours(asked({ purpose: 'together', text: 'lunch' }), data, id ? person(id) : undefined)).toEqual([11.5, 14])
    expect(ownHours(asked({ text: 'drinks with Linh' }), data)).toEqual([18, 22])
  })
  it('are else those of the purpose or the person', () => {
    expect(ownHours(asked({ purpose: 'sign', text: 'sign the lease' }), data)).toBeNull()
    expect(offerHours(asked({ purpose: 'sign', text: 'sign the lease' }), data)).toEqual([8, 20])
    expect(offerHours(asked({ purpose: 'ask', text: 'ask Dana for more budget' }), data, person('dana'))).toEqual([9, 17])
    expect(offerHours(asked({ purpose: 'together' }), data, person('linh'))).toBeUndefined()
    expect(offerHours(asked({ text: 'a run' }), data)).toBeUndefined()
  })
})
