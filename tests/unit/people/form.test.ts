import { describe, expect, it } from 'vitest'
import type { Person } from '../../../src/types'
import { SOURCE_LABEL } from '../../../src/engine/verify'
import { addLabel, formOf, issues, kindOf, missing, sourceOptions, toInput, toPatch, type PersonForm } from '../../../src/screens/people/form'

const now = new Date(2027, 0, 7, 14, 8)
const city = { name: 'Chicago', lat: 41.88, lon: -87.63, tz: 'America/Chicago' }
const saved = (extra: Partial<Person> = {}): Person => ({ id: 'dana', name: 'Dana Whitfield', role: 'boss', circle: 'inner', notes: [], manual: [], followUps: [], createdAt: '2027-01-01T08:00:00.000Z',
  phone: '(213) 555-0142', birthSource: 'Told you in person', birth: { date: '1979-01-08', dateTier: 'verified', timeTier: 'not_public', placeTier: 'not_public' }, ...extra })
const typed = (extra: Partial<PersonForm>): PersonForm => ({ ...formOf(undefined, 'Kim Ngo'), role: 'coworker', ...extra })

describe('a new person', () => {
  it('needs a name and a role, and the button names the person', () => {
    expect(missing(formOf())).toBe('name')
    expect(missing(formOf(undefined, 'Kim'))).toBe('role')
    expect(missing(typed({}))).toBeNull()
    expect(addLabel(formOf())).toBe('Add')
    expect(addLabel(typed({}))).toBe('Add Kim')
  })

  it('saves only a name and a role when nothing else is known', () => {
    expect(toInput(typed({}), now)).toEqual({ name: 'Kim Ngo', role: 'coworker', circle: 'everyone', manual: [] })
  })

  it('saves a full birthday with the sentence and how sure GURU is', () => {
    const input = toInput(typed({ birthday: '1990-05-04' }), now)
    expect(input.birth).toEqual({ date: '1990-05-04', dateTier: 'verified', timeTier: 'not_public', placeTier: 'not_public' })
    expect(input.birthSource).toBe(SOURCE_LABEL.self)
  })

  it('saves day and month as a month and day, never as a year', () => {
    const input = toInput(typed({ birthday: '--05-04', source: SOURCE_LABEL.record }), now)
    expect(input.birth).toEqual({ monthDay: '05-04', dateTier: 'estimated', timeTier: 'not_public', placeTier: 'not_public' })
  })

  it('saves no birth data and no source for no birthday, and a guess is not a fact', () => {
    expect(toInput(typed({}), now).birth).toBeUndefined()
    expect(toInput(typed({}), now).birthSource).toBeUndefined()
    expect(toInput(typed({ birthday: '1990-05-04', source: SOURCE_LABEL.guess }), now).birth?.dateTier).toBe('not_public')
  })

  it('keeps a birth time only as sure as its city', () => {
    expect(toInput(typed({ birthday: '1990-05-04', time: '07:15' }), now).birth?.timeTier).toBe('not_public')
    expect(toInput(typed({ birthday: '1990-05-04', time: '07:15', place: city }), now).birth).toMatchObject({ time: '07:15', timeTier: 'verified', place: city, placeTier: 'verified' })
  })

  it('says a birth time without a city beside the time, and the first birthday issue under the birthday', () => {
    expect(issues(typed({ birthday: '1990-05-04', time: '07:15' }), now)).toEqual({ birthday: null, time: expect.stringContaining('birth city') })
    expect(issues(typed({ birthday: '1990-05-04', source: SOURCE_LABEL.guess }), now).birthday).toContain('guess')
    expect(issues(typed({}), now)).toEqual({ birthday: null, time: null })
  })

  it('leaves out pronouns nobody said and takes the lines of "How they tick" one by one', () => {
    const input = toInput(typed({ manual: ['Likes plain words.', '  ', 'Calls on Sunday.'], pronoun: '' }), now)
    expect(input.pronoun).toBeUndefined()
    expect(input.manual).toEqual(['Likes plain words.', 'Calls on Sunday.'])
  })
})

describe('an edit', () => {
  const dana = saved(), opened = formOf(dana)

  it('changes nothing when nothing was touched', () => {
    expect(toPatch(opened, { ...opened }, now)).toEqual({})
  })

  it('touching the phone leaves the birthday, its source and its certainty alone', () => {
    expect(toPatch(opened, { ...opened, phone: '(213) 555-0000' }, now)).toEqual({ phone: '(213) 555-0000' })
  })

  it('empties a field by saying so', () => {
    expect(toPatch(opened, { ...opened, phone: '  ' }, now)).toEqual({ phone: undefined })
    const withTime = formOf(saved({ birth: { date: '1979-01-08', dateTier: 'verified', time: '07:15', timeTier: 'verified', place: city, placeTier: 'verified' } }))
    expect(toPatch(withTime, { ...withTime, time: '' }, now).birth).toEqual({ time: undefined, timeTier: 'not_public' })
  })

  it('keeps a source sentence GURU does not know as the chosen one until another is chosen', () => {
    expect(sourceOptions('Told you in person')[0]).toBe('Told you in person')
    expect(sourceOptions('Told you in person')).toHaveLength(7)
    expect(sourceOptions(SOURCE_LABEL.record)).toHaveLength(6)
    expect(opened.source).toBe('Told you in person')
    expect(kindOf('Told you in person')).toBe('friend')
    expect(toPatch(opened, { ...opened, source: SOURCE_LABEL.record }, now)).toMatchObject({ birthSource: SOURCE_LABEL.record, birth: { dateTier: 'verified' } })
  })

  it('adding the birth time writes the time and its city and leaves the birthday as sure as it was', () => {
    const patch = toPatch(opened, { ...opened, time: '07:15', place: city }, now)
    expect(patch.birth).toEqual({ time: '07:15', timeTier: 'estimated', place: city, placeTier: 'estimated' })
    expect(patch.birth).not.toHaveProperty('dateTier')
  })

  it('changing the birthday runs the check again, from a full date to day and month too', () => {
    expect(toPatch(opened, { ...opened, birthday: '--01-09' }, now).birth).toEqual({ date: undefined, monthDay: '01-09', dateTier: 'estimated' })
    expect(toPatch(opened, { ...opened, birthday: null }, now).birth).toEqual({ date: undefined, monthDay: undefined, dateTier: 'not_public' })
  })

  it('gives a person with no birthday all three tiers when one is added later', () => {
    const kim = formOf(saved({ birth: undefined, birthSource: undefined }))
    const patch = toPatch(kim, { ...kim, birthday: '--05-04' }, now)
    expect(patch.birth).toEqual({ date: undefined, monthDay: '05-04', dateTier: 'estimated', timeTier: 'not_public', placeTier: 'not_public' })
    expect(patch.birthSource).toBe(SOURCE_LABEL.self)
  })

  it('changes the role, the pronoun and the rhythm only when they were touched', () => {
    expect(toPatch(opened, { ...opened, role: 'coworker', pronoun: 'she', circle: 'active' }, now)).toEqual({ role: 'coworker', pronoun: 'she', circle: 'active' })
  })
})
