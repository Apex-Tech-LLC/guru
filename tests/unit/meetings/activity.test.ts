import { describe, expect, it } from 'vitest'
import { activityHours } from '../../../src/engine/sentence/activity'

describe('what takes place has its own hours', () => {
  const cases: [string, [number, number] | null][] = [
    ['lunch with Linh', [11.5, 14]],
    ['Dinner with Mom', [18, 21]],
    ['breakfast', [7, 10]],
    ['drinks with Linh', [18, 22]],
    ['a concert with Linh', [18, 22]],
    ['the standup', [7, 12]],
    ['ăn trưa với Linh', [11.5, 14]],
    ['coffee with Priya', null],
    ['a walk with Mom', null],
    ['ask Dana for more budget', null],
    ['sign the lease', null],
    ['', null],
  ]
  for (const [text, wanted] of cases) it(`${text || 'no words'}: ${wanted ? wanted.join(' to ') : 'any hour'}`, () => {
    expect(activityHours(text, [7, 22])).toEqual(wanted)
  })
  it('goes as far as the hours the user is up', () => {
    expect(activityHours('drinks with Linh', [10, 2])).toEqual([18, 2])
    expect(activityHours('the standup', [5, 21])).toEqual([5, 12])
  })
})
