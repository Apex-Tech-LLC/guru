import { describe, expect, it } from 'vitest'
import { askCheckIn, recap, record, reviewState } from '../../../src/reading/recap'
import { addDays, isoDate } from '../../../src/engine/dates'
import { checkText, sampleData } from './check'

describe('checking what GURU actually said', () => {
  it('waits for five answered meetings with a saved reading', () => {
    const data = sampleData(), now = new Date(2027, 0, 7, 18)
    for (let i = 0; i < 4; i++) data.meetings.push({ id: `${i}`, title: 'Catch up', start: addDays(now, -i - 1).toISOString(), minutes: 30, attendeeIds: [], outcome: 'well', said: 'good' })
    expect(recap(data, now)).toEqual({ lines: [], need: 'After 5 meetings with an answer, GURU can show what works for you. 1 to go.' })
    data.meetings.push({ ...data.meetings[0], id: 'without-said', said: undefined })
    expect(recap(data, now).lines).toEqual([])
    data.meetings.push({ ...data.meetings[0], id: 'fifth', said: 'even' })
    const r = recap(data, now)
    expect(r.need).toBeNull(); expect(r.lines[0].text).toBe('4 of your 5 good meetings were in a best or good hour.')
    r.lines.forEach(l => checkText(l.text))
    data.meetings.slice(0, 4).forEach(m => { m.outcome = 'hard' })
    expect(recap(data, now).lines[0].text).toBe('Your good meeting was in an ordinary or careful hour.')
    data.meetings[4].outcome = 'hard'
    checkText(recap(data, now).lines[0].text)
  })

  it('admits when careful hours were just as good and separates work and private people', () => {
    const data = sampleData(), now = new Date(2027, 0, 7, 18)
    for (const [id, role] of [['boss', 'boss'], ['friend', 'friend']] as const) data.people.push({ id, name: id === 'boss' ? 'Dana Smith' : 'Lee Nguyen', role, circle: 'inner', notes: [], manual: [], followUps: [], createdAt: now.toISOString() })
    for (let i = 0; i < 10; i++) data.meetings.push({ id: `${i}`, title: 'Catch up', start: addDays(now, -i - 1).toISOString(), minutes: 30, attendeeIds: [i < 5 ? 'boss' : 'friend'], outcome: 'well', said: i < 5 ? 'careful' : 'best' })
    const r = recap(data, now)
    expect(r.lines.find(l => l.id === 'careful-hours')).toMatchObject({ text: "Careful hours went as well as the others for you. You don't need to plan around them.", holds: false })
    expect(r.lines.filter(l => l.personId).map(l => l.personId)).toEqual(['boss', 'friend'])
    expect(r.lines.find(l => l.personId === 'boss')?.text).toBe('Your meetings go best with Dana. 5 of 5 went well.')
    r.lines.forEach(l => checkText(l.text))
  })

  it('shows the prior 14 days, half credit and only saved strong-day claims', () => {
    const data = sampleData(), now = new Date(2027, 0, 7, 18)
    for (let i = 1; i <= 5; i++) data.pulses.push({ id: `${i}`, date: isoDate(addDays(now, -i)), at: now.toISOString(), rating: i === 1 ? 'mixed' : 'spot_on', said: 'strong' })
    const r = record(data, now)
    expect(r.days).toHaveLength(14); expect(r.days.at(-1)?.date).toBe('2027-01-06')
    expect(r.line).toBe('GURU matched 4 of your last 5 days.')
    expect(r.learned).toBeNull()
    data.pulses.push({ id: 'sixth', date: isoDate(addDays(now, -6)), at: now.toISOString(), rating: 'spot_on', said: 'steady' })
    expect(record(data, now).learned).not.toBeNull(); checkText(record(data, now).learned!)
    expect(recap(data, now).lines.find(l => l.id === 'strong-days')?.text).toBe('GURU was right about 4 of your last 5 strong days.')
    data.pulses[0].said = undefined
    expect(recap(data, now).lines.find(l => l.id === 'strong-days')).toBeUndefined()
    data.pulses.pop()
    data.pulses.pop()
    expect(record(data, now).line).toBe('Rate 1 more day and GURU starts to adjust to you.')
  })

  it('asks at the right time and opens the review on the last and first days of the regional week', () => {
    const data = sampleData(), evening = new Date(2027, 0, 7, 18), morning = new Date(2027, 0, 7, 9)
    expect(askCheckIn(data, morning)).toMatchObject({ date: '2027-01-06', when: 'yesterday' })
    expect(askCheckIn(data, new Date(2027, 0, 7, 13))).toBeNull()
    expect(askCheckIn(data, evening)).toMatchObject({ date: '2027-01-07', when: 'today' })
    data.pulses.push({ id: 'p', date: '2027-01-07', at: evening.toISOString(), rating: 'off', said: 'strong' })
    expect(askCheckIn(data, evening)).toBeNull()
    expect(reviewState(data, evening).facts).toEqual(['GURU matched 0 of 1 day'])
    const start = new Date(2027, 0, 3), weekStart = new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale) as Intl.Locale & { weekInfo: { firstDay: number } }
    const first = weekStart.weekInfo?.firstDay === 7 ? 0 : 1
    expect(reviewState(data, addDays(start, first)).open).toBe(true)
    delete data.profile.birth
    expect(askCheckIn(data, evening)).toBeNull()
  })
})
