import { describe, expect, it } from 'vitest'
import { peopleMatches, pickPerson } from '../../../src/parts/PickPeople'
import type { Face } from '../../../src/reading/shared'

const people: Face[] = [
  { id: 'kim', name: 'Nguyễn Kim', first: 'Kim', initials: 'NK', key: 'mon' },
  { id: 'an', name: 'Đặng An', first: 'An', initials: 'ĐA', key: 'thu' },
  { id: 'dana', name: 'Dana Example', first: 'Dana', initials: 'DE', key: 'fri' },
]
describe('choosing who a meeting is with', () => {
  it('finds names without accents and leaves already chosen people out of the results', () => {
    expect(peopleMatches(people, 'nguyen', []).map((p) => p.id)).toEqual(['kim'])
    expect(peopleMatches(people, 'DANG', []).map((p) => p.id)).toEqual(['an'])
    expect(peopleMatches(people, 'Nguyễn', []).map((p) => p.id)).toEqual(['kim'])
    expect(peopleMatches(people, 'dana', ['dana'])).toEqual([])
    expect(peopleMatches(people, '', ['kim']).map((p) => p.id)).toEqual(['an', 'dana'])
  })
  it('lets a single choice be taken back, and keeps other choices when adding or removing in multi mode', () => {
    expect(pickPerson([], 'dana')).toEqual(['dana'])
    expect(pickPerson(['dana'], 'dana')).toEqual([])
    expect(pickPerson(['dana'], 'kim')).toEqual(['kim'])
    const before = ['dana']
    expect(pickPerson(before, 'kim', true)).toEqual(['dana', 'kim'])
    expect(pickPerson(['dana', 'kim'], 'dana', true)).toEqual(['kim'])
    expect(before).toEqual(['dana'])
  })
})
