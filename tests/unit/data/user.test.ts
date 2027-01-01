import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { normalise } from '../../../src/state/store'
import { dayReading } from '../../../src/reading/day'
import { peopleRows } from '../../../src/reading/people'
import { planDay } from '../../../src/reading/plan'

const read = () => JSON.parse(readFileSync('docs/leaf/prototype/user.json', 'utf8'))

describe('the made-up user of the drawings and the browser checks', () => {
  it('loads without a repair and holds no sample mark', () => {
    const user = read()
    expect(normalise(read())).toEqual(user)
    expect(JSON.stringify(user)).not.toContain('sample')
  })

  it('names a meeting that was saved without a title', () => {
    const user = normalise(read()), talk = user.meetings.find(m => m.id === 'm1')!, now = new Date(new Date(talk.start).getTime() - 3600000)
    talk.title = '  '
    expect(peopleRows(user, now).find(p => p.id === 'dana')!.live).toMatch(/^Meeting, /)
    expect(dayReading(user, now, now).meetings[0].title).toBe('Meeting')
    expect(planDay(user, now, now).marks[0].text).toMatch(/^Meeting, /)
    const pricing = user.meetings.find(m => m.id === 'm2')!
    pricing.title = ''
    expect(peopleRows(user, now).find(p => p.id === 'priya')!.live).toMatch(/^Meeting /)
  })
})
