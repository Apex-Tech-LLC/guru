import { describe, expect, it } from 'vitest'
import { activityHours, activityMinutes } from '../../../src/engine/sentence/activity'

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
    // Everything of the evening, from 6 pm to the end of the waking hours.
    ['party at Ben\'s', [18, 22]],
    ['a show with Alex', [18, 22]],
    ['theatre with Mom', [18, 22]],
    ['movie night', [18, 22]],
    ['cinema with Linh', [18, 22]],
    ['Afternoon tea with Mom', [13, 17]],
    ['Standup with the team', [7, 12]],
    ['birthday party for Dana', [18, 22]],
    ['lunch meeting', [11.5, 14]],
    ['dinner date', [18, 21]],
    // Vietnamese, with and without the marks.
    ['ăn sáng với Linh', [7, 10]], ['an sang voi Linh', [7, 10]], ['bữa sáng', [7, 10]],
    ['cơm trưa với Mẹ', [11.5, 14]], ['com trua', [11.5, 14]], ['bữa trưa', [11.5, 14]],
    ['ăn tối với Minh', [18, 21]], ['cơm tối', [18, 21]], ['bua toi', [18, 21]],
    ['nhậu với Tuấn', [18, 22]], ['nhau voi Tuan', [18, 22]], ['tiệc sinh nhật', [18, 22]],
    ['xem phim với My', [18, 22]], ['hòa nhạc', [18, 22]], ['hoa nhac', [18, 22]],
  ]
  for (const [text, wanted] of cases) it(`${text || 'no words'}: ${wanted ? wanted.join(' to ') : 'any hour'}`, () => {
    expect(activityHours(text, [7, 22])).toEqual(wanted)
  })

  it('goes as far as the hours the user is up', () => {
    expect(activityHours('drinks with Linh', [10, 2])).toEqual([18, 2])
    expect(activityHours('the standup', [5, 21])).toEqual([5, 12])
    expect(activityHours('a party', [7, 20])).toEqual([18, 20])
  })
})

describe('what the user says about the time is no activity', () => {
  it.each(['call after work', 'call before lunch', 'call after dinner', 'call this evening', 'call tonight', 'gọi sáng', 'gọi tối', 'call until lunch', 'talk till dinner', 'gọi trước ăn trưa', 'gọi sau bữa tối'])('%s', text => {
    expect(activityHours(text, [7, 22])).toBeNull()
  })
})

describe('a word must be what takes place', () => {
  it.each(['party planning call', 'dinner menu review', 'concert tickets', 'Show Dana the slides', 'Show the slides to Dana', 'lunch budget', 'drinks list', 'movie playlist', 'dinner reservation', 'party invitations', 'cinema costs', 'show notes', 'kế hoạch tiệc', 'thực đơn ăn tối'])('%s is no activity', text => {
    expect(activityHours(text, [7, 22])).toBeNull()
  })
  it.each([['lunch meeting', [11.5, 14]], ['dinner date', [18, 21]], ['birthday party', [18, 22]], ['Show with Dana', [18, 22]], ['movie with Alex', [18, 22]]] as const)('%s is', (text, hours) => {
    expect(activityHours(text, [7, 22])).toEqual(hours)
  })
  it('"nhau" without marks counts only where it begins the line', () => {
    expect(activityHours('nhau voi Tuan', [7, 22])).toEqual([18, 22])
    expect(activityHours('gap nhau o quan ca phe', [7, 22])).toBeNull()
  })
})

describe('what takes place has its own length', () => {
  it.each([['lunch with Linh', 60], ['dinner with Mom', 60], ['drinks with Alex', 60], ['movie with Alex', 60], ['the standup', 30], ['Afternoon tea with Mom', 30], ['coffee with Priya', null], ['party planning call', null], ['ăn trưa', 60]] as const)('%s: %s', (text, minutes) => {
    expect(activityMinutes(text, [7, 22])).toBe(minutes)
  })
})
