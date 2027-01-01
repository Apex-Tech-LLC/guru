import { describe, it, expect } from 'vitest'
import type { Meeting } from '../../../src/types'
import type { CalendarEntry } from '../../../src/services/importTypes'
import { readCalendar } from '../../../src/services/importIcs'
import { cal, clients, customZone, vevent, weekly } from './fixtures'

const from = new Date('2026-11-01T00:00:00Z'), to = new Date('2026-12-01T00:00:00Z')
const opts = (meetings: Meeting[] = []) => ({ file: 'made-up.ics', from, to, zone: 'Asia/Ho_Chi_Minh', meetings })
function save(entries: CalendarEntry[]): Meeting[] {
  return entries.map((entry, i) => ({ ...entry, id: `meeting-${i}`, attendeeIds: ['person-test'], source: { ...entry.source, seen: { title: entry.title, start: entry.start, minutes: entry.minutes, place: entry.place } } }))
}

describe('calendar preview workflow', () => {
  for (const client of clients) it(`${client.name}: import, reimport, update a series, then keep a user edit`, async () => {
    const file = cal(weekly(client.zone), client.prodid)
    const first = await readCalendar(file, opts())
    expect(first.added).toHaveLength(5)
    expect(first.added[0]).toMatchObject({ start: '2026-11-02T14:00:00.000Z', minutes: 60, people: [{ name: 'Test Linh', email: 'linh@example.invalid' }] })
    const meetings = save(first.added)
    const copy = structuredClone(meetings)
    const again = await readCalendar(file, opts(meetings))
    expect(again.added).toHaveLength(0)
    expect(again.changed).toHaveLength(0)
    const nextFile = cal(weekly(client.zone, true), client.prodid)
    const next = await readCalendar(nextFile, opts(meetings))
    expect(next.cancelled).toHaveLength(2) // a STATUS and an EXDATE cancellation
    expect(next.changed).toHaveLength(2)
    expect(next.added.map(e => e.title)).toEqual(['Moved into November'])
    const moved = next.changed.find(c => c.entry.start.startsWith('2026-11-17'))!
    expect(moved.id).toBe(meetings.find(m => m.start.startsWith('2026-11-16'))!.id)
    expect(moved.entry.source.occurrence).toBe('2026-11-16T14:00:00.000Z')
    expect(next.changed.find(c => c.entry.title === 'Draft review')!.entry.minutes).toBe(60)
    meetings.find(m => m.id === moved.id)!.title = 'My own title'
    const conflict = await readCalendar(nextFile, opts(meetings))
    expect(conflict.conflicts).toHaveLength(1)
    expect(conflict.conflicts[0].fields).toEqual(['start'])
    expect(copy[0]).toEqual(meetings[0]) // preview never saves or mutates
    const applied = save(next.changed.map(c => c.entry))
    expect((await readCalendar(file, opts(applied))).changed).toHaveLength(0) // old revision cannot revert
  })

  it('resolves file, browser and Windows zones; keeps floating time local and unknown time for review', async () => {
    const body = customZone + '\n' + [
      ['custom', 'DTSTART;TZID=Team/Clock:20261102T090000\nDTEND;TZID=Team/Clock:20261102T100000'],
      ['browser', 'DTSTART;TZID=America/New_York:20261102T090000\nDTEND;TZID=America/New_York:20261102T100000'],
      ['windows', 'DTSTART;TZID=Pacific Standard Time:20261102T090000\nDTEND;TZID=Pacific Standard Time:20261102T100000'],
      ['local', 'DTSTART:20261102T090000\nDTEND:20261102T100000'],
      ['unknown', 'DTSTART;TZID=Moon/Room:20261102T090000\nDTEND;TZID=Moon/Room:20261102T100000'],
    ].map(([uid, times]) => vevent(`UID:${uid}\n${times}\nSUMMARY:${uid}`)).join('\n')
    const plan = await readCalendar(cal(body), opts())
    expect(plan.added.map(e => e.start)).toEqual(['2026-11-02T03:15:00.000Z', '2026-11-02T14:00:00.000Z', '2026-11-02T17:00:00.000Z', '2026-11-02T02:00:00.000Z'])
    expect(plan.checkTime[0]).toMatchObject({ zone: 'Moon/Room', entry: { start: '2026-11-02T09:00:00' } })
    expect(plan.skipped).toEqual([])
  })

  it('expands a three-year-old repeat, offers birthdays, and skips other all-day events', async () => {
    const plan = await readCalendar(cal([
      vevent('UID:old\nDTSTART;TZID=America/New_York:20231106T090000\nDTEND;TZID=America/New_York:20231106T100000\nRRULE:FREQ=WEEKLY;BYDAY=MO\nSUMMARY:Old repeat'),
      vevent('UID:born\nDTSTART;VALUE=DATE:20261105\nDTEND;VALUE=DATE:20261106\nSUMMARY:Test Mai’s birthday\nX-APPLE-BIRTHDAY:19880705'),
      vevent('UID:day\nDTSTART;VALUE=DATE:20261106\nSUMMARY:A day off'),
    ].join('\n')), opts())
    expect(plan.added).toHaveLength(5)
    expect(plan.added.every(e => e.minutes === 60 && e.start.endsWith('14:00:00.000Z'))).toBe(true)
    expect(plan.birthdays[0]).toMatchObject({ month: 11, day: 5, year: 1988 })
    expect(plan.skipped[0].why).toContain('all-day')
  })

  it('uses the first repeated clock time and the offset before a missing clock time, including file zones', async () => {
    const zone = `BEGIN:VTIMEZONE
TZID:Test/Eastern
BEGIN:DAYLIGHT
DTSTART:19700308T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU
TZOFFSETFROM:-0500
TZOFFSETTO:-0400
END:DAYLIGHT
BEGIN:STANDARD
DTSTART:19701101T020000
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
TZOFFSETFROM:-0400
TZOFFSETTO:-0500
END:STANDARD
END:VTIMEZONE`
    const body = zone + '\n' + ['Test/Eastern', 'America/New_York'].flatMap((tz, i) => [
      vevent(`UID:gap-${i}\nDTSTART;TZID=${tz}:20260308T023000\nDTEND;TZID=${tz}:20260308T040000\nSUMMARY:Gap`),
      vevent(`UID:fold-${i}\nDTSTART;TZID=${tz}:20261101T013000\nDTEND;TZID=${tz}:20261101T023000\nSUMMARY:Fold`),
      vevent(`UID:short-${i}\nDTSTART;TZID=${tz}:20260308T000000\nDTEND;TZID=${tz}:20260309T000000\nSUMMARY:Short day`),
      vevent(`UID:long-${i}\nDTSTART;TZID=${tz}:20261101T000000\nDTEND;TZID=${tz}:20261102T000000\nSUMMARY:Long day`),
    ]).join('\n')
    const plan = await readCalendar(cal(body), { ...opts(), from: new Date('2026-03-01T00:00:00Z'), to: new Date('2026-11-10T00:00:00Z') })
    expect(plan.added).toHaveLength(8)
    expect(plan.added.filter(e => e.title === 'Gap').map(e => e.start)).toEqual(['2026-03-08T07:30:00.000Z', '2026-03-08T07:30:00.000Z'])
    expect(plan.added.filter(e => e.title === 'Fold').map(e => e.start)).toEqual(['2026-11-01T05:30:00.000Z', '2026-11-01T05:30:00.000Z'])
    expect(plan.added.filter(e => e.title === 'Short day').map(e => e.minutes)).toEqual([23 * 60, 23 * 60])
    expect(plan.added.filter(e => e.title === 'Long day').map(e => e.minutes)).toEqual([25 * 60, 25 * 60])
  })

  it('keeps unnamed calendar identity stable and compares revisions without losing saved fields', async () => {
    const file = (seq: number, modified: string, title: string, calendar = '') => cal(vevent(`UID:one\nSEQUENCE:${seq}\nLAST-MODIFIED:${modified}\nDTSTART:20261102T090000Z\nDTEND:20261102T100000Z\nSUMMARY:${title}\nLOCATION:Room B`))
      .replace('X-WR-CALNAME:Made up team\r\n', calendar ? `X-WR-CALNAME:${calendar}\r\n` : '')
    const first = await readCalendar(file(1, '20261101T000000Z', 'Draft review'), opts())
    expect(first.added[0].source.calendar).toBe('')
    const saved = save(first.added)
    const newer = await readCalendar(file(1, '20261102T000000Z', 'Renamed review'), opts(saved))
    expect(newer.changed[0].fields).toEqual(['title'])
    const older = await readCalendar(file(0, '20261103T000000Z', 'Older review'), opts(saved))
    expect(older.changed).toHaveLength(0)
    expect((await readCalendar(file(1, '20261101T000000Z', 'Draft review', 'Another calendar'), opts(saved))).added).toHaveLength(1)
    const cancelled = await readCalendar(cal(vevent('UID:one\nSTATUS:CANCELLED\nSEQUENCE:2')).replace('X-WR-CALNAME:Made up team\r\n', ''), opts(saved))
    expect(cancelled.cancelled.map(m => m.id)).toEqual([saved[0].id])
    const cancelMethod = await readCalendar(cal('METHOD:CANCEL\n' + vevent('UID:one\nSEQUENCE:2')).replace('X-WR-CALNAME:Made up team\r\n', ''), opts(saved))
    expect(cancelMethod.cancelled.map(m => m.id)).toEqual([saved[0].id])
  })

  it('includes later original dates moved into the range by THISANDFUTURE', async () => {
    const text = cal(vevent('UID:future\nDTSTART:20261102T090000Z\nDTEND:20261102T100000Z\nRRULE:FREQ=WEEKLY\nSUMMARY:Series') + '\n' +
      vevent('UID:future\nRECURRENCE-ID;RANGE=THISANDFUTURE:20261123T090000Z\nDTSTART:20261116T090000Z\nDTEND:20261116T100000Z\nSUMMARY:Moved series'))
    const plan = await readCalendar(text, opts())
    expect(plan.added).toHaveLength(6)
    expect(plan.added.find(e => e.source.occurrence === '2026-12-07T09:00:00.000Z')).toMatchObject({ start: '2026-11-30T09:00:00.000Z', title: 'Moved series' })
    const dated = await readCalendar(cal(vevent('UID:rdate\nDTSTART:20261102T090000Z\nDURATION:PT30M\nRDATE;VALUE=PERIOD:20261103T090000Z/20261103T110000Z\nSUMMARY:Extra date')), opts())
    expect(dated.added.map(e => e.minutes)).toEqual([30, 120])
  })

  it('caps a 5,000-event file and refuses oversized, broken, empty and noncalendar input', async () => {
    const file = cal(Array.from({ length: 5000 }, (_, i) => vevent(`UID:bulk-${i}\nDTSTART:20261102T090000Z\nDTEND:20261102T100000Z\nSUMMARY:Test meeting ${i}`)).join('\n'))
    const start = performance.now()
    const plan = await readCalendar(file, opts())
    console.log(`5,000-event import: ${(performance.now() - start).toFixed(2)} ms`)
    expect(plan.added).toHaveLength(400)
    expect(plan.skipped.at(-1)!.why).toContain('400')
    for (const text of ['', 'not a calendar', 'BEGIN:VCALENDAR\nBEGIN:VEVENT\n', cal(''), cal(vevent('UID:broken\nRECURRENCE-ID:broken\nSUMMARY:Broken date')), 'x'.repeat(10 * 1024 * 1024 + 1)]) {
      const result = await readCalendar(text, opts())
      expect(result.added).toHaveLength(0)
      expect(result.skipped[0].why).toMatch(/\.$/)
    }
  })
})


it('skips a GURU export once, including all-day dates, without importing notes as meetings', async () => {
  const { buildIcs } = await import('../../../src/engine/ics')
  const items = Array.from({ length: 36 }, (_, i) => ({ uid: `brief-${i}`, title: 'Steady day', start: new Date('2026-11-02T07:00:00Z'), end: new Date('2026-11-02T07:10:00Z'), allDay: i > 29 }))
  const plan = await readCalendar(buildIcs(items), opts())
  expect(plan.added).toEqual([])
  expect(plan.birthdays).toEqual([])
  expect(plan.skipped).toEqual([{ title: '36 events that came from GURU', when: '', why: '' }])
})
