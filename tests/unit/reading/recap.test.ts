import { describe, expect, it } from 'vitest'
import { askCheckIn, recap, record, reviewState } from '../../../src/reading/recap'
import { addDays, isoDate } from '../../../src/engine/dates'
import { readerOf } from '../../../src/reading/shared'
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
    expect(r.lines.find(l => l.personId === 'boss')?.text).toBe('Meetings with Dana mostly go well. 5\u00a0of\u00a05 did.')
    r.lines.forEach(l => checkText(l.text))
  })

  it('shows the prior 14 days, half credit and only saved strong-day claims', () => {
    const data = sampleData(), now = new Date(2027, 0, 7, 18)
    for (let i = 1; i <= 5; i++) data.pulses.push({ id: `${i}`, date: isoDate(addDays(now, -i)), at: now.toISOString(), rating: i === 1 ? 'mixed' : 'spot_on', said: 'strong' })
    const r = record(data, now)
    expect(r.days).toHaveLength(14); expect(r.days.at(-1)?.date).toBe('2027-01-06')
    expect(r.line).toBe('GURU matched 4 of your last 5 days.')
    expect(r.learned).not.toBeNull(); checkText(r.learned!)
    expect(recap(data, now).lines.find(l => l.id === 'strong-days')?.text).toBe('GURU was right about 4 of your last 5 strong days.')
    data.pulses[0].said = undefined
    expect(recap(data, now).lines.find(l => l.id === 'strong-days')).toBeUndefined()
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
    expect(reviewState(data, evening).facts).toEqual([{ id: 'days', text: 'GURU matched 0\u00a0of\u00a01 day' }])
    const start = new Date(2027, 0, 3), weekStart = new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale) as Intl.Locale & { weekInfo: { firstDay: number } }
    const first = weekStart.weekInfo?.firstDay === 7 ? 0 : 1
    expect(reviewState(data, addDays(start, first)).open).toBe(true)
    delete data.profile.birth
    expect(askCheckIn(data, evening)).toBeNull()
  })

  it('shows the completed week on the next first day, including answers recorded that morning', () => {
    const data = sampleData(), first = new Date(2027, 0, 3 + readerOf(sampleData(), new Date(2027, 0, 3)).f.weekStart, 9), now = addDays(first, 7)
    for (let i = 0; i < 3; i++) data.meetings.push({ id: `${i}`, title: 'Catch up', start: addDays(first, i + 1).toISOString(), minutes: 30, attendeeIds: [], outcome: i < 2 ? 'well' : 'hard' })
    data.meetings.push({ id: 'this-week', title: 'Today', start: new Date(now.getTime() - 3600000).toISOString(), minutes: 30, attendeeIds: [], outcome: 'well' })
    data.goals.push({ id: 'g', title: 'Walk after lunch', horizon: 'week', status: 'active', perWeek: 3, ticks: [isoDate(addDays(first, 1)), isoDate(addDays(first, 3)), isoDate(now)], createdAt: first.toISOString() })
    data.pulses.push({ id: 'last-week', date: isoDate(addDays(first, 2)), at: now.toISOString(), rating: 'spot_on', said: 'strong' },
      { id: 'today', date: isoDate(now), at: now.toISOString(), rating: 'spot_on', said: 'strong' })
    const review = reviewState(data, now)
    expect(review.open).toBe(true); expect(review.from).toBe(isoDate(first))
    expect(review.facts).toEqual([{ id: 'meetings', text: '3 meetings, 2 went well' }, { id: 'goal', text: 'Walk after lunch, 2\u00a0of\u00a03 times' }, { id: 'days', text: 'GURU matched 1\u00a0of\u00a01 day' }])
    data.meetings.slice(0, 3).forEach(m => { m.outcome = 'hard' })
    expect(reviewState(data, now).facts[0].text).toBe('3 meetings')
    data.reviews.push({ id: 'saved', kind: 'weekly', at: now.toISOString(), went_well: 'The talk', got_in_way: 'The rain', next_focus: 'The plan' })
    expect(reviewState(data, now).open).toBe(false)
    expect(reviewState(data, now).last?.text).toBe('The plan')
    data.reviews[0].next_focus = ' '
    expect(reviewState(data, now).last?.text).toBe('The talk')
    expect(reviewState(data, now).from).toBe(isoDate(first))
    data.reviews[0].at = addDays(first, 5).toISOString()
    const lastDay = addDays(first, 6)
    expect(reviewState(data, lastDay).open).toBe(true)
    data.reviews[0].at = lastDay.toISOString()
    expect(reviewState(data, lastDay).open).toBe(false)
    expect(reviewState(data, addDays(now, 1)).open).toBe(false)
  })

  it('lets a later correction without said replace an earlier claim', () => {
    const data = sampleData(), now = new Date(2027, 0, 7, 18)
    for (let i = 1; i <= 5; i++) data.pulses.push({ id: `${i}`, date: isoDate(addDays(now, -i)), at: addDays(now, -1).toISOString(), rating: 'spot_on', said: 'strong' })
    expect(recap(data, now).lines.some(l => l.id === 'strong-days')).toBe(true)
    data.pulses.push({ ...data.pulses[0], id: 'correction', at: now.toISOString(), rating: 'off', said: undefined })
    expect(recap(data, now).lines.some(l => l.id === 'strong-days')).toBe(false)
    expect(record(data, now).line).toBe('GURU matched 4 of your last 5 days.')
  })

  it('counts all rated days for learning and describes zero or one recent rating plainly', () => {
    const data = sampleData(), now = new Date(2027, 0, 7, 18)
    for (let i = 0; i < 5; i++) data.pulses.push({ id: `${i}`, date: isoDate(addDays(now, -30 - i)), at: addDays(now, -20).toISOString(), rating: 'spot_on' })
    expect(record(data, now).line).toBe('No ratings in the last two weeks. Rate today and GURU keeps learning.')
    data.pulses.push({ id: 'recent', date: isoDate(addDays(now, -1)), at: now.toISOString(), rating: 'spot_on' })
    for (const [rating, word] of [['spot_on', 'matched'], ['mixed', 'partly matched'], ['off', 'missed']] as const) {
      data.pulses.at(-1)!.rating = rating
      expect(record(data, now).line).toBe(`GURU ${word} the one day you rated in the last two weeks.`)
    }
    data.pulses.splice(0, 2)
    expect(record(data, now).line).toBe('Rate 1 more day and GURU starts to adjust to you.')
  })

  it('claims mostly good meetings only above half, with a nonblank literal name', () => {
    const data = sampleData(), now = new Date(2027, 0, 7, 18)
    data.people.push({ id: 'p', name: 'Love', role: 'coworker', circle: 'inner', notes: [], manual: [], followUps: [], createdAt: now.toISOString() })
    for (let i = 0; i < 6; i++) data.meetings.push({ id: `${i}`, title: 'Catch up', start: addDays(now, -i - 1).toISOString(), minutes: 30, attendeeIds: ['p'], said: 'good', outcome: i < 3 ? 'well' : 'hard' })
    expect(recap(data, now).lines.some(l => l.personId === 'p')).toBe(false)
    data.meetings[3].outcome = 'well'
    expect(recap(data, now).lines.find(l => l.personId === 'p')?.text).toBe('Meetings with Love mostly go well. 4\u00a0of\u00a06 did.')
    data.people[0].name = '$&'
    expect(recap(data, now).lines.find(l => l.personId === 'p')?.text).toBe('Meetings with $& mostly go well. 4\u00a0of\u00a06 did.')
    data.people[0].name = '   '
    expect(recap(data, now).lines.some(l => l.personId === 'p')).toBe(false)
  })
})
