import { describe, expect, it } from 'vitest'
import { dateOrder, validateDate } from '../../../src/parts/DateField'
describe('typing a birthday', () => {
  it('accepts real days and explains the incorrect box', () => {
    expect(validateDate({ day: '31', month: '4', year: '1990' })).toEqual({
      value: null,
      wrong: 'There is no 31 April. That month has 30 days.',
      part: 'day',
    })
    expect(validateDate({ day: '29', month: '2', year: '2023' }).wrong).toBe(
      '2023 has no 29 February.',
    )
    expect(validateDate({ day: '29', month: '2', year: '2024' }).value).toBe('2024-02-29')
    expect(validateDate({ day: '29', month: '2', year: '' }, { yearOptional: true }).value).toBe(
      '--02-29',
    )
    expect(validateDate({ day: '14', month: '3', year: '' }).value).toBeNull()
    expect(validateDate({ day: '14', month: '3', year: '90' }).wrong).toBe(
      'Type the year with four numbers.',
    )
    expect(
      validateDate(
        { day: '8', month: '1', year: '2027' },
        { birthday: true, today: new Date(2027, 0, 7) },
      ).wrong,
    ).toBe('That day is still ahead.')
    expect(validateDate({ day: '14', month: '3', year: '1899' }, { birthday: true }).wrong).toBe(
      'GURU knows birthdays from 1900 on.',
    )
    expect(dateOrder('en-GB')).toEqual(['day', 'month', 'year'])
    expect(dateOrder('en-US')).toEqual(['month', 'day', 'year'])
    expect(dateOrder('ja-JP')).toEqual(['year', 'month', 'day'])
  })
})
