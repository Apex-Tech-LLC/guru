import { describe, expect, it } from 'vitest'
import type { Person } from '../../../src/types'
import { MEETING_TOPICS } from '../../../src/content/prep'
import { hasRomanceWording } from '../../../src/engine/framing'
import { SAMPLE_BIRTH, samplePeople } from '../../../src/engine/sample'
import { isoDate } from '../../../src/engine/dates'
import { meetingRows, nextUp, peopleRows, personReading, prepFor, toDebrief } from '../../../src/reading/people'
import { checkText, sampleData } from './check'

const now = new Date(2027, 0, 7, 14, 8)
function fixture(title = 'Budget review') {
  const d = sampleData(SAMPLE_BIRTH); d.people = samplePeople(now)
  d.meetings = [{ id: 'm', title, start: new Date(2027, 0, 7, 15).toISOString(), minutes: 30, attendeeIds: ['sample-dana'], goal: 'Agree a date.' }]
  return d
}

describe('meeting prep and the conversation afterwards', () => {
  it('opens with the first whole-word topic in English and Vietnamese, without matching fragments', () => {
    for (const topic of MEETING_TOPICS) for (const word of topic.words) {
      const data = fixture(word.toUpperCase()), prep = prepFor(data, 'm', now)!
      expect(topic.lines.map(l => l.text)).toContain(prep.blocks[0].openers[0])
      const block = prep.blocks[0]
      ;[...block.openers, ...block.do, ...block.skip].forEach(t => checkText(t))
      expect(block.openers).toHaveLength(4)
      expect(new Set([...block.openers, ...block.do, ...block.skip]).size).toBe(8)
      expect(hasRomanceWording(JSON.stringify(block))).toBe(false)
    }
    const data = fixture('BÁO GIÁ quarterly review')
    expect(MEETING_TOPICS[0].lines.map(l => l.text)).toContain(prepFor(data, 'm', now)!.blocks[0].openers[0])
    data.meetings[0].title = 'Taxi retrospect plannington'
    expect(MEETING_TOPICS.flatMap(t => t.lines).map(l => l.text)).not.toContain(prepFor(data, 'm', now)!.blocks[0].openers[0])
    data.meetings[0].title = 'hop dong'
    expect(MEETING_TOPICS.find(t => t.id === 'contract')!.lines.map(l => l.text)).toContain(prepFor(data, 'm', now)!.blocks[0].openers[0])
  })

  it('handles nobody, deleted people and twelve people, with reports following coworkers and duplicate first names written in full', () => {
    const data = fixture(); data.meetings[0].attendeeIds = ['deleted']
    const anonymous = prepFor(data, 'm', now)!
    expect(anonymous.blocks).toHaveLength(1); expect(anonymous.blocks[0].face).toBeNull(); expect(anonymous.blocks[0].do).toHaveLength(2)
    data.meetings[0].attendeeIds = []; expect(prepFor(data, 'm', now)!.blocks[0].face).toBeNull()
    data.people = Array.from({ length: 12 }, (_, i): Person => ({ ...samplePeople(now)[0], id: `person-${i}`, name: i < 2 ? `Chris ${i === 0 ? 'Tran' : 'Le'}` : `Person ${i}`, role: i === 0 ? 'report' : i === 1 ? 'coworker' : 'boss', manual: [], notes: [], followUps: [] }))
    data.meetings[0].attendeeIds = data.people.map(p => p.id).reverse()
    const prep = prepFor(data, 'm', now)!, row = meetingRows(data, isoDate(now), now)[0]
    expect(prep.blocks).toHaveLength(12)
    expect(prep.blocks[10].face?.id).toBe('person-1'); expect(prep.blocks[11].face?.id).toBe('person-0')
    expect(row.with).toContain('Chris Le and Chris Tran'); expect(row.with).not.toMatch(/and\s*$/)
    expect(prep.goal).toBe('Agree a date.')
    data.meetings[0].cancelled = true; expect(prepFor(data, 'm', now)).toBeNull(); expect(nextUp(data, now)).toBeNull()
  })

  it('keeps open follow-ups and the latest note ahead of advice, and respects a fixed meeting across midnight', () => {
    const data = fixture('1:1'), p = data.people[0]
    p.notes.reverse()
    const prep = prepFor(data, 'm', now)!
    expect(prep.blocks[0].open[0].text).toBe('Send the revised dates')
    expect(prep.blocks[0].note?.text).toContain('launch dates')
    data.meetings[0].start = new Date(2027, 0, 7, 23, 30).toISOString(); data.meetings[0].minutes = 120
    const midnight = new Date(2027, 0, 8, 0, 15)
    expect(prepFor(data, 'm', midnight)?.state).toBe('now')
    expect(prepFor(data, 'm', midnight)?.until).toBeNull()
    expect(prepFor(data, 'm', midnight)?.when).toContain('to today')
    expect(meetingRows(data, '2027-01-08', midnight)).toHaveLength(1)
    const [overnight] = meetingRows(data, '2027-01-08', midnight)
    expect(overnight.time).toBe(overnight.when)
    expect(toDebrief(data, midnight)).toBeNull()
    expect(toDebrief(data, new Date(2027, 0, 8, 2))?.id).toBe('m')
    data.meetings[0].outcome = 'well'; expect(toDebrief(data, new Date(2027, 0, 8, 2))).toBeNull()
  })

  it('formats the user clock and updates countdowns without changing the opener, within the prep ceiling', () => {
    const data = fixture(), start = performance.now(), prep = prepFor(data, 'm', now)!, prepMs = performance.now() - start
    expect(prep.until).toBe('in 52 min')
    expect(prepFor(data, 'm', new Date(2027, 0, 7, 14, 40))!.blocks[0].openers).toEqual(prep.blocks[0].openers)
    data.settings.clock = '24'
    expect(prepFor(data, 'm', now)?.when).toBe('15:00\u00a0to\u00a015:30')
    console.log(JSON.stringify({ prepMs })); expect(prepMs).toBeLessThan(400)
  })

  it('keeps meeting titles, goals, notes and repeated follow-ups exactly as typed', () => {
    const data = fixture('  Our passion for bikes  '), p = data.people[0]
    data.meetings[0].goal = '  Ask about Love\'s plans and our chemistry.  '
    const text = '  We talked about our passion for bikes.  '
    p.notes = [{ id: 'n', text, at: now.toISOString() }]
    p.followUps = ['a', 'b'].map(id => ({ id, text, createdAt: now.toISOString() }))
    const prep = prepFor(data, 'm', now)!
    expect(prep.title).toBe(data.meetings[0].title); expect(prep.goal).toBe(data.meetings[0].goal)
    expect(prep.blocks[0].note?.text).toBe(text)
    expect(prep.blocks[0].open.map(f => f.text)).toEqual([text, text])
    expect(meetingRows(data, isoDate(now), now)[0].title).toBe(data.meetings[0].title)
  })

  it.each([{ outcome: 'well' as const }, { debriefAt: now.toISOString() }])('ends an answered meeting before its planned end: %j', answer => {
    const data = fixture(), m = data.meetings[0], id = m.attendeeIds[0]
    m.start = new Date(2027, 0, 7, 14).toISOString(); m.minutes = 120
    Object.assign(m, answer)
    expect(nextUp(data, now)).toBeNull()
    expect(personReading(data, id, now)!.next).toBeNull()
    expect(peopleRows(data, now).find(p => p.id === id)!.need).not.toBe('meeting')
    expect(prepFor(data, m.id, now)!.state).toBe('past')
    expect(toDebrief(data, new Date(2027, 0, 7, 17))).toBeNull()
    data.meetings.push({ ...m, ...{ outcome: undefined, debriefAt: undefined }, id: 'next', start: new Date(2027, 0, 8, 10).toISOString() })
    expect(nextUp(data, now)?.id).toBe('next')
    expect(personReading(data, id, now)!.next?.id).toBe('next')
  })

  it('includes the weekday when a meeting is more than six calendar days away', () => {
    const data = fixture(); data.meetings[0].start = new Date(2027, 0, 14, 15).toISOString(); data.meetings[0].minutes = 60
    expect(personReading(data, 'sample-dana', now)!.next!.when).toMatch(/^Thursday, January 14, 3\u00a0to\u00a04\u00a0pm$/)
    expect(prepFor(data, 'm', now)!.day).toBe('Thursday, January 14')
  })
})
