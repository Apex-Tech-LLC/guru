import { expect, it } from 'vitest'
import { calendarDevice, calendarSteps } from '../../../src/screens/mornings/steps'
it('gives each device its own import workflow, before and after the file leaves', () => {
  expect(calendarDevice(true, 'tablet', 'google')).toBe('ios')
  expect(calendarDevice(false, 'tablet', 'google')).toBe('phone')
  expect(calendarDevice(false, 'computer', 'google')).toBe('google')
  expect(calendarDevice(false, 'computer', 'ask')).toBe('computer')
  for (const device of ['phone', 'ios', 'google', 'computer'] as const) {
    const before = calendarSteps(device), after = calendarSteps(device, true)
    expect(after.items).toEqual(device === 'ios' || device === 'google' ? before.items.slice(1) : before.items)
    expect(after.google).toBe(device === 'google')
    expect(before.own).toContain('notifications on')
    expect(before.items[0].text + before.items[0].title).toContain(device === 'ios' ? 'Save to Files' : 'guru-30-days.ics')
  }
})
